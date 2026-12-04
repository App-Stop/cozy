import { formatPrice } from '../lib/format'

// Seconds the "Placing order" modal waits (so the order can still be changed)
// before it is sent. Keep in sync with `.order-progress-bar` in pages/checkout.css.
export const PLACE_ORDER_DELAY = 5

// Rider tip suggestions in major units of the bakery's currency.
export const tipAmounts = (currencyCode) =>
  ['PKR', 'INR', 'LKR', 'BDT', 'NPR'].includes(currencyCode) ? [50, 100, 150, 200, 300, 500] : [1, 2, 3, 5, 10, 15]

// `amount` is what will be collected (after any wallet part).
export const describePayment = (method, amount, { pickup = false } = {}) => {
  if (method === 'card') {
    return {
      icon: 'payment-card',
      title: 'Credit or Debit card',
      detail: `${formatPrice(amount)} will be charged to your card`,
      short: 'Card',
    }
  }
  if (method === 'wallet') {
    return {
      icon: 'wallet-coin',
      title: 'Wallet',
      detail: `${formatPrice(amount)} paid from your wallet balance`,
      short: 'Wallet',
    }
  }
  return {
    icon: 'payment-cash',
    title: 'Cash',
    detail: `Pay ${formatPrice(amount)} in cash ${pickup ? 'at the counter' : 'to the rider'}`,
    short: 'Cash',
  }
}
