// Every endpoint of the customer API (docs/openapi-customer.yaml), grouped as
// in the spec. All paths are under /v1/app. Functions return `data` unless they
// say otherwise; paged lists return `{ data, pagination }`.
import { call, request, setSession, getSession, storage, streamEvents, uuid } from './api'

const page = async (path, options) => {
  const { data, pagination } = await request(path, options)
  return { data: data ?? [], pagination: pagination ?? null }
}

/* ---------- App ---------- */

export const appApi = {
  // Waits at most 4 seconds (the caller keeps its last config on failure).
  config: () => call('/config', { auth: false, timeoutMs: 4000 }),
}

/* ---------- Menu ---------- */

export const menuApi = {
  branches: () => call('/branches', { auth: false }),
  branch: (branchId) => call(`/branches/${branchId}`, { auth: false }),
  menu: (branchId) => call('/menu', { auth: false, query: { branchId } }),
  product: (productId, branchId) =>
    call(`/menu/products/${productId}`, { auth: false, query: { branchId } }),
  deliveryCheck: ({ latitude, longitude }) =>
    call('/delivery/check', { method: 'POST', body: { latitude, longitude }, auth: false }),
}

/* ---------- Sign in ---------- */

export const authApi = {
  register: async (details) => {
    const data = await call('/auth/register', { method: 'POST', body: details, auth: false })
    setSession(data)
    return data
  },
  login: async ({ email, password }) => {
    const data = await call('/auth/login', { method: 'POST', body: { email, password }, auth: false })
    setSession(data)
    return data
  },
  // Ends this browser's session. Failing to reach the server still signs out here.
  logout: async () => {
    const refreshToken = getSession()?.refreshToken
    setSession(null)
    if (!refreshToken) return
    try {
      await call('/auth/logout', { method: 'POST', body: { refreshToken }, auth: false })
    } catch {
      // Signing out twice, or with a dead token, is fine.
    }
  },
  verifyEmail: (code) => call('/auth/verify-email', { method: 'POST', body: { code } }),
  resendCode: () => call('/auth/resend-code', { method: 'POST' }),
  forgotPassword: (email) => call('/auth/forgot-password', { method: 'POST', body: { email }, auth: false }),
  resetPassword: ({ email, code, password }) =>
    call('/auth/reset-password', { method: 'POST', body: { email, code, password }, auth: false }),
}

/* ---------- My account ---------- */

export const accountApi = {
  me: () => call('/me'),
  update: (changes) => call('/me', { method: 'PATCH', body: changes }),
  remove: async (password) => {
    await call('/me', { method: 'DELETE', body: { password } })
    setSession(null)
  },
  // Signs out every other device and returns a new session for this one.
  changePassword: async ({ currentPassword, newPassword }) => {
    const data = await call('/me/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword },
    })
    setSession(data)
    return data
  },
}

/* ---------- Addresses ---------- */

export const addressApi = {
  list: () => call('/addresses'),
  get: (id) => call(`/addresses/${id}`),
  create: (address) => call('/addresses', { method: 'POST', body: address }),
  update: (id, changes) => call(`/addresses/${id}`, { method: 'PATCH', body: changes }),
  remove: (id) => call(`/addresses/${id}`, { method: 'DELETE' }),
}

/* ---------- Favourites ---------- */

export const favouritesApi = {
  list: () => call('/favourites'),
  add: (productId) => call(`/favourites/${productId}`, { method: 'PUT' }),
  remove: (productId) => call(`/favourites/${productId}`, { method: 'DELETE' }),
}

/* ---------- Orders ---------- */

// A guest order is reached with its own secret token, never with an account token.
const orderAccess = (orderToken) =>
  orderToken ? { auth: false, headers: { 'X-Order-Token': orderToken } } : {}

export const ordersApi = {
  quote: (basket, { signal } = {}) => call('/orders/quote', { method: 'POST', body: basket, signal }),
  // Signed in: the account token. Guest: no token, `guest` (+ `address`) in the body.
  // Returns `{ order, created }`; `created` is false when this clientRequestId had already placed it.
  place: async (body, { guest = false } = {}) => {
    const { data, message } = await request('/orders', { method: 'POST', body, auth: !guest })
    return { order: data, message }
  },
  list: ({ status = 'all', page: pageNumber = 1, limit = 10 } = {}) =>
    page('/orders', { query: { status, page: pageNumber, limit } }),
  get: (orderId, { orderToken } = {}) => call(`/orders/${orderId}`, orderAccess(orderToken)),
  // By the number people see, with the email or phone used on the order (a
  // signed-in customer's own order needs only the number). The contact goes in
  // the body, never the address. The answer has no `payment` and no `orderToken`.
  track: ({ orderNumber, email, phone }) =>
    call('/orders/track', {
      method: 'POST',
      body: { orderNumber, ...(email ? { email } : {}), ...(phone ? { phone } : {}) },
    }),
  confirmPayment: (orderId, { orderToken } = {}) =>
    call(`/orders/${orderId}/confirm-payment`, { method: 'POST', ...orderAccess(orderToken) }),
  cancel: (orderId, { orderToken } = {}) =>
    call(`/orders/${orderId}/cancel`, { method: 'POST', ...orderAccess(orderToken) }),
  review: (orderId, { rating, comment }, { orderToken } = {}) =>
    call(`/orders/${orderId}/review`, {
      method: 'POST',
      body: comment ? { rating, comment } : { rating },
      ...orderAccess(orderToken),
    }),
}

/* ---------- Wallet and points ---------- */

export const walletApi = {
  get: ({ page: pageNumber = 1, limit = 20 } = {}) =>
    request('/wallet', { query: { page: pageNumber, limit } }).then(({ data, pagination }) => ({
      ...data,
      pagination: pagination ?? null,
    })),
  topUp: ({ amount, clientRequestId }) =>
    call('/wallet/top-up', { method: 'POST', body: { amount, clientRequestId } }),
  confirmTopUp: (topUpId) => call(`/wallet/top-up/${topUpId}/confirm`, { method: 'POST' }),
  getTopUp: (topUpId) => call(`/wallet/top-up/${topUpId}`),
}

export const pointsApi = {
  get: ({ page: pageNumber = 1, limit = 20 } = {}) =>
    request('/points', { query: { page: pageNumber, limit } }).then(({ data, pagination }) => ({
      ...data,
      pagination: pagination ?? null,
    })),
  withdraw: (points) => call('/points/withdraw', { method: 'POST', body: { points } }),
  scratchCards: () => call('/points/scratch-cards'),
  reveal: (cardId) => call(`/points/scratch-cards/${cardId}/reveal`, { method: 'POST' }),
}

/* ---------- Payment methods ---------- */

export const paymentMethodsApi = {
  list: () => call('/me/payment-methods'),
  remove: (id) => call(`/me/payment-methods/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  makeDefault: (id) => call(`/me/payment-methods/${encodeURIComponent(id)}/default`, { method: 'POST' }),
  // For Stripe's mobile PaymentSheet. Stripe's web Payment Element does not take ephemeral keys.
  ephemeralKey: (apiVersion) =>
    call('/me/payment-methods/ephemeral-key', { method: 'POST', body: { apiVersion } }),
}

/* ---------- Notifications ---------- */

export const notificationsApi = {
  list: ({ page: pageNumber = 1, limit = 20 } = {}) =>
    page('/notifications', { query: { page: pageNumber, limit } }),
  unreadCount: () => call('/notifications/unread-count').then((data) => data?.count ?? 0),
  readAll: () => call('/notifications/read-all', { method: 'POST' }),
  read: (id) => call(`/notifications/${id}/read`, { method: 'POST' }),
  preferences: () => call('/me/notification-preferences'),
  setPreference: (key, enabled) =>
    call('/me/notification-preferences', { method: 'PATCH', body: { key, enabled } }),
}

// Push needs the bakery's Firebase web config, which the API does not hand out:
// kept here for completeness, unused by the website (see the summary).
export const devicesApi = {
  register: ({ token, platform, language }, { orderToken } = {}) =>
    call('/devices', {
      method: 'POST',
      body: { token, platform, language },
      headers: orderToken ? { 'X-Order-Token': orderToken } : {},
    }),
  remove: (token) => call(`/devices/${encodeURIComponent(token)}`, { method: 'DELETE' }),
}

/* ---------- Help ---------- */

// A guest's vote is tied to an id this browser makes up once and keeps.
const deviceId = () => {
  let id = storage.get('device-id', null)
  if (!id) {
    id = uuid().replace(/-/g, '')
    storage.set('device-id', id)
  }
  return id
}

export const supportApi = {
  faqs: () => call('/help/faqs'),
  vote: (faqId, { helpful, comment }) =>
    call(`/help/faqs/${faqId}/vote`, {
      method: 'POST',
      body: {
        helpful,
        comment: comment?.trim().slice(0, 500) || null,
        ...(getSession() ? {} : { deviceId: deviceId() }),
      },
    }),
  uploadImage: (file) =>
    call('/support/images', { method: 'POST', rawBody: file, contentType: file.type }),
  tickets: ({ page: pageNumber = 1, limit = 20 } = {}) =>
    page('/support/tickets', { query: { page: pageNumber, limit } }),
  ticket: (id) => call(`/support/tickets/${id}`),
  createTicket: ({ orderId, type, message, imageId }) =>
    call('/support/tickets', {
      method: 'POST',
      body: { orderId, type, message, ...(imageId ? { imageId } : {}) },
    }),
  chat: ({ after, limit = 50 } = {}) => call('/support/chat', { query: { after, limit } }),
  sendMessage: ({ body, imageId }) =>
    call('/support/chat/messages', {
      method: 'POST',
      body: { ...(body ? { body } : {}), ...(imageId ? { imageId } : {}) },
    }),
  typing: (typing) => call('/support/chat/typing', { method: 'POST', body: { typing } }),
  stream: (handlers) => streamEvents('/support/chat/stream', handlers),
}
