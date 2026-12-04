import { formatPrice } from './format'

// "1 lb · Happy Birthday · Roasted nuts" from a quote or order line.
export const lineChoices = (line) =>
  [line.sizeName, ...(line.addons ?? []).map((addon) => addon.optionName)].filter(Boolean).join(' · ')

// Every part of the server's price that is not zero, in the order of
// `total = subtotal - discount + deliveryFee + option fee + tax (on top) + tip`.
export const priceRows = (totals, { fulfilment } = {}) => {
  if (!totals) return []
  const option = totals.deliveryOption
  const rows = [{ label: 'Subtotal', value: formatPrice(totals.subtotal) }]
  const saving = (label, amount) =>
    amount > 0 && rows.push({ label, value: `-${formatPrice(amount)}`, tone: 'saving' })

  if ('promo' in totals) {
    // A quote splits the promo code's saving from the quantity discounts.
    const promoDiscount = totals.promo?.discount ?? 0
    saving('Discounts', (totals.discount ?? 0) - promoDiscount)
    saving(`Promo (${totals.promo?.code})`, promoDiscount)
  } else {
    // An order keeps the total saved and the code used.
    saving(totals.promoCode ? `Discounts (${totals.promoCode})` : 'Discounts', totals.discount ?? 0)
  }
  if ((fulfilment ?? totals.fulfilment) !== 'pickup') {
    rows.push({ label: 'Delivery fee', value: totals.deliveryFee ? formatPrice(totals.deliveryFee) : 'Free' })
  }
  if (option?.extraFee) rows.push({ label: option.name, value: formatPrice(option.extraFee) })
  if (totals.tax > 0) {
    const rate = totals.taxRate ? ` (${Number(totals.taxRate)}%)` : ''
    rows.push({
      label: `${totals.taxLabel ?? 'Tax'}${rate}${totals.taxIncluded ? ' incl.' : ''}`,
      value: formatPrice(totals.tax),
      tone: totals.taxIncluded ? 'muted' : undefined,
    })
  }
  if (totals.tip > 0) rows.push({ label: 'Rider tip', value: formatPrice(totals.tip) })
  return rows
}
