import { useId } from 'react'
import { createPortal } from 'react-dom'
import { AlertCircle, Croissant, Minus } from 'lucide-react'
import { IconButton } from '../modals/Modal'
import ModalImage from '../modals/ModalImage'
import ProductImage from '../ProductImage'
import PromoCode from './PromoCode'
import BasketErrors from './BasketErrors'
import { useCheckoutBlock } from '../../hooks/useCheckoutBlock'
import { PriceRows, WalletRows } from '../checkout/OrderParts'
import { lineChoices, priceRows } from '../../lib/orderTotals'
import { useDialog } from '../../hooks/useDialog'
import { checkoutPath, productPath } from '../../hooks/useHashRoute'
import { MAX_QUANTITY, describeChoices, estimateLine, lineKey, useCart } from '../../context/cart'
import { useFulfilment } from '../../context/location'
import { useMenu, needsOptions } from '../../context/menu'
import { useConfig } from '../../context/config'
import { formatPrice } from '../../lib/format'
import { branchStatusText } from '../../lib/branch'
import panelCloseIcon from '../../assets/cart/panel-close.svg'
import deleteIcon from '../../assets/cart/delete.svg'
import plusSmallIcon from '../../assets/cart/plus-small.svg'
import plusIcon from '../../assets/cart/plus.svg'
import plusRoundIcon from '../../assets/cart/plus-round.svg'
import discountIcon from '../../assets/cart/discount.svg'
import arrowRightWhiteIcon from '../../assets/cart/arrow-right-white.svg'
import arrowRightPrimaryIcon from '../../assets/cart/arrow-right-primary.svg'

const scrollToMenu = () =>
  requestAnimationFrame(() => document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' }))

const FulfilmentRow = () => {
  const { closeCart } = useCart()
  const { config } = useConfig()
  const { type, label, value, branch, openLocationPicker } = useFulfilment()

  const change = () => {
    closeCart()
    openLocationPicker()
  }

  return (
    <div className="cart-fulfilment">
      <div className="cart-fulfilment-info">
        <ModalImage name={type === 'pickup' ? 'pickup-shop' : 'delivery-scooter'} className="cart-fulfilment-icon" />
        <div className="cart-fulfilment-text">
          <p className="cart-fulfilment-label">{label}</p>
          <p className="cart-fulfilment-value">{value}</p>
          {branch && type === 'delivery' && (
            <p className="cart-fulfilment-branch">
              From {branch.name}
              {branch.status !== 'open' && ` · ${branchStatusText(branch, config.timezone)}`}
            </p>
          )}
        </div>
      </div>

      <button type="button" className="cart-chip" onClick={change}>
        Change
      </button>
    </div>
  )
}

// `line` is the server's priced line when there is a quote; otherwise the
// menu price is shown until a branch is chosen.
const CartItem = ({ item, line, errors }) => {
  const { setQuantity } = useCart()
  const { getProduct } = useMenu()
  const product = getProduct(item.productId)
  const key = lineKey(item)
  const name = line?.productName ?? product?.name ?? 'Item'
  const choices = line ? lineChoices(line) : describeChoices(product, item)
  const unavailable = errors?.length > 0

  return (
    <div className={`cart-item ${unavailable ? 'cart-item--error' : ''}`}>
      <div className="cart-item-main">
        <ProductImage src={product?.photoThumbUrl} className="cart-item-image" />

        <div className="cart-item-info">
          <a href={productPath(item.productId)} className="cart-item-name">
            {name}
          </a>
          {choices && <p className="cart-item-choices">{choices}</p>}
          {item.note && <p className="cart-item-choices">“{item.note}”</p>}

          <div className="cart-item-row">
            <div className="cart-item-prices">
              <span className="cart-item-price">
                {formatPrice(line ? line.lineTotal : estimateLine(product, item))}
              </span>
              {line?.compareAtUnitPrice != null && (
                <s className="cart-item-original">{formatPrice(line.compareAtUnitPrice * line.quantity)}</s>
              )}
              {line?.discount > 0 && <span className="cart-badge">-{formatPrice(line.discount)}</span>}
            </div>

            <div className="cart-stepper">
              <button
                type="button"
                aria-label={item.quantity === 1 ? `Remove ${name}` : `Decrease ${name}`}
                onClick={() => setQuantity(key, item.quantity - 1)}
              >
                {item.quantity === 1 ? <img src={deleteIcon} alt="" /> : <Minus size={18} strokeWidth={1.5} color="#111111" />}
              </button>
              <span className="cart-stepper-count" aria-live="polite">
                {item.quantity}
              </span>
              <button
                type="button"
                aria-label={`Increase ${name}`}
                disabled={item.quantity >= MAX_QUANTITY}
                onClick={() => setQuantity(key, item.quantity + 1)}
              >
                <img src={plusSmallIcon} alt="" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {line?.nextTier && (
        <p className="cart-item-offer">
          Add {line.nextTier.addQuantity} more to <span>get {Number(line.nextTier.percentOff)}% off</span>
        </p>
      )}

      {errors?.map((message) => (
        <p key={message} className="cart-item-error" role="alert">
          <AlertCircle strokeWidth={1.5} aria-hidden="true" />
          {message}
          <button type="button" className="auth-link" onClick={() => setQuantity(key, 0)}>
            Remove
          </button>
        </p>
      ))}
    </div>
  )
}

const Suggestions = () => {
  const { quote, addItem } = useCart()
  const { getProduct } = useMenu()
  const suggestions = quote?.suggestions ?? []

  if (suggestions.length === 0) return null

  const add = (suggestion) => {
    if (needsOptions(getProduct(suggestion.id))) window.location.assign(productPath(suggestion.id))
    else addItem({ productId: suggestion.id })
  }

  return (
    <div className="cart-suggestions">
      <h3 className="cart-subtitle">Frequently bought together</h3>
      {suggestions.map((suggestion) => (
        <div key={suggestion.id} className="cart-suggestion">
          <ProductImage src={suggestion.photoThumbUrl ?? suggestion.photoUrl} className="cart-suggestion-image" />
          <span className="cart-suggestion-name">{suggestion.name}</span>
          <span className="cart-suggestion-price">+{formatPrice(suggestion.price)}</span>
          <button type="button" className="cart-round-btn" aria-label={`Add ${suggestion.name}`} onClick={() => add(suggestion)}>
            <img src={plusRoundIcon} alt="" />
          </button>
        </div>
      ))}
    </div>
  )
}

const CartContents = ({ onBrowse }) => {
  const { items, quote, lineErrors, closeCart } = useCart()
  const blocked = useCheckoutBlock()

  const handleCheckout = () => {
    closeCart()
    window.location.assign(checkoutPath)
  }

  return (
    <>
      <div className="cart-scroll">
        <div className="cart-section">
          <FulfilmentRow />

          <BasketErrors />

          <div className="cart-items">
            {items.map((item, index) => (
              <CartItem key={lineKey(item)} item={item} line={quote?.items?.[index]} errors={lineErrors[index]} />
            ))}
            <button type="button" className="cart-add-more" onClick={onBrowse}>
              <img src={plusIcon} alt="" />
              Add more items
            </button>
          </div>

          <Suggestions />
        </div>

        <hr className="cart-divider" />

        <div className="cart-summary">
          {quote ? (
            <PriceRows rows={priceRows(quote)} />
          ) : (
            <p className="modal-hint">Your total appears once the bakery has priced your basket.</p>
          )}

          {quote?.fulfilment === 'delivery' && quote.minimumOrder > quote.subtotal && (
            <p className="cart-item-offer">
              Add {formatPrice(quote.minimumOrder - quote.subtotal)} more to reach the{' '}
              <span>{formatPrice(quote.minimumOrder)} delivery minimum</span>
            </p>
          )}

          <PromoCode />

          {quote?.discount > 0 && (
            <p className="cart-savings">
              <img src={discountIcon} alt="" />
              You’ve saved {formatPrice(quote.discount)} with discounts
            </p>
          )}

          {quote?.pointsEarned > 0 && (
            <p className="cart-points">
              <Croissant strokeWidth={1.5} aria-hidden="true" />
              Earn {quote.pointsEarned} points when this order is completed
            </p>
          )}
        </div>
      </div>

      <div className="cart-footer">
        <div className="cart-total">
          <span>Total</span>
          <strong>{quote ? formatPrice(quote.total) : '—'}</strong>
        </div>
        <WalletRows totals={quote} />
        <button
          type="button"
          className="modal-btn modal-btn-primary cart-checkout"
          disabled={Boolean(blocked)}
          onClick={handleCheckout}
        >
          Checkout
          <img src={arrowRightWhiteIcon} alt="" />
        </button>
        {blocked && <p className="modal-hint text-center">{blocked}</p>}
      </div>
    </>
  )
}

const CartEmpty = ({ onBrowse }) => (
  <div className="cart-empty">
    <div className="cart-empty-copy">
      <ModalImage name="cart-empty" className="cart-empty-image" />
      <div className="cart-empty-heading">
        <h3 className="cart-empty-title">Looks empty here</h3>
        <p className="cart-empty-text">You haven’t added anything to your cart</p>
      </div>
    </div>

    <button type="button" className="cart-empty-btn" onClick={onBrowse}>
      Order Now
      <img src={arrowRightPrimaryIcon} alt="" />
    </button>
  </div>
)

const CartDrawer = () => {
  const { items, count, closeCart } = useCart()
  const titleId = useId()
  const dialogRef = useDialog(closeCart)

  const browseMenu = () => {
    closeCart()
    if (window.location.hash.startsWith('#/')) window.location.assign('#menu')
    else scrollToMenu()
  }

  const handleBackdropMouseDown = (event) => {
    if (event.target === event.currentTarget) closeCart()
  }

  return createPortal(
    <div className="cart-backdrop" onMouseDown={handleBackdropMouseDown}>
      <aside
        ref={dialogRef}
        className="cart-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="cart-header">
          <h2 id={titleId} className="cart-title">
            Cart ({count})
          </h2>
          <IconButton icon={panelCloseIcon} label="Close cart" onClick={closeCart} />
        </div>

        {items.length === 0 ? <CartEmpty onBrowse={browseMenu} /> : <CartContents onBrowse={browseMenu} />}
      </aside>
    </div>,
    document.body,
  )
}

const CartSidebar = () => {
  const { isOpen } = useCart()
  return isOpen ? <CartDrawer /> : null
}

export default CartSidebar
