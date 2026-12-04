import { useState } from 'react'
import { loadStripe } from '@stripe/stripe-js'
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { Lock } from 'lucide-react'
import Modal from '../modals/Modal'
import { FormError } from '../modals/ModalParts'
import { formatPrice, formatTime } from '../../lib/format'

// One Stripe instance per publishable key: each bakery has its own account.
const stripes = new Map()
const getStripe = (publishableKey) => {
  if (!stripes.has(publishableKey)) stripes.set(publishableKey, loadStripe(publishableKey))
  return stripes.get(publishableKey)
}

const PayForm = ({ amount, onPaid, onClose }) => {
  const stripe = useStripe()
  const elements = useElements()
  const [paying, setPaying] = useState(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!stripe || !elements) return
    setPaying(true)
    setError('')

    // Cards needing a bank check (3-D Secure) open it here; a bank that must
    // redirect comes back to this page, which checks the payment again.
    const { error: stripeError } = await stripe.confirmPayment({
      elements,
      redirect: 'if_required',
      confirmParams: { return_url: window.location.href },
    })

    if (stripeError) {
      setError(stripeError.message ?? 'The payment did not go through. Please try again.')
      setPaying(false)
      return
    }

    try {
      await onPaid()
    } catch (caught) {
      setError(caught.message)
      setPaying(false)
    }
  }

  return (
    <form className="modal-form" onSubmit={handleSubmit}>
      <div className="stripe-element">
        <PaymentElement onReady={() => setReady(true)} options={{ layout: 'tabs' }} />
        {!ready && <p className="modal-hint">Loading secure card form…</p>}
      </div>

      <FormError error={error} />

      <div className="modal-body">
        <button type="submit" className="modal-btn modal-btn-primary" disabled={!stripe || !ready || paying}>
          {paying ? 'Paying…' : `Pay ${formatPrice(amount)}`}
        </button>
        <button type="button" className="modal-btn modal-btn-soft" onClick={onClose} disabled={paying}>
          Not now
        </button>
      </div>
    </form>
  )
}

// `payment` is the block from a card order or a wallet top-up:
// `{ publishableKey, clientSecret, amount, currency, expiresAt }`.
// `onPaid` runs after Stripe reports success and must check it with the server.
const StripePaymentModal = ({ payment, title = 'Pay by card', onPaid, onClose }) => {
  const primary =
    getComputedStyle(document.documentElement).getPropertyValue('--color-primary').trim() || '#554CF1'

  return (
    <Modal title={title} onClose={onClose}>
      <p className="stripe-note">
        <Lock strokeWidth={1.5} aria-hidden="true" />
        Your card details go straight to Stripe, the bakery’s payment provider. We never see them.
        {payment.expiresAt && ` Please pay by ${formatTime(payment.expiresAt)}.`}
      </p>

      <Elements
        stripe={getStripe(payment.publishableKey)}
        options={{
          clientSecret: payment.clientSecret,
          appearance: {
            theme: 'stripe',
            variables: { colorPrimary: primary, borderRadius: '14px', fontFamily: 'Inter, sans-serif' },
          },
          fonts: [{ cssSrc: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap' }],
        }}
      >
        <PayForm amount={payment.amount} onPaid={onPaid} onClose={onClose} />
      </Elements>
    </Modal>
  )
}

export default StripePaymentModal
