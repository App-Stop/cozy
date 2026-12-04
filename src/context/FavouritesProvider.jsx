import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FavouritesContext } from './favourites'
import { useAuth } from './auth'
import { useConfig } from './config'
import { favouritesApi } from '../services/endpoints'
import { storage } from '../services/api'

const GUEST_KEY = 'guest-favourites'

// Signed in: the account's favourites (GET/PUT/DELETE /favourites), which
// follow the customer between devices. A guest's hearts are kept in this
// browser and moved to the account when they sign in.
const FavouritesProvider = ({ children }) => {
  const { signedIn, openAuth } = useAuth()
  const { language } = useConfig()
  const [guestIds, setGuestIds] = useState(() => storage.get(GUEST_KEY, []))
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [pending, setPending] = useState({})
  const guestIdsRef = useRef(guestIds)

  useEffect(() => {
    guestIdsRef.current = guestIds
    storage.set(GUEST_KEY, guestIds)
  }, [guestIds])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setProducts(await favouritesApi.list())
    } catch (caught) {
      setError(caught)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!signedIn) return
    // Hearts saved as a guest join the account first.
    const carried = guestIdsRef.current
    Promise.allSettled(carried.map((id) => favouritesApi.add(id))).then(() => {
      if (carried.length) setGuestIds([])
      load()
    })
  }, [signedIn, language, load])

  // A signed-out visitor sees none of the account's list (it is fetched again on sign-in).
  const accountProducts = useMemo(() => (signedIn ? products : []), [signedIn, products])
  const accountIds = useMemo(() => accountProducts.map((product) => product.id), [accountProducts])
  const ids = signedIn ? accountIds : guestIds

  const toggle = useCallback(
    async (product) => {
      const id = product.id
      if (!signedIn) {
        setGuestIds((list) => (list.includes(id) ? list.filter((item) => item !== id) : [id, ...list]))
        return
      }

      const isSaved = accountIds.includes(id)
      // Optimistic: the heart changes at once and is put back if the server refuses.
      setProducts((list) => (isSaved ? list.filter((item) => item.id !== id) : [product, ...list]))
      setPending((current) => ({ ...current, [id]: true }))
      try {
        if (isSaved) await favouritesApi.remove(id)
        else await favouritesApi.add(id)
      } catch (caught) {
        setProducts((list) => (isSaved ? [product, ...list] : list.filter((item) => item.id !== id)))
        if (caught.status === 401) openAuth('login')
        setError(caught)
      } finally {
        setPending((current) => ({ ...current, [id]: false }))
      }
    },
    [signedIn, accountIds, openAuth],
  )

  const value = {
    ids,
    products: accountProducts,
    loading,
    error,
    reload: load,
    isFavourite: (productId) => ids.includes(productId),
    isPending: (productId) => Boolean(pending[productId]),
    toggle,
  }

  return <FavouritesContext.Provider value={value}>{children}</FavouritesContext.Provider>
}

export default FavouritesProvider
