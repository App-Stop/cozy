import { useState } from 'react'
import { Flame, Gift, Ticket } from 'lucide-react'
import {
  LoadMore,
  PointsIcon,
  ProfileActivityList,
  ProfileCaret,
  ProfileEarnList,
  ProfileError,
  ProfileHero,
  ProfileLoading,
} from '../../components/profile/ProfileParts'
import { WithdrawModal, WithdrawSuccessModal } from '../../components/profile/ProfileModals'
import { useConfig } from '../../context/config'
import { pointsApi } from '../../services/endpoints'
import { splitHistory, usePaged } from '../../hooks/usePaged'
import { earnMethods } from '../../data/profile'
import { formatDateTime, formatPrice, plural } from '../../lib/format'
import { profilePath } from '../../hooks/useHashRoute'

const SOURCE_LABELS = {
  order: 'Order',
  streak: 'Weekly streak bonus',
  withdraw: 'Withdrawn to wallet',
  adjustment: 'Adjustment',
}

/* ---------- Reward points (Figma node 1:4353) ---------- */

const PointsSection = () => {
  const { config, features } = useConfig()
  const history = usePaged((page) => pointsApi.get({ page }).then(splitHistory), [])
  const points = history.head
  // 'withdraw' | { points, balance } | null
  const [modal, setModal] = useState(null)
  const title = `${config.app_name ?? 'Reward'} Points`

  const withdraw = async (amount) => {
    const result = await pointsApi.withdraw(amount)
    history.reload()
    setModal({ points: result.pointsWithdrawn, balance: result.newWalletBalance })
  }

  if (history.loading && !points) return <ProfileLoading />
  if (history.error && !points) return <ProfileError error={history.error} onRetry={history.reload} />

  if (points && points.enabled === false) {
    return (
      <>
        <ProfileHero title={title} />
        <div className="profile-body profile-container">
          <p className="profile-empty">Points aren’t available at this bakery right now.</p>
        </div>
      </>
    )
  }

  const canWithdraw = points.canWithdraw && points.balance > 0
  const streak = points.streak ?? { weeks: 0, bonusPoints: 0 }

  return (
    <>
      <ProfileHero title={title} backHref={profilePath(features.wallet ? 'wallet' : 'overview')}>
        <div className="profile-hero-row">
          <div>
            <p className="profile-hero-name flex items-center gap-[10px]">
              <PointsIcon size={32} />
              {points.balance}
            </p>
            <p className="profile-hero-email">
              {title}
              {points.pointValue ? ` · 1 point = ${formatPrice(points.pointValue)}` : ''}
            </p>
          </div>
          {points.canWithdraw && (
            <button
              type="button"
              className="profile-primary-btn"
              disabled={!canWithdraw}
              onClick={() => setModal('withdraw')}
            >
              Withdraw to wallet
            </button>
          )}
        </div>
      </ProfileHero>

      <div className="profile-body profile-container">
        <div className="profile-columns">
          <div className="profile-rail">
            <div className="profile-streak">
              <Flame className="profile-streak-icon" strokeWidth={1.5} aria-hidden="true" />
              <div>
                <p className="profile-card-title">
                  {streak.weeks > 0 ? `${plural(streak.weeks, 'week')} in a row` : 'No streak yet'}
                </p>
                <p className="profile-card-text">
                  {streak.bonusPoints
                    ? `Order again next week for +${streak.bonusPoints} bonus points.`
                    : 'Order every week to build a streak.'}
                </p>
              </div>
            </div>

            {features.scratch_cards && (
              <a className="profile-card" href={profilePath('scratch-cards')}>
                <span className="profile-card-left">
                  <Ticket className="profile-card-icon" strokeWidth={1.5} />
                  <span>
                    <span className="profile-card-title">Scratch cards</span>
                    <span className="profile-card-text block">See and scratch the cards you’ve won</span>
                  </span>
                </span>
                <ProfileCaret />
              </a>
            )}

            {points.rewards?.length > 0 && (
              <section className="profile-section">
                <h2 className="profile-section-title">Rewards</h2>
                <div className="profile-list">
                  {points.rewards.map((reward) => (
                    <div className="profile-list-item" key={reward.id}>
                      <div className="profile-list-left">
                        <Gift strokeWidth={1.5} />
                        <div className="min-w-0">
                          <p className="profile-list-label">{reward.title}</p>
                          {reward.description && <p className="profile-list-date">{reward.description}</p>}
                        </div>
                      </div>
                      <span className="profile-list-points">
                        <PointsIcon />
                        {reward.pointsCost}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="modal-hint">Ask at the counter to use a reward.</p>
              </section>
            )}

            <section className="profile-section">
              <h2 className="profile-section-title">How to earn?</h2>
              <ProfileEarnList
                methods={earnMethods({ bonusPoints: streak.bonusPoints, scratchCards: features.scratch_cards })}
              />
            </section>
          </div>

          <div className="profile-main">
            <h2 className="profile-section-title">Recent rewards</h2>
            <ProfileActivityList
              items={history.items.map((item) => ({
                ...item,
                label: item.description || SOURCE_LABELS[item.source] || 'Points',
                date: formatDateTime(item.createdAt),
              }))}
              empty="No points yet. Completed orders earn points."
              renderValue={(item) => (
                <span className={`profile-list-points ${item.points < 0 ? 'profile-list-points--spent' : ''}`}>
                  <PointsIcon />
                  {item.points > 0 ? `+${item.points}` : item.points}
                </span>
              )}
            />
            <LoadMore pagination={history.pagination} loading={history.loadingMore} onMore={history.loadMore} />
          </div>
        </div>
      </div>

      {modal === 'withdraw' && (
        <WithdrawModal
          balance={points.balance}
          pointValue={points.pointValue}
          onWithdraw={withdraw}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.points != null && (
        <WithdrawSuccessModal points={modal.points} balance={modal.balance} onClose={() => setModal(null)} />
      )}
    </>
  )
}

export default PointsSection
