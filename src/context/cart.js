import { createContext, useContext } from 'react'

export const CartContext = createContext(null)

export const useCart = () => {
  const context = useContext(CartContext)
  if (!context) throw new Error('useCart must be used inside <CartProvider>')
  return context
}

export const MAX_QUANTITY = 20
export const MAX_LINES = 30

// Two lines are the same when every choice matches.
export const lineKey = ({ productId, sizeId, addonOptionIds, note }) =>
  [productId, sizeId ?? '', [...(addonOptionIds ?? [])].sort().join(','), note ?? ''].join('|')

const findOptions = (product, ids = []) =>
  (product?.addonSets ?? []).flatMap((set) =>
    set.options.filter((option) => ids.includes(option.id)).map((option) => ({ ...option, setName: set.name })),
  )

// "1 lb · Happy Birthday" for a line built from the menu (before a quote).
export const describeChoices = (product, item) => {
  const size = product?.sizes?.find((entry) => entry.id === item.sizeId)
  return [size?.name, ...findOptions(product, item.addonOptionIds).map((option) => option.name)]
    .filter(Boolean)
    .join(' · ')
}

// The menu price of one line, for display only until the server's quote arrives.
export const estimateLine = (product, item) => {
  if (!product) return 0
  const size = product.sizes?.find((entry) => entry.id === item.sizeId)
  const base = size?.price ?? product.price ?? product.priceFrom ?? 0
  const extras = findOptions(product, item.addonOptionIds).reduce((sum, option) => sum + option.price, 0)
  return (base + extras) * item.quantity
}

// Splits a quote's 422 list into per-line messages and basket-wide ones.
export const splitBasketErrors = (fieldErrors = []) => {
  const lines = {}
  const basket = []
  fieldErrors.forEach((entry) => {
    const match = entry.path?.match(/^items\[(\d+)\]/)
    if (match) (lines[Number(match[1])] ??= []).push(entry.message)
    else basket.push(entry)
  })
  return { lines, basket }
}
