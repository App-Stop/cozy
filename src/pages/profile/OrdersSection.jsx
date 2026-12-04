import { useEffect, useRef, useState } from 'react'
import { Star } from 'lucide-react'
import ProductImage from '../../components/ProductImage'
import {
  LoadMore,
  OrderStatusChip,
  PointsIcon,
  ProfileError,
  ProfileHero,
  ProfileLoading,
  ProfileOrderCard,
} from '../../components/profile/ProfileParts'
import { OrderLines, PriceRows, WalletRows } from '../../components/checkout/OrderParts'
import { priceRows } from '../../lib/orderTotals'
import { FormError } from '../../components/modals/ModalParts'
import { ordersApi } from '../../services/endpoints'
import { useRequest } from '../../hooks/useRequest'
import { splitList, usePaged } from '../../hooks/usePaged'
import { useReorder } from '../../hooks/useReorder'
import { PAYMENT_LABELS, formatDateTime, formatPrice } from '../../lib/format'
import { trackingPath } from '../../hooks/useHashRoute'

const RATINGS = [1, 2, 3, 4, 5]
const TABS = [
  { id: 'active', label: 'Active' },
  { id: 'past', label: 'Past' },
  { id: 'all', label: 'All' },
]
const ACTIVE = ['awaiting_payment', 'placed', 'accepted', 'preparing', 'ready', 'out_for_delivery']

// The review form, until the order has one (a review is final).
const RateOrder = ({ order, onRated }) => {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (order.review) {
    return (
      <div className="rating-card">
        <p className="order-card-title">Your rating</p>
        <div className="rating-stars" aria-label={`${order.review.rating} out of 5`}>
          {RATINGS.map((value) => (
            <span key={value} className={`rating-star ${value <= order.review.rating ? 'rating-star--filled' : ''}`}>
              <Star strokeWidth={1.5} />
            </span>
          ))}
        </div>
        {order.review.comment && <p className="order-card-text">“{order.review.comment}”</p>}
      </div>
    )
  }

  if (order.status !== 'completed') return null

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await ordersApi.review(order.id, { rating, comment: comment.trim() || undefined })
      onRated()
    } catch (caught) {
      setError(caught.message)
      setBusy(false)
    }
  }

  return (
    <div className="rating-card">
      <p className="order-card-title">How was your experience?</p>
      <div className="rating-stars">
        {RATINGS.map((value) => (
          <button
            key={value}
            type="button"
            aria-label={`${value} star${value > 1 ? 's' : ''}`}
            aria-pressed={rating === value}
            className={`rating-star ${value <= rating ? 'rating-star--filled' : ''}`}
            onClick={() => setRating(value)}
          >
            <Star strokeWidth={1.5} />
          </button>
        ))}
      </div>
      <label className="rating-comment">
        <span className="checkout-label">Add a comment (Optional)</span>
        <textarea
          rows={2}
          maxLength={1000}
          placeholder="Really loved the croissant!"
          value={comment}
          onChange={(event) => setComment(event.target.value)}
        />
      </label>
      <FormError error={error} />
      <button type="button" className="modal-btn modal-btn-soft" disabled={!rating || busy} onClick={submit}>
        {busy ? 'Sending…' : 'Send rating'}
      </button>
    </div>
  )
}

const OrderDetail = ({ orderId, onChanged }) => {
  const reorder = useReorder()
  const detail = useRequest(() => ordersApi.get(orderId), [orderId])
  const order = detail.data

  if (detail.loading && !order) return <div className="profile-detail"><ProfileLoading /></div>
  if (detail.error) return <div className="profile-detail"><ProfileError error={detail.error} onRetry={detail.reload} /></div>
  if (!order) return null

  const first = order.items?.[0]
  const active = ACTIVE.includes(order.status)
  const pickup = order.fulfilment === 'pickup'

  return (
    <div className="profile-detail">
      <div className="profile-detail-art">
        <ProductImage src={first?.photoUrl} alt={first?.productName ?? ''} />
      </div>

      <div className="profile-detail-body">
        <div className="profile-detail-head">
          <div>
            <p className="profile-detail-title">Order #{order.number}</p>
            <p className="profile-detail-date">
              {formatDateTime(order.placedAt)} · {pickup ? 'Pickup' : 'Delivery'} · {PAYMENT_LABELS[order.paymentMethod]}
            </p>
          </div>
          {order.pointsEarned > 0 && (
            <p className="profile-detail-points" title={order.pointsCredited ? 'Points added' : 'Added when the order is completed'}>
              <PointsIcon />+{order.pointsEarned}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <OrderStatusChip order={order} />
          {order.branch?.name && <span className="profile-detail-date">from {order.branch.name}</span>}
        </div>

        {order.status === 'cancelled' && order.cancelReason && (
          <p className="cart-alert">Cancelled: {order.cancelReason}</p>
        )}

        <RateOrder
          order={order}
          onRated={() => {
            detail.reload()
            onChanged()
          }}
        />

        <div className="status-actions">
          {active && (
            <a className="modal-btn modal-btn-primary" href={trackingPath(order.id)}>
              {order.status === 'awaiting_payment' ? 'Pay now' : 'Track order'}
            </a>
          )}
          {order.status !== 'awaiting_payment' && (
            <button
              type="button"
              className={`modal-btn ${active ? 'modal-btn-soft' : 'modal-btn-primary'}`}
              onClick={() => reorder(order)}
            >
              Reorder
            </button>
          )}
          {!active && (
            <a className="modal-btn modal-btn-soft" href={trackingPath(order.id)}>
              View details
            </a>
          )}
        </div>

        <div className="profile-detail-summary">
          <h3 className="profile-section-title">Order summary</h3>
          <OrderLines lines={order.items ?? []} />
          <hr className="order-divider" />
          <PriceRows rows={priceRows(order)} />
          <hr className="order-divider" />
          <div className="order-row">
            <span>Total</span>
            <span>{formatPrice(order.total)}</span>
          </div>
          <WalletRows totals={order} />
        </div>
      </div>
    </div>
  )
}

/* ---------- Orders (Figma node 1:4628) ---------- */

const OrdersSection = () => {
  const [tab, setTab] = useState('all')
  const orders = usePaged((page) => ordersApi.list({ status: tab, page }).then(splitList), [tab])
  const reorder = useReorder()
  const [selectedId, setSelectedId] = useState(null)
  const detailRef = useRef(null)
  const selected = orders.items.find((order) => order.id === selectedId) ?? orders.items[0] ?? null

  // On a phone the detail sits under the list: bring it into view.
  useEffect(() => {
    if (!selectedId || !detailRef.current) return
    if (window.matchMedia('(max-width: 1023px)').matches) {
      detailRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [selectedId])

  return (
    <>
      <ProfileHero>
        <h1 className="profile-hero-page-title">Orders</h1>
      </ProfileHero>

      <div className="profile-body profile-container">
        <div className="profile-columns">
          <div className="profile-main">
            <div className="profile-tabs" role="tablist" aria-label="Orders">
              {TABS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  className="profile-tab"
                  onClick={() => {
                    setTab(item.id)
                    setSelectedId(null)
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {orders.loading && orders.items.length === 0 ? (
              <ProfileLoading />
            ) : orders.error && orders.items.length === 0 ? (
              <ProfileError error={orders.error} onRetry={orders.reload} />
            ) : orders.items.length === 0 ? (
              <p className="profile-empty">
                {tab === 'active' ? 'No orders on the way.' : 'No orders yet.'}{' '}
                <a href="#menu" className="auth-link">
                  Browse the menu
                </a>
              </p>
            ) : (
              <div className="profile-orders">
                {orders.items.map((order) => (
                  <ProfileOrderCard
                    key={order.id}
                    order={order}
                    selected={order.id === selected?.id}
                    onSelect={() => setSelectedId(order.id)}
                    onReorder={() => reorder(order)}
                  />
                ))}
                <LoadMore pagination={orders.pagination} loading={orders.loadingMore} onMore={orders.loadMore} />
              </div>
            )}
          </div>

          <div ref={detailRef} className="profile-detail-wrap">
            {selected && <OrderDetail key={selected.id} orderId={selected.id} onChanged={orders.reload} />}
          </div>
        </div>
      </div>
    </>
  )
}

export default OrdersSection
