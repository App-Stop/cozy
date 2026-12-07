import { useEffect, useState } from 'react'
import { ExternalLink, MessageSquare, Phone } from 'lucide-react'
import { MdDeliveryDining } from 'react-icons/md'
import Breadcrumb from '../components/Breadcrumb'
import ProductCard from '../components/ProductCard'
import ModalImage from '../components/modals/ModalImage'
import Modal from '../components/modals/Modal'
import { FormError } from '../components/modals/ModalParts'
import OrderDeliveredModal from '../components/checkout/OrderDeliveredModal'
import StripePaymentModal from '../components/checkout/StripePaymentModal'
import HelpCenter from '../components/help/HelpCenter'
import { AppPromoCard, InfoCard, OrderItemsCard, StatusGlow, StatusHero } from '../components/checkout/OrderParts'
import OrderTimeline from '../components/checkout/OrderTimeline'
import { useOrders } from '../context/order'
import { useAuth } from '../context/auth'
import { useMenu } from '../context/menu'
import { ordersApi } from '../services/endpoints'
import { storage } from '../services/api'
import { useRequest } from '../hooks/useRequest'
import { PAYMENT_LABELS, formatAddress, formatPrice, formatTime } from '../lib/format'
import homePinIcon from '../assets/modals/home-pin.svg'
import './checkout.css'

const POLL_MS = 20_000
const FINAL = ['completed', 'cancelled']

const minutesUntil = (iso) => (iso ? Math.max(0, Math.round((new Date(iso) - Date.now()) / 60000)) : null)

// Copy and artwork for each status. Pickup orders skip the rider stages.
const describeStatus = (order) => {
  const isPickup = order.fulfilment === 'pickup'
  const readyAt = order.estimatedReadyAt ? formatTime(order.estimatedReadyAt) : null

  switch (order.status) {
    case 'awaiting_payment':
      return {
        view: 'card',
        art: 'payment-card',
        title: 'Waiting for your payment',
        text: order.payment?.expiresAt
          ? `Pay by ${formatTime(order.payment.expiresAt)} — the bakery sees your order once it’s paid`
          : 'The bakery sees your order once it’s paid',
      }
    case 'placed':
      return {
        view: 'card',
        art: 'placing-order',
        artClassName: 'status-art--float',
        title: 'Order placed',
        text: 'Waiting for the bakery to accept it',
      }
    case 'accepted':
    case 'preparing':
      return {
        view: 'card',
        art: 'preparing-order',
        artClassName: 'status-art--float-twice',
        title: order.status === 'accepted' ? 'The bakery accepted your order' : 'Preparing your order',
        text: readyAt ? `Ready around ${readyAt}` : 'It will be ready soon',
      }
    case 'ready':
      return isPickup
        ? { view: 'map', variant: 'arrived', art: 'order-ready', title: 'Your order is ready!', text: `Pickup from ${order.branch?.name ?? 'the shop'}` }
        : { view: 'card', art: 'order-ready', title: 'Packed and ready', text: 'Waiting for the rider to pick it up' }
    case 'out_for_delivery': {
      const rider = order.rider?.name ?? 'Your rider'
      if (order.rider?.arrivedAt) {
        return { view: 'map', variant: 'arrived', art: 'rider-arrived', title: `${rider} is at your address`, text: 'Collect your order from the rider' }
      }
      const eta = order.etaMinutes
      return {
        view: 'map',
        variant: 'route',
        art: 'rider-on-the-way',
        title: `${rider} is on the way`,
        text: eta ? `Reaching in ${eta.min}–${eta.max} minutes` : 'On the way to you',
      }
    }
    case 'completed':
      return { view: 'card', art: 'checkmark', title: isPickup ? 'Collected' : 'Delivered', text: 'Enjoy your freshly baked treats' }
    case 'cancelled':
      return {
        view: 'card',
        art: 'cart-empty',
        title: 'Order cancelled',
        text:
          order.cancelReason ??
          (order.cancelledBy === 'customer'
            ? 'You cancelled this order'
            : order.cancelledBy === 'system'
              ? 'Payment was not completed in time'
              : 'The bakery cancelled this order'),
      }
    default:
      return { view: 'card', art: 'preparing-order', title: 'Order received', text: '' }
  }
}

// Figma nodes 1:5799 / 1:6396 — the map image is exported with the route drawn on.
const MapStatus = ({ variant, art, title, text, rider }) => (
  <div className={`map-status map-status--${variant}`}>
    <ModalImage name={variant === 'route' ? 'tracking-map-route' : 'tracking-map'} className="map-status-image" />
    <span className="map-status-shade" aria-hidden="true" />
    <img src={homePinIcon} alt="" className="map-status-home" />
    <span className="map-status-rider" aria-hidden="true">
      <MdDeliveryDining />
    </span>

    <div className="map-status-info">
      <div className="map-status-copy">
        <h1 className="map-status-title">{title}</h1>
        <p className="map-status-text">{text}</p>
        {rider?.latitude != null && (
          <a
            className="map-status-link"
            href={`https://www.google.com/maps?q=${rider.latitude},${rider.longitude}`}
            target="_blank"
            rel="noreferrer"
          >
            See where the rider is <ExternalLink strokeWidth={1.5} aria-hidden="true" />
          </a>
        )}
      </div>
      <ModalImage name={art} className="map-status-art" />
    </div>
  </div>
)

const StatusCard = ({ status, order, children }) =>
  status.view === 'map' ? (
    <MapStatus {...status} rider={order.rider} />
  ) : (
    <div className="status-card">
      <StatusGlow />
      <StatusHero art={status.art} title={status.title} text={status.text} titleAs="h1" artClassName={status.artClassName} />
      {children}
    </div>
  )

const refundNote = (order) => {
  if (order.status !== 'cancelled') return null
  if (order.paymentStatus === 'refunded') {
    return order.paymentMethod === 'wallet' || order.walletApplied > 0
      ? 'Your payment has been refunded. Wallet money is back in your wallet.'
      : 'Your card payment has been refunded to the same card.'
  }
  if (order.paymentStatus === 'refund_failed') return 'The bakery will arrange your refund. Call the branch if you have questions.'
  return null
}

const CancelModal = ({ order, onCancel, onClose }) => {
  const [cancelling, setCancelling] = useState(false)
  const [error, setError] = useState('')

  const confirm = async () => {
    setCancelling(true)
    setError('')
    try {
      await onCancel()
    } catch (caught) {
      setError(caught.message)
      setCancelling(false)
    }
  }

  return (
    <Modal title="Cancel this order?" onClose={onClose}>
      <p className="otp-description">
        Order #{order.number} will be cancelled.
        {order.paymentStatus === 'paid' && ' Your payment will be refunded.'}
      </p>
      <FormError error={error} />
      <div className="modal-body">
        <button type="button" className="modal-btn modal-btn-danger" onClick={confirm} disabled={cancelling}>
          {cancelling ? 'Cancelling…' : 'Yes, cancel order'}
        </button>
        <button type="button" className="modal-btn modal-btn-soft" onClick={onClose}>
          Keep my order
        </button>
      </div>
    </Modal>
  )
}

const MissingOrder = ({ error }) => {
  const { signedIn, openAuth } = useAuth()
  const needsSignIn = error?.status === 401

  return (
    <div className="tracking-page">
      <Breadcrumb items={[{ label: 'Home', href: '#' }, { label: 'Tracking' }]} />
      <div className="checkout-container checkout-empty">
        <h1 className="checkout-title">{needsSignIn ? 'Log in to see this order' : 'We couldn’t find that order'}</h1>
        <p className="checkout-empty-text">
          {error?.isNetwork ? error.message : 'Check the order number in your email and try again.'}
        </p>
        {needsSignIn && !signedIn ? (
          <button type="button" className="hero-btn" onClick={() => openAuth('login')}>
            Log in
          </button>
        ) : (
          <a href="#menu" className="hero-btn">
            Back to menu
          </a>
        )}
      </div>
    </div>
  )
}

// Figma nodes 1:5252 (preparing), 1:5794 (on the way) and 1:6391 (arrived).
const Tracking = ({ orderId }) => {
  const { tokenFor, lookupFor, refreshPending } = useOrders()
  const { signedIn, openAuth } = useAuth()
  const { categories } = useMenu()
  const orderToken = tokenFor(orderId)
  // Opened from "Track your order" with a number and an email or phone.
  const lookup = orderToken ? null : lookupFor(orderId)
  const request = useRequest(
    async () => {
      if (orderToken || !lookup) return ordersApi.get(orderId, { orderToken })
      // Signed in: it may be this account's own order, which the id call shows in full.
      if (signedIn) {
        try {
          return await ordersApi.get(orderId)
        } catch (caught) {
          if (caught.status !== 404 && caught.status !== 403) throw caught
        }
      }
      return { ...(await ordersApi.track(lookup)), viewOnly: true }
    },
    [orderId, orderToken, signedIn, lookup?.orderNumber, lookup?.email ?? '', lookup?.phone ?? ''],
  )
  const order = request.data

  const [helpScreen, setHelpScreen] = useState(null)
  const [paying, setPaying] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [reviewDismissed, setReviewDismissed] = useState(() => storage.get(`review-dismissed-${orderId}`, false))

  const status = order?.status
  const { reload } = request

  // Poll while the order is still moving; pause when the tab is hidden.
  useEffect(() => {
    if (!status || FINAL.includes(status)) return undefined
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') reload()
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [status, reload])

  if (!order) {
    if (request.loading) return <div className="tracking-page checkout-container" aria-busy="true" />
    return <MissingOrder error={request.error} />
  }

  const view = describeStatus(order)
  const isPickup = order.fulfilment === 'pickup'
  const paymentLabel = PAYMENT_LABELS[order.paymentMethod] ?? order.paymentMethod
  // Looked up by number: where the order is, but paying, cancelling and rating
  // need the account it was placed with or the browser it was placed in.
  const viewOnly = Boolean(order.viewOnly)
  const canCancel = !viewOnly && (order.status === 'placed' || order.status === 'awaiting_payment')
  const refund = refundNote(order)
  const recommended = categories.flatMap((category) => category.products).slice(0, 4)
  const showReview = !viewOnly && order.status === 'completed' && !order.review && !reviewDismissed && Boolean(order.id)
  const readyIn = minutesUntil(order.estimatedReadyAt)

  const update = (next) => {
    request.setData(next)
    refreshPending()
  }

  const confirmPayment = async () => {
    const checked = await ordersApi.confirmPayment(order.id, { orderToken })
    update(checked)
    if (checked.status === 'awaiting_payment' && checked.payment?.status !== 'processing') {
      throw new Error('The payment did not go through. Please try again or use another card.')
    }
    setPaying(false)
  }

  const dismissReview = () => {
    storage.set(`review-dismissed-${order.id}`, true)
    setReviewDismissed(true)
  }

  return (
    <div className="tracking-page">
      <Breadcrumb items={[{ label: 'Home', href: '#' }, { label: 'Tracking' }, { label: `Order #${order.number}` }]} />

      <div className="checkout-container">
        <div className="tracking-layout">
          <div className="tracking-main">
            <StatusCard status={view} order={order}>
              {order.status === 'awaiting_payment' && order.payment && (
                <div className="status-actions">
                  <button type="button" className="modal-btn modal-btn-primary" onClick={() => setPaying(true)}>
                    Pay {formatPrice(order.payment.amount)}
                  </button>
                  {order.payment.status === 'processing' && (
                    <p className="modal-hint text-center">Your bank is still working on the payment…</p>
                  )}
                </div>
              )}
            </StatusCard>

            <div className="tracking-details">
              <div className="tracking-meta">
                <span className="status-chip status-chip--primary">Order #{order.number}</span>
                {readyIn != null && !FINAL.includes(order.status) && order.status !== 'out_for_delivery' && readyIn > 0 && (
                  <span className="status-chip">Ready in about {readyIn} min</span>
                )}
                <span className="status-chip">{paymentLabel}</span>
                {order.paymentStatus === 'paid' && <span className="status-chip status-chip--success">Paid</span>}
              </div>

              {refund && <p className="auth-notice">{refund}</p>}

              {viewOnly && !FINAL.includes(order.status) && (
                <p className="auth-notice">
                  {order.status === 'awaiting_payment'
                    ? 'This order is waiting for its card payment. '
                    : ''}
                  To {order.status === 'awaiting_payment' ? 'pay for' : 'cancel or change'} this order, open it on the
                  device you ordered from
                  {signedIn ? '.' : ' or '}
                  {!signedIn && (
                    <button type="button" className="auth-link" onClick={() => openAuth('login')}>
                      log in
                    </button>
                  )}
                  {!signedIn && ' to the account you used.'}
                </p>
              )}

              {isPickup ? (
                <InfoCard
                  title="Pickup from"
                  action={
                    order.branch?.phone && (
                      <a className="cart-chip" href={`tel:${order.branch.phone}`}>
                        <Phone size={14} strokeWidth={1.5} aria-hidden="true" /> Call
                      </a>
                    )
                  }
                >
                  {order.branch?.name}
                </InfoCard>
              ) : (
                <InfoCard
                  title="Delivery address"
                  action={
                    order.branch?.phone && (
                      <a className="cart-chip" href={`tel:${order.branch.phone}`}>
                        <Phone size={14} strokeWidth={1.5} aria-hidden="true" /> Call {order.branch.name}
                      </a>
                    )
                  }
                >
                  {formatAddress(order.address)}
                  {order.address?.instructions && <span className="block text-muted">“{order.address.instructions}”</span>}
                </InfoCard>
              )}

              {order.notes && <InfoCard title="Your note">{order.notes}</InfoCard>}

              <OrderItemsCard order={order} note={paymentLabel} />

              <OrderTimeline events={order.events} />

              {canCancel && (
                <button type="button" className="modal-btn modal-btn-soft" onClick={() => setCancelOpen(true)}>
                  Cancel order
                </button>
              )}
              {['accepted', 'preparing', 'ready', 'out_for_delivery'].includes(order.status) && order.branch?.phone && (
                <p className="modal-hint text-center">
                  Need to change something? The bakery has started on it — please{' '}
                  <a href={`tel:${order.branch.phone}`} className="auth-link">
                    call {order.branch.name}
                  </a>
                  .
                </p>
              )}
            </div>
          </div>

          <div className="tracking-side">
            <div className="order-card support-card">
              <div className="support-card-copy">
                <p className="order-card-title">Need support?</p>
                <p className="order-card-text">Report or see general solutions to your problem.</p>
              </div>
              <button type="button" className="support-btn" onClick={() => setHelpScreen('home')}>
                Help Center
              </button>
            </div>

            {recommended.length > 0 && (
              <section className="tracking-products-section">
                <h2 className="tracking-products-title">You may also love</h2>
                <div className="tracking-products">
                  {recommended.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
              </section>
            )}

            <AppPromoCard />
          </div>
        </div>
      </div>

      {signedIn && (
        <button type="button" className="support-chat" aria-label="Chat with support" onClick={() => setHelpScreen('chat')}>
          <MessageSquare strokeWidth={1.5} />
        </button>
      )}

      {helpScreen && <HelpCenter initialScreen={helpScreen} onClose={() => setHelpScreen(null)} />}

      {paying && order.payment && (
        <StripePaymentModal
          payment={order.payment}
          title={`Pay for order #${order.number}`}
          onPaid={confirmPayment}
          onClose={() => setPaying(false)}
        />
      )}

      {cancelOpen && (
        <CancelModal
          order={order}
          onCancel={async () => {
            update(await ordersApi.cancel(order.id, { orderToken }))
            setCancelOpen(false)
          }}
          onClose={() => setCancelOpen(false)}
        />
      )}

      {showReview && (
        <OrderDeliveredModal
          order={order}
          title={view.title}
          note={paymentLabel}
          onRate={async (review) => update(await ordersApi.review(order.id, review, { orderToken }))}
          onClose={dismissReview}
        />
      )}
    </div>
  )
}

export default Tracking
