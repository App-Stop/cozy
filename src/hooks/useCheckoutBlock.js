import { useCart } from '../context/cart'
import { useFulfilment } from '../context/location'
import { useConfig } from '../context/config'

// Why checkout cannot start yet, or null. Checked before the server's answer
// so checkout never starts on a dead end.
export const useCheckoutBlock = () => {
  const { quote, quoteError, items } = useCart()
  const { branch, type } = useFulfilment()
  const { acceptingOrders, unavailable } = useConfig()

  if (items.length === 0) return 'Your cart is empty.'
  if (unavailable) return 'This bakery is not available right now.'
  if (!acceptingOrders) return 'Online ordering opens soon.'
  if (!branch) return type === 'pickup' ? 'Choose a shop to collect from.' : 'No branch is delivering right now.'
  if (quoteError) return 'Fix the basket above to continue.'
  if (!quote) return 'Pricing your basket…'
  if (quote.paymentMethods?.length === 0) return 'This bakery is not taking payments online yet.'
  return null
}
