import { useCallback, useEffect, useRef, useState } from 'react'

// Runs `load` when `deps` change (and on `reload()`), keeping the last data
// while a new request is in flight. Pass `enabled: false` to skip it.
// `deps` should be plain values (ids, strings, numbers).
export const useRequest = (load, deps = [], { enabled = true, initialData = null } = {}) => {
  const [version, setVersion] = useState(0)
  const key = JSON.stringify([version, ...deps])
  // `key` says which request a result belongs to, so `loading` needs no state of its own.
  const [state, setState] = useState({ data: initialData, error: null, key: null })
  const loadRef = useRef(load)

  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    if (!enabled) return undefined

    let active = true
    loadRef.current()
      .then((data) => active && setState({ data, error: null, key }))
      .catch((error) => active && setState((current) => ({ ...current, error, key })))

    return () => {
      active = false
    }
  }, [enabled, key])

  const reload = useCallback(() => setVersion((value) => value + 1), [])
  const setData = useCallback(
    (update) =>
      setState((current) => ({
        ...current,
        data: typeof update === 'function' ? update(current.data) : update,
      })),
    [],
  )

  const current = state.key === key
  return {
    data: state.data,
    error: current ? state.error : null,
    loading: enabled && !current,
    reload,
    setData,
  }
}
