import { useState } from 'react'
import Modal from './Modal'
import { FormError, TextField } from './ModalParts'

// "#1042", "ORDER-1042" or "1042" → 1042.
const orderNumberOf = (input) => Number(input.replace(/\D/g, '')) || null

// `onTrack({ orderNumber, email?, phone? })` resolves once the order was found,
// or throws an error to show. A signed-in customer's own order needs only the
// number; anyone else also gives the email or phone used on the order.
const TrackOrderModal = ({ signedIn, onTrack, onClose }) => {
  const [orderNumber, setOrderNumber] = useState('')
  const [contact, setContact] = useState('')
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState(null)
  const number = orderNumberOf(orderNumber)
  const contactValue = contact.trim()
  const ready = Boolean(number) && (signedIn || contactValue.length > 0)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSearching(true)
    setError(null)
    const isEmail = contactValue.includes('@')
    try {
      await onTrack({
        orderNumber: number,
        ...(contactValue ? (isEmail ? { email: contactValue } : { phone: contactValue }) : {}),
      })
    } catch (caught) {
      setError(caught)
      setSearching(false)
    }
  }

  const fieldError = (path) => error?.field?.(path)
  const contactError = fieldError('email') || fieldError('phone')
  const message =
    error && !contactError && !fieldError('orderNumber')
      ? error.status === 404
        ? signedIn && !contactValue
          ? `We couldn’t find order #${number} on your account. If you ordered as a guest, add the email or phone you used.`
          : `We couldn’t find order #${number} with that ${contactValue.includes('@') ? 'email' : 'phone number'}.`
        : error.message
      : null

  return (
    <Modal title="Track your order" illustration="track-order" onClose={onClose}>
      <form className="modal-body" onSubmit={handleSubmit}>
        <div className="modal-fields">
          <TextField
            label="Order number"
            placeholder="#1042"
            inputMode="numeric"
            value={orderNumber}
            onChange={(event) => setOrderNumber(event.target.value)}
            error={fieldError('orderNumber')}
            autoFocus
          />
          <TextField
            label={signedIn ? 'Email or phone (only if you ordered as a guest)' : 'Email or phone used on the order'}
            placeholder="you@example.com or 0311 1234567"
            autoComplete="email"
            value={contact}
            onChange={(event) => setContact(event.target.value)}
            error={contactError}
          />
        </div>

        <FormError error={message} />
        <p className="modal-hint">The order number is in your confirmation email.</p>

        <button type="submit" className="modal-btn modal-btn-primary" disabled={!ready || searching}>
          {searching ? 'Looking…' : 'Track'}
        </button>
      </form>
    </Modal>
  )
}

export default TrackOrderModal
