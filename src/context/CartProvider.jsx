import { useCallback, useEffect, useMemo, useState } from 'react'
import { CartContext, MAX_LINES, MAX_QUANTITY, lineKey, splitBasketErrors } from './cart'
import { useFulfilment } from './location'
import { useAuth } from './auth'
import { useConfig } from './config'
import { ordersApi } from '../services/endpoints'
import { storage } from '../services/api'

const QUOTE_DELAY_MS = 300

// The basket is kept as choices only: `{ productId, sizeId, addonOptionIds,
// quantity, note }`. After every change it is priced on the server
// (POST /orders/quote) and the screens show exactly what comes back.
const CartProvider = ({ children }) => {
  const { branch, type, coords } = useFulfilment()
  const { signedIn } = useAuth()
  const { features, language } = useConfig()

  const [items, setItems] = useState(() => storage.get('cart', []))
  const [promoCode, setPromoCodeState] = useState(() => storage.get('promo', null))
  const [promoError, setPromoError] = useState('')
  const [tip, setTip] = useState(0)
  const [deliveryOptionId, setDeliveryOptionId] = useState(null)
  const [useWallet, setUseWallet] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  // `pricedFor` is the basket the last answer was for: until it matches, a quote is on its way.
  const [quoteState, setQuoteState] = useState({ quote: null, error: null, pricedFor: null })

  useEffect(() => storage.set('cart', items), [items])
  useEffect(() => storage.set('promo', promoCode), [promoCode])

  const isDelivery = type === 'delivery'
  const deliveryOption = isDelivery ? branch?.deliveryOptions?.find((option) => option.id === deliveryOptionId) : null
  const walletOn = useWallet && signedIn && Boolean(features.wallet)

  const basket = useMemo(() => {
    if (!branch || items.length === 0) return null
    return {
      branchId: branch.id,
      fulfilment: type,
      items: items.map(({ productId, sizeId, addonOptionIds, quantity, note }) => ({
        productId,
        quantity,
        ...(sizeId ? { sizeId } : {}),
        ...(addonOptionIds?.length ? { addonOptionIds } : {}),
        ...(note ? { note } : {}),
      })),
      ...(promoCode ? { promoCode } : {}),
      ...(isDelivery && tip > 0 ? { tip } : {}),
      ...(deliveryOption ? { deliveryOptionId: deliveryOption.id } : {}),
      ...(walletOn ? { useWallet: true } : {}),
      ...(isDelivery && coords ? { location: coords } : {}),
    }
  }, [branch, items, type, promoCode, isDelivery, tip, deliveryOption, walletOn, coords])

  // Re-price after every change (debounced; an older answer never wins).
  useEffect(() => {
    if (!basket) return undefined

    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const quote = await ordersApi.quote(basket, { signal: controller.signal })
        setQuoteState({ quote, error: null, pricedFor: basket })
      } catch (error) {
        if (controller.signal.aborted) return
        // A bad promo code only removes the code; the basket is priced without it.
        const promoMessage = error.field?.('promoCode')
        if (promoMessage && basket.promoCode) {
          setPromoError(promoMessage)
          setPromoCodeState(null)
          return
        }
        setQuoteState({ quote: null, error, pricedFor: basket })
      }
    }, QUOTE_DELAY_MS)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
    // The language changes product names in the quote.
  }, [basket, language])

  const addItem = useCallback(({ productId, sizeId = null, addonOptionIds = [], quantity = 1, note = null }) => {
    let added = true
    const entry = { productId, sizeId, addonOptionIds, note: note?.trim() || null }
    const key = lineKey(entry)
    setItems((list) => {
      const existing = list.find((item) => lineKey(item) === key)
      if (existing) {
        return list.map((item) =>
          item === existing ? { ...item, quantity: Math.min(MAX_QUANTITY, item.quantity + quantity) } : item,
        )
      }
      if (list.length >= MAX_LINES) {
        added = false
        return list
      }
      return [...list, { ...entry, quantity: Math.min(MAX_QUANTITY, quantity) }]
    })
    return added
  }, [])

  const setQuantity = useCallback(
    (key, quantity) =>
      setItems((list) =>
        quantity <= 0
          ? list.filter((item) => lineKey(item) !== key)
          : list.map((item) => (lineKey(item) === key ? { ...item, quantity: Math.min(MAX_QUANTITY, quantity) } : item)),
      ),
    [],
  )

  const clearCart = useCallback(() => {
    setItems([])
    setPromoCodeState(null)
    setTip(0)
    setUseWallet(false)
  }, [])

  const quoteError = basket ? quoteState.error : null
  const errors = splitBasketErrors(quoteError?.fieldErrors)

  const value = {
    items,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    basket,
    quote: basket ? quoteState.quote : null,
    quoteError,
    quoting: Boolean(basket) && quoteState.pricedFor !== basket,
    lineErrors: errors.lines,
    basketErrors: errors.basket,
    promoCode,
    promoError,
    applyPromoCode: (code) => {
      setPromoError('')
      setPromoCodeState(code.trim().toUpperCase() || null)
    },
    removePromoCode: () => {
      setPromoError('')
      setPromoCodeState(null)
    },
    tip: isDelivery ? tip : 0,
    setTip,
    deliveryOptionId: deliveryOption?.id ?? null,
    setDeliveryOptionId,
    useWallet: walletOn,
    setUseWallet,
    isOpen,
    openCart: () => setIsOpen(true),
    closeCart: () => setIsOpen(false),
    addItem,
    setQuantity,
    removeLine: (key) => setQuantity(key, 0),
    clearCart,
  }

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export default CartProvider
