import { useState } from 'react'
import { useCart } from '../../context/cart'

// Shared by the cart drawer and the checkout order summary. The code is sent
// with the quote; the server says whether it applies.
const PromoCode = () => {
  const { promoCode, promoError, applyPromoCode, removePromoCode, quote, quoting } = useCart()
  const [code, setCode] = useState('')

  if (promoCode) {
    const applied = quote?.promo?.code === promoCode
    return (
      <div className="cart-promo">
        <span className="cart-promo-applied">
          Code <strong>{promoCode}</strong> {applied ? 'applied' : quoting ? 'checking…' : 'added'}
        </span>
        <button type="button" className="cart-promo-action" onClick={removePromoCode}>
          Remove
        </button>
      </div>
    )
  }

  return (
    <div>
      <form
        className="cart-promo"
        onSubmit={(event) => {
          event.preventDefault()
          applyPromoCode(code)
          setCode('')
        }}
      >
        <input
          className="cart-promo-input"
          placeholder="Enter promo code"
          aria-label="Promo code"
          maxLength={32}
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
        <button type="submit" className="cart-promo-action" disabled={!code.trim()}>
          Apply
        </button>
      </form>
      {promoError && <p className="modal-error">{promoError}</p>}
    </div>
  )
}

export default PromoCode
