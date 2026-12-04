import { AlertCircle } from 'lucide-react'
import { useCart } from '../../context/cart'

// Messages that belong to the whole basket (closed branch, minimum order,
// outside the delivery area…), as the quote reports them.
const BasketErrors = () => {
  const { basketErrors, quoteError } = useCart()
  const messages = basketErrors.length
    ? basketErrors.map((entry) => entry.message)
    : quoteError && !quoteError.fieldErrors.length
      ? [quoteError.message]
      : []

  if (messages.length === 0) return null

  return (
    <div className="cart-alert" role="alert">
      <AlertCircle strokeWidth={1.5} aria-hidden="true" />
      <div>
        {messages.map((message) => (
          <p key={message}>{message}</p>
        ))}
      </div>
    </div>
  )
}

export default BasketErrors
