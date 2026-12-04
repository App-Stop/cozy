import { useState } from 'react'
import { CreditCard, Info } from 'lucide-react'
import ModalImage from '../../components/modals/ModalImage'
import { ProfileError, ProfileHero, ProfileLoading } from '../../components/profile/ProfileParts'
import { ConfirmModal } from '../../components/profile/ProfileModals'
import { paymentMethodsApi } from '../../services/endpoints'
import { useRequest } from '../../hooks/useRequest'

const KNOWN_BRANDS = ['visa', 'mastercard', 'amex']
const brandName = (brand = '') =>
  brand === 'amex' ? 'American Express' : brand.charAt(0).toUpperCase() + brand.slice(1)

// The cards Stripe saved for this customer when they paid. Cards are added by
// paying with one (Stripe asks to save it); the website cannot add one on its own.
const PaymentMethodsSection = () => {
  const cards = useRequest(() => paymentMethodsApi.list(), [])
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')
  const [removing, setRemoving] = useState(null)

  const makeDefault = async (card) => {
    setBusyId(card.id)
    setError('')
    try {
      await paymentMethodsApi.makeDefault(card.id)
      cards.setData((list) => list.map((item) => ({ ...item, isDefault: item.id === card.id })))
    } catch (caught) {
      setError(caught.message)
    } finally {
      setBusyId(null)
    }
  }

  const remove = async () => {
    await paymentMethodsApi.remove(removing.id)
    setRemoving(null)
    cards.reload()
  }

  return (
    <>
      <ProfileHero>
        <h1 className="profile-hero-page-title">Payment methods</h1>
      </ProfileHero>

      <div className="profile-body profile-container profile-narrow">
        {error && <p className="modal-error">{error}</p>}
        {cards.loading && !cards.data ? (
          <ProfileLoading />
        ) : cards.error ? (
          <ProfileError error={cards.error} onRetry={cards.reload} />
        ) : (
          <>
            {cards.data.length === 0 ? (
              <p className="profile-empty">No saved cards yet.</p>
            ) : (
              <div className="saved-cards">
                {cards.data.map((card) => (
                  <div key={card.id} className={`saved-card ${card.isDefault ? 'saved-card--default' : ''}`}>
                    <span className="saved-card-brand">
                      {KNOWN_BRANDS.includes(card.brand) ? (
                        <ModalImage name={`card-${card.brand}`} className="profile-card-art" />
                      ) : (
                        <CreditCard className="profile-card-icon" strokeWidth={1.5} />
                      )}
                      <span>
                        <span className="profile-card-title flex items-center gap-2">
                          {brandName(card.brand)} •••• {card.last4}
                          {card.isDefault && <span className="status-chip status-chip--primary">Default</span>}
                        </span>
                        <span className="profile-card-text block">
                          Expires {String(card.expMonth).padStart(2, '0')}/{String(card.expYear).slice(-2)}
                        </span>
                      </span>
                    </span>
                    <span className="saved-card-actions">
                      {!card.isDefault && (
                        <button
                          type="button"
                          className="profile-pill-btn"
                          disabled={busyId === card.id}
                          onClick={() => makeDefault(card)}
                        >
                          Make default
                        </button>
                      )}
                      <button type="button" className="footer-link-btn saved-card-remove" onClick={() => setRemoving(card)}>
                        Remove
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            )}
            <p className="profile-note">
              <Info strokeWidth={1.5} aria-hidden="true" />
              Pay by card at checkout to save a new card. Your card details are kept by Stripe, never by the bakery.
            </p>
          </>
        )}
      </div>

      {removing && (
        <ConfirmModal
          title="Remove this card?"
          text={`${brandName(removing.brand)} ending ${removing.last4} will no longer be offered when you pay.`}
          confirmLabel="Remove card"
          danger
          onConfirm={remove}
          onClose={() => setRemoving(null)}
        />
      )}
    </>
  )
}

export default PaymentMethodsSection
