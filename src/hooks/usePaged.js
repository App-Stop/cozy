import { useCallback, useEffect, useRef, useState } from 'react'

// A paged list: `load(page)` resolves `{ items, pagination, head? }`, where
// `head` is whatever else the first page carries (a wallet's balance, say).
// `loadMore()` appends the next page; `reload()` starts again from page 1.
// `deps` should be plain values (ids, strings, numbers).
export const usePaged = (load, deps = [], { enabled = true } = {}) => {
  const [version, setVersion] = useState(0)
  const key = JSON.stringify([version, ...deps])
  const [state, setState] = useState({
    items: [],
    head: null,
    pagination: null,
    key: null,
    loadingMore: false,
    error: null,
  })
  const loadRef = useRef(load)
  const pageRef = useRef(1)

  useEffect(() => {
    loadRef.current = load
    pageRef.current = state.pagination?.currentPage ?? 1
  })

  useEffect(() => {
    if (!enabled) return undefined

    let active = true
    loadRef.current(1)
      .then(({ items, pagination, head = null }) => {
        if (active) setState({ items, head, pagination, key, loadingMore: false, error: null })
      })
      .catch((error) => active && setState((current) => ({ ...current, key, error })))

    return () => {
      active = false
    }
  }, [enabled, key])

  const loadMore = useCallback(async () => {
    const next = pageRef.current + 1
    setState((current) => ({ ...current, loadingMore: true }))
    try {
      const { items, pagination, head } = await loadRef.current(next)
      setState((current) => ({
        ...current,
        items: [...current.items, ...items.filter((item) => !current.items.some((seen) => seen.id === item.id))],
        pagination,
        head: head ?? current.head,
        loadingMore: false,
        error: null,
      }))
    } catch (error) {
      setState((current) => ({ ...current, loadingMore: false, error }))
    }
  }, [])

  const reload = useCallback(() => setVersion((value) => value + 1), [])
  const setItems = useCallback(
    (update) => setState((current) => ({ ...current, items: update(current.items) })),
    [],
  )
  const setHead = useCallback(
    (update) => setState((current) => ({ ...current, head: update(current.head) })),
    [],
  )

  const current = state.key === key
  // A different list (another tab, say) shows nothing of the last one.
  const sameList = state.key !== null && JSON.stringify(JSON.parse(state.key).slice(1)) === JSON.stringify(deps)

  return {
    items: sameList ? state.items : [],
    head: sameList ? state.head : null,
    pagination: sameList ? state.pagination : null,
    loading: enabled && !current,
    loadingMore: state.loadingMore,
    error: current ? state.error : null,
    reload,
    loadMore,
    setItems,
    setHead,
  }
}

// `GET /wallet` and `GET /points` put the history under `items`.
export const splitHistory = ({ items = [], pagination = null, ...head }) => ({ items, pagination, head })

// Plain lists answer `{ data, pagination }`.
export const splitList = ({ data = [], pagination = null }) => ({ items: data, pagination })
