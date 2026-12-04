// HTTP client for the Bake My App customer API (`/v1/app`).
//
// - Every call names the bakery with `X-Tenant` (ignored by the server once a
//   customer token is sent) and asks for messages in the chosen language.
// - Signed-in calls send `Authorization: Bearer <accessToken>`. A 401 triggers
//   ONE refresh (queued: never two at once) and the call is retried once.
// - Failures throw `ApiError` with the HTTP status, the fixed `code`, the
//   message and the per-field `error` list.

const DEFAULT_BASE_URL = 'https://api.dev.bakemyapp.appstopworkforce.com'

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '')
export const TENANT = import.meta.env.VITE_TENANT_SLUG || 'demo-bakery'

const API_ROOT = `${API_BASE_URL}/v1/app`
const SESSION_KEY = `bma:${TENANT}:session`

/* ---------- Errors ---------- */

export class ApiError extends Error {
  constructor({ status = 0, code = 'unknown_error', message, fieldErrors = [], params = {}, data } = {}) {
    super(message || 'Something went wrong. Please try again.')
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = Array.isArray(fieldErrors) ? fieldErrors : []
    this.params = params ?? {}
    this.data = data
  }

  get isNetwork() {
    return this.status === 0
  }

  // The message for one field (`path` as the server names it, e.g. `items[2].sizeId`).
  field(path) {
    return this.fieldErrors.find((item) => item.path === path)?.message ?? null
  }

  // `{ path: message }` for the fields of a form.
  get fields() {
    return Object.fromEntries(this.fieldErrors.map((item) => [item.path, item.message]))
  }
}

const networkError = () =>
  new ApiError({
    status: 0,
    code: 'network_error',
    message: 'We couldn’t reach the bakery. Check your connection and try again.',
  })

/* ---------- Session (tokens) ---------- */

// A browser has no Keychain/Keystore: the session lives in localStorage for
// this site only. It is never logged.
const readSession = () => {
  try {
    const stored = JSON.parse(localStorage.getItem(SESSION_KEY))
    return stored?.refreshToken ? stored : null
  } catch {
    return null
  }
}

let session = readSession()
const sessionListeners = new Set()

export const getSession = () => session

export const setSession = (next) => {
  session = next
    ? {
        accessToken: next.accessToken,
        refreshToken: next.refreshToken,
        user: next.user ?? session?.user ?? null,
      }
    : null
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    // Storage can be unavailable (private mode); the session then lasts for this tab.
  }
  sessionListeners.forEach((listener) => listener(session))
}

export const updateSessionUser = (user) => {
  if (session) setSession({ ...session, user })
}

export const onSessionChange = (listener) => {
  sessionListeners.add(listener)
  return () => sessionListeners.delete(listener)
}

// Another tab signing in or out keeps this one in step.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== SESSION_KEY) return
    session = readSession()
    sessionListeners.forEach((listener) => listener(session))
  })
}

/* ---------- Language ---------- */

let language = 'en'
export const setApiLanguage = (next) => {
  language = next || 'en'
}
export const getApiLanguage = () => language

/* ---------- Requests ---------- */

const buildUrl = (path, query) => {
  const url = new URL(`${API_ROOT}${path}`)
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value)
  })
  return url.toString()
}

const parseBody = async (response) => {
  const text = await response.text()
  if (!text) return {}
  try {
    return JSON.parse(text)
  } catch {
    return { message: text }
  }
}

const send = async (
  path,
  { method = 'GET', body, rawBody, contentType, query, auth = true, headers = {}, timeoutMs, signal } = {},
) => {
  const requestHeaders = {
    'X-Tenant': TENANT,
    'Accept-Language': language,
    ...headers,
  }
  const sentToken = auth && session?.accessToken ? session.accessToken : null
  if (sentToken) requestHeaders.Authorization = `Bearer ${sentToken}`

  let payload
  if (rawBody !== undefined) {
    payload = rawBody
    if (contentType) requestHeaders['Content-Type'] = contentType
  } else if (body !== undefined) {
    payload = JSON.stringify(body)
    requestHeaders['Content-Type'] = 'application/json'
  }

  const controller = new AbortController()
  const timer = timeoutMs ? setTimeout(() => controller.abort(), timeoutMs) : null
  signal?.addEventListener('abort', () => controller.abort(), { once: true })

  let response
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers: requestHeaders,
      body: payload,
      signal: controller.signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw networkError()
  } finally {
    if (timer) clearTimeout(timer)
  }

  const json = await parseBody(response)
  if (!response.ok || json.success === false) {
    throw new ApiError({
      status: response.status,
      code: json.code,
      message: json.message,
      fieldErrors: json.error,
      params: json.params,
      data: json.data,
    })
  }
  return { json, sentToken }
}

// One refresh at a time: calls that get a 401 wait behind it.
let refreshing = null

export const refreshSession = () => {
  if (refreshing) return refreshing

  refreshing = (async () => {
    const refreshToken = session?.refreshToken
    if (!refreshToken) throw new ApiError({ status: 401, code: 'session_expired', message: 'Please sign in again' })
    try {
      const { json } = await send('/auth/refresh', {
        method: 'POST',
        body: { refreshToken },
        auth: false,
      })
      // Save the new refresh token straight away: the old one stops working.
      setSession(json.data)
      return json.data
    } catch (error) {
      // Only a refusal ends the session; a dropped connection keeps it for the next try.
      if (!error.isNetwork) setSession(null)
      throw error
    } finally {
      refreshing = null
    }
  })()

  return refreshing
}

const isAuthPath = (path) => path.startsWith('/auth/')

// Returns the whole envelope: `{ success, message, data, pagination }`.
export const request = async (path, options = {}) => {
  try {
    return (await send(path, options)).json
  } catch (error) {
    const canRefresh =
      error instanceof ApiError &&
      error.status === 401 &&
      options.auth !== false &&
      !isAuthPath(path) &&
      session?.refreshToken

    if (!canRefresh) throw error

    // Another call may have refreshed while this one was in flight.
    await refreshSession()
    return (await send(path, options)).json
  }
}

// Returns only `data`.
export const call = async (path, options) => (await request(path, options)).data

// Streams server-sent events with the access token in the header (EventSource
// cannot send headers). Resolves when the stream ends; rejects on failure.
export const streamEvents = async (path, { onEvent, signal }) => {
  const open = () =>
    fetch(buildUrl(path), {
      headers: {
        Accept: 'text/event-stream',
        'X-Tenant': TENANT,
        ...(session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : {}),
      },
      signal,
    })

  let response = await open()
  if (response.status === 401 && session?.refreshToken) {
    await refreshSession()
    response = await open()
  }
  if (!response.ok || !response.body) {
    throw new ApiError({ status: response.status, message: 'The live chat is not available right now.' })
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  let event = { name: 'message', data: [] }

  for (;;) {
    const { value, done } = await reader.read()
    if (done) return
    buffer += value

    let newline
    while ((newline = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, newline).replace(/\r$/, '')
      buffer = buffer.slice(newline + 1)

      if (line === '') {
        if (event.data.length > 0 || event.name !== 'message') {
          const raw = event.data.join('\n')
          let data = raw
          try {
            data = raw ? JSON.parse(raw) : null
          } catch {
            // Plain-text data stays a string.
          }
          onEvent(event.name, data)
        }
        event = { name: 'message', data: [] }
      } else if (line.startsWith(':')) {
        // Keep-alive comment.
      } else if (line.startsWith('event:')) {
        event.name = line.slice(6).trim()
      } else if (line.startsWith('data:')) {
        event.data.push(line.slice(5).replace(/^ /, ''))
      }
    }
  }
}

// A fresh UUID (checkout attempts, top-ups, guest device ids).
export const uuid = () =>
  crypto.randomUUID?.() ??
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0
    return (char === 'x' ? random : (random & 0x3) | 0x8).toString(16)
  })

// Small per-bakery localStorage helpers for app state (cart, choices).
export const storage = {
  get(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(`bma:${TENANT}:${key}`))
      return value ?? fallback
    } catch {
      return fallback
    }
  },
  set(key, value) {
    try {
      if (value === undefined || value === null) localStorage.removeItem(`bma:${TENANT}:${key}`)
      else localStorage.setItem(`bma:${TENANT}:${key}`, JSON.stringify(value))
    } catch {
      // Storage can be unavailable (private mode, blocked site data).
    }
  },
}
