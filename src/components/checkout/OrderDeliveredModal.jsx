import { useId, useState } from 'react'
import { Croissant, Star } from 'lucide-react'
import Modal from '../modals/Modal'
import { FormError } from '../modals/ModalParts'
import { OrderItemsCard, StatusGlow, StatusHero } from './OrderParts'
import qrCode from '../../assets/app-promo/qr-code.png'

const RATINGS = [1, 2, 3, 4, 5]

const PointsIcon = ({ inverse = false }) => (
  <span className={`points-icon ${inverse ? 'points-icon--inverse' : ''}`} aria-hidden="true">
    <Croissant strokeWidth={2} />
  </span>
)

// Figma node 1:8545 — shown once the order is completed. The rating is sent
// to POST /orders/:id/review (one per order); closing without one just hides it.
const OrderDeliveredModal = ({ order, title, note, onRate, onClose }) => {
  const ratingId = useId()
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const submit = async () => {
    setSending(true)
    setError('')
    try {
      await onRate({ rating, comment: comment.trim() || undefined })
      onClose()
    } catch (caught) {
      // 409: already rated — nothing more to do.
      if (caught.status === 409) onClose()
      else {
        setError(caught.message)
        setSending(false)
      }
    }
  }

  return (
    <Modal bare title={title} cardClassName="order-sheet" onClose={onClose}>
      <div className="order-sheet-header">
        <StatusGlow />
        <StatusHero art="checkmark" title={title} text="Enjoy your freshly baked treats" artClassName="status-art--pop" />
      </div>

      <div className="order-sheet-body">
        {order.pointsEarned > 0 && (
          <p className="points-banner">
            <span className="points-amount">
              <PointsIcon />+{order.pointsEarned}
            </span>
            <span className="points-label">{order.pointsCredited ? 'Points added' : 'Points on the way'}</span>
          </p>
        )}

        <div className="app-points">
          <div className="app-points-copy">
            <p className="app-points-title">Get more rewards on our app</p>
            <p className="app-points-text">Scan and download now!</p>
          </div>
          <img src={qrCode} alt="QR code to download the app" className="app-points-qr" />
        </div>

        <div className="rating-card">
          <p id={ratingId} className="order-card-title">
            How was your experience?
          </p>
          <div className="rating-stars" role="radiogroup" aria-labelledby={ratingId}>
            {RATINGS.map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={rating === value}
                aria-label={`${value} star${value > 1 ? 's' : ''}`}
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
              maxLength={500}
              placeholder="Really loved the croissant!"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
          </label>
          <FormError error={error} />
          <button type="button" className="modal-btn modal-btn-primary" disabled={!rating || sending} onClick={submit}>
            {sending ? 'Sending…' : 'Send rating'}
          </button>
        </div>

        <OrderItemsCard order={order} note={note} />

        <button type="button" className="modal-btn modal-btn-soft" onClick={onClose}>
          Maybe later
        </button>
      </div>
    </Modal>
  )
}

export default OrderDeliveredModal
