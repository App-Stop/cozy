import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, CirclePlus, CreditCard } from 'lucide-react'
import ModalImage from '../../components/modals/ModalImage'
import SuccessToast from '../../components/modals/SuccessToast'
import StripePaymentModal from '../../components/checkout/StripePaymentModal'
import {
  LoadMore,
  PointsIcon,
  ProfileActivityList,
  ProfileCaret,
  ProfileError,
  ProfileFigure,
  ProfileHero,
  ProfileLoading,
  ProfileTile,
} from '../../components/profile/ProfileParts'
import { TopUpModal } from '../../components/profile/ProfileModals'
import { useConfig } from '../../context/config'
import { paymentMethodsApi, pointsApi, walletApi } from '../../services/endpoints'
import { uuid } from '../../services/api'
import { useRequest } from '../../hooks/useRequest'
import { splitHistory, usePaged } from '../../hooks/usePaged'
import { formatDateTime, formatPrice } from '../../lib/format'
import { profilePath } from '../../hooks/useHashRoute'

const SOURCE_LABELS = {
  top_up: 'Top up',
  order: 'Order',
  refund: 'Refund',
  owner: 'From the bakery',
  points: 'Points withdrawn',
  scratch_card: 'Scratch card prize',
}

const cardBrand = (brand = '') => brand.charAt(0).toUpperCase() + brand.slice(1)

/* ---------- Loyalty Wallet (Figma node 1:4103) ---------- */

const WalletSection = () => {
  const { config, features } = useConfig()
  const history = usePaged((page) => walletApi.get({ page }).then(splitHistory), [])
  const points = useRequest(() => pointsApi.get({ limit: 1 }), [], { enabled: Boolean(features.points) })
  const cards = useRequest(() => paymentMethodsApi.list(), [], { enabled: Boolean(features.saved_cards) })
  const wallet = history.head
  const defaultCard = cards.data?.find((card) => card.isDefault) ?? cards.data?.[0]

  // 'amount' | { topUp } (paying) | { toast } | null
  const [flow, setFlow] = useState(null)
  const close = () => setFlow(null)

  // A new clientRequestId for each attempt: the server never makes two top-ups for one.
  const startTopUp = async (amount) => {
    const topUp = await walletApi.topUp({ amount, clientRequestId: uuid() })
    setFlow({ topUp })
  }

  const confirmTopUp = async () => {
    const result = await walletApi.confirmTopUp(flow.topUp.id)
    if (result.status === 'failed') throw new Error('The payment was cancelled, so nothing was added.')
    history.reload()
    setFlow({
      toast:
        result.status === 'completed'
          ? `${formatPrice(result.amount)} added`
          : 'Payment received. Your balance updates in a few minutes.',
    })
  }

  if (history.loading && !wallet) return <ProfileLoading />
  if (history.error && !wallet) return <ProfileError error={history.error} onRetry={history.reload} />

  if (wallet && wallet.enabled === false) {
    return (
      <>
        <ProfileHero tone="primary" title="Loyalty Wallet" />
        <div className="profile-body profile-container">
          <p className="profile-empty">The wallet isn’t available at this bakery right now.</p>
        </div>
      </>
    )
  }

  return (
    <>
      <ProfileHero tone="primary" title="Loyalty Wallet">
        <ProfileFigure amount={formatPrice(wallet?.balance ?? 0)} caption="Available Balance" />
      </ProfileHero>

      <div className="profile-body profile-container">
        <div className="profile-columns">
          <div className="profile-rail">
            <div className="profile-tiles">
              {features.points && (
                <a className="profile-tile" href={profilePath('points')}>
                  <span className="profile-tile-row">
                    <span>
                      <span className="profile-tile-value">
                        <PointsIcon size={24} />
                        {points.data?.balance ?? '—'}
                      </span>
                      <span className="profile-tile-label block mt-[10px]">{config.app_name ?? 'Reward'} Points</span>
                    </span>
                    <ProfileCaret />
                  </span>
                </a>
              )}
              {wallet?.walletTopUpEnabled && (
                <ProfileTile icon={CirclePlus} label="Top up wallet" onClick={() => setFlow('amount')} />
              )}
            </div>

            {features.saved_cards && (
              <section className="profile-section">
                <h2 className="profile-section-title">Payment method</h2>
                <a className="profile-card" href={profilePath('payment-methods')}>
                  <span className="profile-card-left">
                    {defaultCard ? (
                      <ModalImage name={`card-${defaultCard.brand}`} className="profile-card-art" />
                    ) : (
                      <CreditCard className="profile-card-icon" strokeWidth={1.5} />
                    )}
                    <span>
                      <span className="profile-card-title">
                        {defaultCard ? cardBrand(defaultCard.brand) : 'No saved card'}
                      </span>
                      <span className="profile-card-text block">
                        {defaultCard ? `**** ${defaultCard.last4}` : 'Cards you pay with can be saved'}
                      </span>
                    </span>
                  </span>
                  <ProfileCaret />
                </a>
              </section>
            )}
          </div>

          <div className="profile-main">
            <h2 className="profile-section-title">Recent transactions</h2>
            <ProfileActivityList
              items={history.items.map((item) => ({
                ...item,
                label: item.description || SOURCE_LABELS[item.source] || 'Wallet',
                date: formatDateTime(item.createdAt),
                icon:
                  item.type === 'credit' ? (
                    <ArrowDownLeft strokeWidth={1.5} className="text-[#16a34a]" />
                  ) : (
                    <ArrowUpRight strokeWidth={1.5} />
                  ),
              }))}
              empty="No transactions yet."
              renderValue={(item) => (
                <span className={`profile-list-amount ${item.type === 'credit' ? 'profile-list-amount--credit' : ''}`}>
                  {item.type === 'credit' ? '+' : '-'}
                  {formatPrice(Math.abs(item.amount))}
                </span>
              )}
            />
            <LoadMore pagination={history.pagination} loading={history.loadingMore} onMore={history.loadMore} />
          </div>
        </div>
      </div>

      {flow === 'amount' && (
        <TopUpModal
          min={wallet.walletTopUpMin}
          max={wallet.walletTopUpMax}
          onContinue={startTopUp}
          onClose={close}
        />
      )}

      {flow?.topUp && (
        <StripePaymentModal
          title="Top up wallet"
          payment={flow.topUp.payment}
          onPaid={confirmTopUp}
          onClose={close}
        />
      )}

      {flow?.toast && <SuccessToast title={flow.toast} onDone={close} />}
    </>
  )
}

export default WalletSection
