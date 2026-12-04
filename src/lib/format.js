// Money arrives as whole paisa or cents (250000 is 2,500.00) and is shown with
// the bakery's currency symbol. Dates are shown in the bakery's time zone.
// ConfigProvider sets both from GET /config.

let currencySymbol = 'Rs'
let timeZone

export const setCurrencySymbol = (symbol) => {
  if (symbol) currencySymbol = symbol
}

export const setTimeZone = (zone) => {
  timeZone = zone || undefined
}

const number = (value, fractions) =>
  new Intl.NumberFormat('en', {
    minimumFractionDigits: fractions,
    maximumFractionDigits: fractions,
  }).format(value)

// `formatPrice(250000)` → "Rs 2,500"; `formatPrice(4550)` → "Rs 45.50".
export const formatPrice = (minor) => {
  const value = Math.abs(Number(minor) || 0) / 100
  const text = number(value, Number.isInteger(value) ? 0 : 2)
  const symbol = currencySymbol.length > 1 ? `${currencySymbol} ` : currencySymbol
  return `${Number(minor) < 0 ? '-' : ''}${symbol}${text}`
}

// Major units typed by a person (e.g. "250") → minor units (25000).
export const toMinor = (major) => Math.round(Number(major) * 100)

const formatter = (options) => {
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone, ...options })
  } catch {
    return new Intl.DateTimeFormat('en-GB', options)
  }
}

export const formatDate = (iso) =>
  iso ? formatter({ day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso)) : ''

export const formatTime = (iso) =>
  iso ? formatter({ hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso)) : ''

export const formatDateTime = (iso) => (iso ? `${formatDate(iso)}, ${formatTime(iso)}` : '')

// The bakery's calendar day of an ISO date, as "YYYY-MM-DD" (for Today / Yesterday groups).
export const dayKey = (date) => {
  const parts = Object.fromEntries(
    formatter({ year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date(date))
      .map((part) => [part.type, part.value]),
  )
  return `${parts.year}-${parts.month}-${parts.day}`
}

export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

// "House 4, Street 9, Clifton, Karachi"
export const formatAddress = (address) =>
  address
    ? [address.addressLine1, address.addressLine2, address.area, address.city].filter(Boolean).join(', ')
    : ''

export const ORDER_STATUS_LABELS = {
  awaiting_payment: 'Awaiting payment',
  placed: 'Placed',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready: 'Ready',
  out_for_delivery: 'Out for delivery',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export const orderStatusLabel = (status, fulfilment) =>
  status === 'completed' ? (fulfilment === 'pickup' ? 'Collected' : 'Delivered') : ORDER_STATUS_LABELS[status] ?? status

export const PAYMENT_LABELS = { cod: 'Cash', card: 'Card', wallet: 'Wallet' }
