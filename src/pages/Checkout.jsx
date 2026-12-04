import { useId, useRef, useState } from 'react'
import { AlertCircle, ChevronRight, MailCheck, UserRound, Wallet, Zap } from 'lucide-react'
import Breadcrumb from '../components/Breadcrumb'
import PromoCode from '../components/cart/PromoCode'
import BasketErrors from '../components/cart/BasketErrors'
import ModalImage from '../components/modals/ModalImage'
import { TextField } from '../components/modals/ModalParts'
import PaymentPicker from '../components/checkout/PaymentPicker'
import PlacingOrderModal from '../components/checkout/PlacingOrderModal'
import StripePaymentModal from '../components/checkout/StripePaymentModal'
import { AppPromoCard, OrderLines, PriceRows, WalletRows } from '../components/checkout/OrderParts'
import { priceRows } from '../lib/orderTotals'
import { useCart } from '../context/cart'
import { useFulfilment } from '../context/location'
import { useAuth } from '../context/auth'
import { useConfig } from '../context/config'
import { useOrders } from '../context/order'
import { ordersApi } from '../services/endpoints'
import { uuid } from '../services/api'
import { useCheckoutBlock } from '../hooks/useCheckoutBlock'
import { describePayment, tipAmounts } from '../data/orders'
import { formatPrice, toMinor } from '../lib/format'
import { checkoutPath, trackingPath } from '../hooks/useHashRoute'
import discountIcon from '../assets/cart/discount.svg'
import './checkout.css'

const CRUMBS = [{ label: 'Home', href: '#' }, { label: 'Checkout' }]

// Fields of the order request that belong to the "Your information" block.
const CONTACT_PATHS = ['phone', 'guest.name', 'guest.phone', 'guest.email']

const ContactBlock = ({ contact, onChange, errors }) => {
  const { user, signedIn, openAuth } = useAuth()
  const { features } = useConfig()
  const update = (key) => (event) => onChange({ ...contact, [key]: event.target.value })

  if (!signedIn && !features.guest_checkout) {
    return (
      <section className="checkout-block">
        <h2 className="checkout-block-title">Your information</h2>
        <div className="checkout-card checkout-signin">
          <UserRound strokeWidth={1.5} aria-hidden="true" />
          <p>This bakery asks you to sign in before ordering.</p>
          <div className="checkout-signin-actions">
            <button type="button" className="modal-btn modal-btn-primary" onClick={() => openAuth('login')}>
              Log in
            </button>
            <button type="button" className="modal-btn modal-btn-soft" onClick={() => openAuth('signup')}>
              Sign up
            </button>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="checkout-block">
      <div className="checkout-block-header">
        <h2 className="checkout-block-title">Your information</h2>
        {!signedIn && (
          <button type="button" className="checkout-link" onClick={() => openAuth('login')}>
            Log in for faster checkout
          </button>
        )}
      </div>

      {signedIn ? (
        <div className="modal-fields">
          <div className="checkout-card checkout-account">
            <span className="checkout-account-name">{user?.name}</span>
            <span className="checkout-account-email">{user?.email}</span>
          </div>
          <TextField
            label={user?.phone ? 'Phone (the bakery calls this number)' : 'Phone'}
            type="tel"
            autoComplete="tel"
            placeholder="0300 1234567"
            value={contact.phone}
            onChange={update('phone')}
            error={errors.phone}
          />
        </div>
      ) : (
        <div className="modal-fields">
          <TextField
            label="Name"
            autoComplete="name"
            placeholder="John Doe"
            value={contact.name}
            onChange={update('name')}
            error={errors['guest.name']}
          />
          <div className="field-pair">
            <TextField
              label="Phone"
              type="tel"
              autoComplete="tel"
              placeholder="0300 1234567"
              value={contact.phone}
              onChange={update('phone')}
              error={errors['guest.phone'] ?? errors.phone}
            />
            <TextField
              label="Email (for your receipt)"
              type="email"
              autoComplete="email"
              placeholder="john@gmail.com"
              value={contact.email}
              onChange={update('email')}
              error={errors['guest.email']}
            />
          </div>
        </div>
      )}
    </section>
  )
}

const TipPicker = () => {
  const { tip, setTip } = useCart()
  const { config } = useConfig()

  return (
    <div className="checkout-card tip-card">
      <div className="tip-card-intro">
        <ModalImage name="rider-tip" className="tip-card-art" />
        <div>
          <p className="order-card-title">Would you like to tip the rider?</p>
          <p className="tip-card-text">Your tip goes to the rider and is added to this order.</p>
        </div>
      </div>
      <div className="tip-amounts" role="radiogroup" aria-label="Tip amount">
        {tipAmounts(config.currency_code).map((major) => {
          const amount = toMinor(major)
          return (
            <button
              key={major}
              type="button"
              role="radio"
              aria-checked={tip === amount}
              className="tip-amount"
              onClick={() => setTip(tip === amount ? 0 : amount)}
            >
              {formatPrice(amount)}
            </button>
          )
        })}
      </div>
    </div>
  )
}

const DeliveryOptions = ({ notes, onNotesChange, leaveAtDoor, onLeaveAtDoorChange, addressError }) => {
  const doorLabelId = useId()
  const { type, label, value, branch, deliveryBranches, pickupBranches, openLocationPicker } = useFulfilment()
  const { quote, deliveryOptionId, setDeliveryOptionId } = useCart()
  const isPickup = type === 'pickup'
  const options = isPickup ? [] : branch?.deliveryOptions ?? []
  const canSwitch = isPickup ? deliveryBranches.length > 0 : pickupBranches.length > 0
  const minutes = quote?.deliveryMinutes ?? quote?.estimatedMinutes

  return (
    <section className="checkout-block">
      <div className="checkout-block-header">
        <h2 className="checkout-block-title">{isPickup ? 'Pickup options' : 'Delivery options'}</h2>
        {canSwitch && (
          <button type="button" className="checkout-link" onClick={() => openLocationPicker(isPickup ? 'delivery' : 'pickup')}>
            {isPickup ? 'Deliver instead' : 'Pickup instead'}
          </button>
        )}
      </div>

      <div className="checkout-stack">
        <div className={`checkout-card checkout-card--address ${addressError ? 'checkout-card--error' : ''}`}>
          <button type="button" className="checkout-address" onClick={() => openLocationPicker()}>
            <ModalImage name={isPickup ? 'pickup-shop' : 'delivery-scooter'} className="checkout-option-icon" />
            <span className="checkout-address-text">
              <span className="checkout-label">{label}</span>
              <span className="checkout-address-value">{value}</span>
              {!isPickup && branch && <span className="checkout-label">From {branch.name}</span>}
            </span>
            <ChevronRight className="checkout-chevron" size={20} strokeWidth={1.5} aria-hidden="true" />
          </button>
          {addressError && <p className="modal-error px-1">{addressError}</p>}

          <label className="checkout-instructions">
            <span className="checkout-label">Note for the bakery (Optional)</span>
            <input
              className="modal-field-input"
              maxLength={250}
              placeholder={isPickup ? 'Please give a paper bag' : 'Please knock softly'}
              value={notes}
              onChange={(event) => onNotesChange(event.target.value)}
            />
          </label>
        </div>

        {isPickup && (
          <div className="checkout-card checkout-row">
            <ModalImage name="pickup-timings" className="checkout-option-icon" />
            <span className="checkout-row-label">
              Ready in about {minutes ?? branch?.prepTimeMinutes ?? 30} minutes
            </span>
          </div>
        )}

        {!isPickup && (
          <>
            <div className="checkout-card checkout-row">
              <ModalImage name="leave-at-door" className="checkout-option-icon" />
              <span id={doorLabelId} className="checkout-row-label">
                Leave at the door
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={leaveAtDoor}
                aria-labelledby={doorLabelId}
                className="checkout-switch"
                onClick={() => onLeaveAtDoorChange(!leaveAtDoor)}
              >
                <span className="checkout-switch-thumb" />
              </button>
            </div>

            {options.length > 0 ? (
              <div className="checkout-stack" role="radiogroup" aria-label="Delivery speed">
                {options.map((option, index) => {
                  const selected = deliveryOptionId ? deliveryOptionId === option.id : index === 0
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className="checkout-card checkout-row checkout-speed"
                      onClick={() => setDeliveryOptionId(option.id)}
                    >
                      <span className="checkout-radio" aria-hidden="true" />
                      <span className="checkout-speed-info">
                        <span className="checkout-speed-name">
                          {option.name}
                          {option.extraFee > 0 && (
                            <Zap className="checkout-zap" size={16} strokeWidth={0} fill="currentColor" aria-hidden="true" />
                          )}
                        </span>
                        {option.etaMinutes && <span className="checkout-speed-eta">{option.etaMinutes} min</span>}
                      </span>
                      {option.extraFee > 0 && <span className="checkout-speed-extra">+{formatPrice(option.extraFee)}</span>}
                    </button>
                  )
                })}
              </div>
            ) : (
              <div className="checkout-card checkout-row">
                <span className="checkout-radio" aria-hidden="true" data-checked="true" />
                <span className="checkout-speed-info">
                  <span className="checkout-speed-name">Standard</span>
                  {minutes && <span className="checkout-speed-eta">About {minutes} min</span>}
                </span>
                {quote && <span className="checkout-speed-extra">{quote.deliveryFee ? formatPrice(quote.deliveryFee) : 'Free'}</span>}
              </div>
            )}

            <TipPicker />
          </>
        )}
      </div>
    </section>
  )
}

const EmptyCheckout = () => (
  <div className="checkout-page">
    <Breadcrumb items={CRUMBS} />
    <div className="checkout-container checkout-empty">
      <h1 className="checkout-title">Your cart is empty</h1>
      <p className="checkout-empty-text">Add a few treats before checking out.</p>
      <a href="#menu" className="hero-btn">
        Back to menu
      </a>
    </div>
  </div>
)

// Figma node 1:3352 — contact details, delivery options, payment and summary.
const Checkout = () => {
  const cart = useCart()
  const { items, quote, basket, lineErrors, useWallet, setUseWallet, clearCart } = cart
  const { type, value, address, openLocationPicker } = useFulfilment()
  const { user, signedIn, openAuth, refreshUser } = useAuth()
  const { config, features } = useConfig()
  const { saveGuestOrder, refreshPending } = useOrders()
  const blocked = useCheckoutBlock()

  const [contact, setContact] = useState({ name: '', phone: user?.phone ?? '', email: '' })
  const [notes, setNotes] = useState('')
  const [leaveAtDoor, setLeaveAtDoor] = useState(false)
  const [method, setMethod] = useState(null)
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [placing, setPlacing] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)
  const [cardOrder, setCardOrder] = useState(null)
  // One id per checkout attempt, kept until the server answers (safe retries).
  const requestIdRef = useRef(null)

  // The account's phone fills the field once the profile arrives.
  // (Adjusted while rendering, React's pattern for state that follows a prop.)
  const userPhone = user?.phone ?? null
  const [phoneSeen, setPhoneSeen] = useState(userPhone)
  if (userPhone !== phoneSeen) {
    setPhoneSeen(userPhone)
    if (userPhone && !contact.phone) setContact({ ...contact, phone: userPhone })
  }

  if (items.length === 0 && !cardOrder) return <EmptyCheckout />

  const isPickup = type === 'pickup'
  const methods = quote?.paymentMethods ?? []
  const paymentMethod = methods.includes(method) ? method : methods.find((item) => item !== 'wallet') ?? methods[0] ?? null
  const amountDue = quote?.amountDue ?? quote?.total ?? 0
  const paymentInfo = paymentMethod ? describePayment(paymentMethod, amountDue, { pickup: isPickup }) : null
  const walletAvailable = signedIn && features.wallet && quote?.walletBalance > 0
  const errors = error?.fields ?? {}
  const otherErrors = (error?.fieldErrors ?? []).filter(
    (entry) => !CONTACT_PATHS.includes(entry.path) && !/^(items\[|address|paymentMethod)/.test(entry.path),
  )
  const addressError = errors.addressId ?? errors.address ?? Object.entries(errors).find(([path]) => path.startsWith('address.'))?.[1]

  const validate = () => {
    if (!signedIn && !features.guest_checkout) {
      openAuth('login')
      return false
    }
    if (!isPickup && !address) {
      openLocationPicker('delivery')
      return false
    }
    if (signedIn && user && user.emailVerified === false) {
      openAuth('verify', { onDone: () => refreshUser().catch(() => {}) })
      return false
    }
    if (!signedIn && (!contact.name.trim() || !contact.phone.trim() || !contact.email.trim())) {
      setError({ message: 'Please add your name, phone and email.', fieldErrors: [], fields: {} })
      return false
    }
    if (!paymentMethod) return false
    return true
  }

  const handlePlaceOrder = () => {
    if (blocked || !validate()) return
    setError(null)
    if (!requestIdRef.current) requestIdRef.current = uuid()
    setPlacing(true)
  }

  const orderNotes = [leaveAtDoor && !isPickup ? 'Leave at the door.' : null, notes.trim() || null]
    .filter(Boolean)
    .join(' ')
    .slice(0, 300)

  const buildBody = () => {
    const body = { ...basket, paymentMethod, clientRequestId: requestIdRef.current }
    if (orderNotes) body.notes = orderNotes

    if (signedIn) {
      if (!isPickup) body.addressId = address.id
      if (contact.phone.trim()) body.phone = contact.phone.trim()
    } else {
      body.guest = { name: contact.name.trim(), phone: contact.phone.trim(), email: contact.email.trim() }
      if (!isPickup) {
        const { recipientName, phone, addressLine1, addressLine2, area, city, instructions, latitude, longitude } = address
        body.address = {
          recipientName: recipientName || contact.name.trim(),
          phone: phone || contact.phone.trim(),
          addressLine1,
          addressLine2: addressLine2 ?? null,
          area: area ?? null,
          city,
          instructions: instructions ?? null,
          ...(latitude != null ? { latitude, longitude } : {}),
        }
      }
    }
    return body
  }

  const goToTracking = (orderId) => window.location.assign(trackingPath(orderId))

  const confirmOrder = async () => {
    setSending(true)
    try {
      const { order } = await ordersApi.place(buildBody(), { guest: !signedIn })
      requestIdRef.current = null
      if (order.orderToken) saveGuestOrder(order, order.orderToken)
      clearCart()

      if (order.status === 'awaiting_payment' && order.payment) {
        // Not placed until paid: take the card on Stripe's own form.
        setPlacing(false)
        setSending(false)
        setCardOrder(order)
        refreshPending()
        return
      }
      goToTracking(order.id)
    } catch (caught) {
      setPlacing(false)
      setSending(false)
      // A dropped connection keeps the same id: trying again cannot order twice.
      if (!caught.isNetwork) requestIdRef.current = null
      if (caught.code === 'email_not_verified') {
        openAuth('verify', { onDone: () => refreshUser().catch(() => {}) })
        return
      }
      if (caught.code === 'guest_checkout_disabled' || caught.status === 401) {
        openAuth('login', { onDone: () => window.location.assign(checkoutPath) })
        return
      }
      setError(caught)
    }
  }

  const confirmCardPayment = async () => {
    const token = cardOrder.orderToken
    const checked = await ordersApi.confirmPayment(cardOrder.id, { orderToken: token })
    if (checked.status === 'placed' || checked.payment?.status === 'processing') {
      refreshPending()
      goToTracking(cardOrder.id)
      return
    }
    throw new Error('The payment did not go through. Please try again or use another card.')
  }

  if (cardOrder) {
    return (
      <div className="checkout-page">
        <Breadcrumb items={CRUMBS} />
        <div className="checkout-container checkout-empty">
          <h1 className="checkout-title">Order #{cardOrder.number} is waiting for payment</h1>
          <p className="checkout-empty-text">
            The bakery sees your order once the card payment goes through.
          </p>
          <button type="button" className="hero-btn" onClick={() => goToTracking(cardOrder.id)}>
            View order
          </button>
        </div>
        <StripePaymentModal
          payment={cardOrder.payment}
          title={`Pay for order #${cardOrder.number}`}
          onPaid={confirmCardPayment}
          onClose={() => goToTracking(cardOrder.id)}
        />
      </div>
    )
  }

  return (
    <div className="checkout-page">
      <Breadcrumb items={CRUMBS} />

      <div className="checkout-container">
        <h1 className="checkout-title">Checkout</h1>

        <div className="checkout-layout">
          <div className="checkout-main">
            {signedIn && user?.emailVerified === false && (
              <div className="checkout-card checkout-verify" role="status">
                <MailCheck strokeWidth={1.5} aria-hidden="true" />
                <p>Confirm your email to place orders. We sent a code to {user.email}.</p>
                <button
                  type="button"
                  className="cart-chip"
                  onClick={() => openAuth('verify', { onDone: () => refreshUser().catch(() => {}) })}
                >
                  Enter code
                </button>
              </div>
            )}

            <ContactBlock contact={contact} onChange={setContact} errors={errors} />

            <DeliveryOptions
              notes={notes}
              onNotesChange={setNotes}
              leaveAtDoor={leaveAtDoor}
              onLeaveAtDoorChange={setLeaveAtDoor}
              addressError={addressError}
            />

            <section className="checkout-block">
              <h2 className="checkout-block-title">Payment method</h2>
              <button
                type="button"
                className={`checkout-card checkout-payment ${errors.paymentMethod ? 'checkout-card--error' : ''}`}
                onClick={() => setPaymentOpen(true)}
                disabled={methods.length === 0}
              >
                <ModalImage name={paymentInfo?.icon ?? 'payment-cash'} className="checkout-option-icon" />
                <span className="payment-text">
                  <span className="payment-title">{paymentInfo?.title ?? 'Choose how to pay'}</span>
                  <span className="payment-detail">{paymentInfo?.detail ?? 'Waiting for your basket to be priced'}</span>
                </span>
                <ChevronRight className="checkout-chevron" size={20} strokeWidth={1.5} aria-hidden="true" />
              </button>
              {errors.paymentMethod && <p className="modal-error">{errors.paymentMethod}</p>}

              {walletAvailable && (
                <div className="checkout-card checkout-row">
                  <Wallet className="checkout-option-icon p-2 text-primary" strokeWidth={1.5} aria-hidden="true" />
                  <span className="checkout-row-label" id="use-wallet-label">
                    Use my wallet ({formatPrice(quote.walletBalance)})
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={useWallet}
                    aria-labelledby="use-wallet-label"
                    className="checkout-switch"
                    onClick={() => setUseWallet(!useWallet)}
                  >
                    <span className="checkout-switch-thumb" />
                  </button>
                </div>
              )}
            </section>
          </div>

          <div className="checkout-side">
            <section className="checkout-summary">
              <h2 className="checkout-block-title">Order summary</h2>
              <BasketErrors />
              {quote ? <OrderLines lines={quote.items} /> : <p className="modal-hint">Pricing your basket…</p>}
              {Object.entries(lineErrors).map(([index, messages]) => (
                <p key={index} className="cart-item-error">
                  <AlertCircle strokeWidth={1.5} aria-hidden="true" />
                  Item {Number(index) + 1}: {messages.join(' ')}
                </p>
              ))}
              <hr className="order-divider" />
              {quote && <PriceRows rows={priceRows(quote)} />}

              <PromoCode />

              {quote?.discount > 0 && (
                <p className="cart-savings">
                  <img src={discountIcon} alt="" />
                  You’ve saved {formatPrice(quote.discount)} with discounts
                </p>
              )}

              <p className="checkout-terms">
                By placing the order, I agree to all{' '}
                {config.terms_url ? (
                  <a href={config.terms_url} target="_blank" rel="noreferrer">
                    <strong>terms &amp; conditions</strong>
                  </a>
                ) : (
                  <strong>terms &amp; conditions</strong>
                )}
              </p>
            </section>

            <div className="checkout-total-block">
              <div className="checkout-total">
                <span>Total</span>
                <strong>{quote ? formatPrice(quote.total) : '—'}</strong>
              </div>
              <WalletRows totals={quote} />
              {quote?.pointsEarned > 0 && (
                <p className="modal-hint">You’ll earn {quote.pointsEarned} points when this order is completed.</p>
              )}
              {(error?.message && !error.fieldErrors?.length) || otherErrors.length > 0 ? (
                <div className="modal-error" role="alert">
                  {otherErrors.length > 0
                    ? otherErrors.map((entry) => <p key={entry.path}>{entry.message}</p>)
                    : error.isNetwork
                      ? `${error.message} Your order was not sent twice — tap Place order again.`
                      : error.message}
                </div>
              ) : null}
              <button
                type="button"
                className="modal-btn modal-btn-primary"
                onClick={handlePlaceOrder}
                disabled={Boolean(blocked) || sending}
              >
                {sending ? 'Placing order…' : 'Place order'}
              </button>
              {blocked && <p className="modal-hint text-center">{blocked}</p>}
            </div>

            <AppPromoCard />
          </div>
        </div>
      </div>

      {paymentOpen && (
        <PaymentPicker
          methods={methods}
          value={paymentMethod}
          amountDue={amountDue}
          cardMinimum={quote?.cardMinimumOrder ?? null}
          pickup={isPickup}
          onChange={setMethod}
          onClose={() => setPaymentOpen(false)}
        />
      )}

      {placing && quote && (
        <PlacingOrderModal
          addressTitle={isPickup ? 'Pickup from' : 'Delivery address'}
          address={value}
          paymentLabel={paymentInfo?.short}
          quote={quote}
          sending={sending}
          onConfirm={confirmOrder}
          onCancel={() => {
            if (!sending) setPlacing(false)
          }}
        />
      )}
    </div>
  )
}

export default Checkout
