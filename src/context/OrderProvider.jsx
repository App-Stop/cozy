import { useCallback, useEffect, useState } from 'react'
import { OrderContext } from './order'
import { useAuth } from './auth'
import { ordersApi } from '../services/endpoints'
import { TENANT, storage } from '../services/api'

const GUEST_ORDERS = 'guest-orders'
const TRACKED_KEY = `bma:${TENANT}:tracked-orders`

const readTracked = () => {
  try {
    return JSON.parse(sessionStorage.getItem(TRACKED_KEY)) ?? {}
  } catch {
    return {}
  }
}

const writeTracked = (value) => {
  try {
    sessionStorage.setItem(TRACKED_KEY, JSON.stringify(value))
  } catch {
    // Private mode or storage full: the lookup just lasts until the page reloads.
  }
}

// Remembers guest orders' secret tokens (the only way back to an order placed
// without an account) and the signed-in customer's unpaid card orders, so the
// site can offer to finish paying for them.
const OrderProvider = ({ children }) => {
  const { signedIn } = useAuth()
  // `{ [orderId]: { token, number, placedAt } }`
  const [guestOrders, setGuestOrders] = useState(() => storage.get(GUEST_ORDERS, {}))
  const [pendingPayments, setPendingPayments] = useState([])

  useEffect(() => storage.set(GUEST_ORDERS, guestOrders), [guestOrders])

  const refreshPending = useCallback(async () => {
    if (!signedIn) return
    try {
      const { data } = await ordersApi.list({ status: 'active', limit: 20 })
      setPendingPayments(data.filter((order) => order.status === 'awaiting_payment'))
    } catch {
      // Not worth interrupting the page for.
    }
  }, [signedIn])

  // On start (and after signing in): re-open any card order that is not paid yet.
  useEffect(() => {
    // The list is set once the request answers, not during the effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refreshPending()
  }, [refreshPending])

  const saveGuestOrder = useCallback((order, token) => {
    if (!token) return
    setGuestOrders((list) => ({
      ...list,
      [order.id]: { token, number: order.number, placedAt: order.placedAt },
    }))
  }, [])

  const tokenFor = useCallback((orderId) => guestOrders[orderId]?.token ?? null, [guestOrders])

  // Orders opened with "Track your order": `{ [orderId]: { orderNumber, email?, phone? } }`.
  // The email or phone stays in this tab only (sessionStorage), never in the address.
  const [trackedOrders, setTrackedOrders] = useState(() => readTracked())

  useEffect(() => writeTracked(trackedOrders), [trackedOrders])

  const lookupFor = useCallback((orderId) => trackedOrders[orderId] ?? null, [trackedOrders])

  // The Track modal takes the number people see (e.g. 1042) and the email or
  // phone used on the order; POST /orders/track answers the order. A guest
  // order placed in this browser opens with its own token instead (full access).
  const trackOrder = useCallback(
    async ({ orderNumber, email, phone }) => {
      const wanted = Number(orderNumber)
      const guest = Object.entries(guestOrders).find(([, entry]) => entry.number === wanted)
      if (guest) return { id: guest[0] }

      const order = await ordersApi.track({ orderNumber: wanted, email, phone })
      // A signed-in customer's own order is read by id like any other: no lookup to keep.
      if (email || phone || !signedIn) {
        setTrackedOrders((list) => ({
          ...list,
          [order.id]: { orderNumber: wanted, ...(email ? { email } : {}), ...(phone ? { phone } : {}) },
        }))
      }
      return order
    },
    [guestOrders, signedIn],
  )

  const value = {
    guestOrders,
    saveGuestOrder,
    tokenFor,
    lookupFor,
    trackOrder,
    pendingPayments: signedIn ? pendingPayments : [],
    refreshPending,
  }

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>
}

export default OrderProvider
