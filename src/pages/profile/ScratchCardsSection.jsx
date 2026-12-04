import { useState } from 'react'
import { Sparkles, Ticket } from 'lucide-react'
import { PointsIcon, ProfileError, ProfileHero, ProfileLoading } from '../../components/profile/ProfileParts'
import { pointsApi } from '../../services/endpoints'
import { useRequest } from '../../hooks/useRequest'
import { formatDate, formatPrice } from '../../lib/format'
import { profilePath } from '../../hooks/useHashRoute'

const prizeText = (prize) => {
  if (!prize || prize.type === 'none') return 'Better luck next time'
  if (prize.type === 'points') return `${prize.amount} points`
  return `${formatPrice(prize.amount)} in your wallet`
}

const ScratchCard = ({ card, onReveal }) => {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const revealed = card.status === 'revealed'

  const reveal = async () => {
    setBusy(true)
    setError('')
    try {
      await onReveal(card)
    } catch (caught) {
      setError(caught.message)
      setBusy(false)
    }
  }

  return (
    <div className={`scratch-card ${revealed ? 'scratch-card--revealed' : ''} ${card.just ? 'scratch-card--just' : ''}`}>
      {revealed ? (
        <>
          <span className="scratch-card-icon">
            {card.prize?.type === 'points' ? <PointsIcon size={32} /> : <Sparkles strokeWidth={1.5} />}
          </span>
          <p className="scratch-card-title">{card.prize?.type === 'none' ? 'No prize' : 'You won'}</p>
          <p className="scratch-card-text">{prizeText(card.prize)}</p>
        </>
      ) : (
        <>
          <span className="scratch-card-icon">
            <Ticket strokeWidth={1.5} />
          </span>
          <p className="scratch-card-title">Scratch card</p>
          <p className="scratch-card-text">Use by {formatDate(card.expiresAt)}</p>
          <button type="button" className="profile-primary-btn" disabled={busy} onClick={reveal}>
            {busy ? 'Scratching…' : 'Scratch'}
          </button>
          {error && <p className="modal-error">{error}</p>}
        </>
      )}
    </div>
  )
}

const ScratchCardsSection = () => {
  const cards = useRequest(() => pointsApi.scratchCards(), [])

  // The prize is paid at once; scratching again returns the same prize.
  const reveal = async (card) => {
    const result = await pointsApi.reveal(card.id)
    cards.setData((list) => list.map((item) => (item.id === card.id ? { ...result, just: true } : item)))
  }

  return (
    <>
      <ProfileHero backHref={profilePath('points')}>
        <h1 className="profile-hero-page-title">Scratch cards</h1>
      </ProfileHero>

      <div className="profile-body profile-container">
        {cards.loading && !cards.data ? (
          <ProfileLoading />
        ) : cards.error ? (
          <ProfileError error={cards.error} onRetry={cards.reload} />
        ) : cards.data.length === 0 ? (
          <p className="profile-empty">No scratch cards right now. Some completed orders come with one.</p>
        ) : (
          <div className="scratch-grid">
            {cards.data.map((card) => (
              <ScratchCard key={card.id} card={card} onReveal={reveal} />
            ))}
          </div>
        )}
      </div>
    </>
  )
}

export default ScratchCardsSection
