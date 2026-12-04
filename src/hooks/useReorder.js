import { useCart } from '../context/cart'
import { ordersApi } from '../services/endpoints'

// "Order the same again": the order's lines go back into the basket as
// choices; the next quote prices them at today's menu and reports anything
// that changed, line by line. Lines whose product was deleted are skipped.
export const useReorder = () => {
  const { addItem, openCart } = useCart()

  return async (order) => {
    const full = order.items ? order : await ordersApi.get(order.id)
    let skipped = 0
    full.items.forEach((line) => {
      if (!line.productId) {
        skipped += 1
        return
      }
      addItem({
        productId: line.productId,
        sizeId: line.sizeId ?? null,
        addonOptionIds: (line.addons ?? []).map((addon) => addon.optionId).filter(Boolean),
        quantity: line.quantity,
        note: line.note ?? null,
      })
    })
    openCart()
    return { skipped }
  }
}
