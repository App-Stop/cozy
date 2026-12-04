import { useState } from 'react'
import Modal from './Modal'
import { FormError, TextField } from './ModalParts'

// `onTrack(input)` resolves once the order was found, or throws a message.
const TrackOrderModal = ({ onTrack, onClose }) => {
  const [orderNumber, setOrderNumber] = useState('')
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState('')
  const trimmed = orderNumber.trim()

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSearching(true)
    setError('')
    try {
      await onTrack(trimmed)
    } catch (caught) {
      setError(caught.message)
      setSearching(false)
    }
  }

  return (
    <Modal title="Track your order" illustration="track-order" onClose={onClose}>
      <form className="modal-body" onSubmit={handleSubmit}>
        <TextField
          label="Order number"
          placeholder="#1042"
          inputMode="numeric"
          value={orderNumber}
          onChange={(event) => setOrderNumber(event.target.value)}
          autoFocus
        />

        <FormError error={error} />
        <p className="modal-hint">The order number is in your confirmation email.</p>

        <button type="submit" className="modal-btn modal-btn-primary" disabled={!trimmed || searching}>
          {searching ? 'Looking…' : 'Track'}
        </button>
      </form>
    </Modal>
  )
}

export default TrackOrderModal
