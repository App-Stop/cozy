import { useCallback, useEffect, useState } from 'react'
import { OrderContext } from './order'
import { useAuth } from './auth'
import { ordersApi } from '../services/endpoints'
import { storage } from '../services/api'

const GUEST_ORDERS = 'guest-orders'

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

  // The Track modal takes the number people see (e.g. 1042); the API needs the id.
  const findOrderByNumber = useCallback(
    async (number) => {
      const wanted = Number(number)
      const guest = Object.entries(guestOrders).find(([, entry]) => entry.number === wanted)
      if (guest) return guest[0]
      if (!signedIn) return null

      for (let page = 1; page <= 5; page += 1) {
        const { data, pagination } = await ordersApi.list({ status: 'all', page, limit: 100 })
        const match = data.find((order) => order.number === wanted)
        if (match) return match.id
        if (!pagination || page >= pagination.totalPages) break
      }
      return null
    },
    [guestOrders, signedIn],
  )

  const value = {
    guestOrders,
    saveGuestOrder,
    tokenFor,
    findOrderByNumber,
    pendingPayments: signedIn ? pendingPayments : [],
    refreshPending,
  }

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>
}

export default OrderProvider
