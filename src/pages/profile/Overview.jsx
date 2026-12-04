import { useEffect, useState } from 'react'
import {
  Bell,
  CircleQuestionMark,
  CreditCard,
  Heart,
  Inbox,
  KeyRound,
  LogOut,
  MailCheck,
  MapPin,
  MessageSquareText,
  Receipt,
  Ticket,
  Trash2,
} from 'lucide-react'
import ModalImage from '../../components/modals/ModalImage'
import HelpCenter from '../../components/help/HelpCenter'
import {
  PointsIcon,
  ProfileCaret,
  ProfileError,
  ProfileHero,
  ProfileLoading,
  ProfileOrderCard,
  ProfileRow,
  ProfileTile,
} from '../../components/profile/ProfileParts'
import {
  ChangePasswordModal,
  DeleteAccountModal,
  EditProfileModal,
  NotificationsModal,
} from '../../components/profile/ProfileModals'
import SuccessToast from '../../components/modals/SuccessToast'
import { useAuth } from '../../context/auth'
import { useConfig } from '../../context/config'
import { useFulfilment } from '../../context/location'
import { useNotifications } from '../../context/notifications'
import { ordersApi, pointsApi, walletApi } from '../../services/endpoints'
import { useRequest } from '../../hooks/useRequest'
import { useReorder } from '../../hooks/useReorder'
import { formatPrice } from '../../lib/format'
import { profilePath } from '../../hooks/useHashRoute'

/* ---------- Overview (Figma node 1:3810) ---------- */

const Overview = () => {
  const { user, openAuth, refreshUser, setUser, signOut } = useAuth()
  const { features } = useConfig()
  const { openAddressBook } = useFulfilment()
  const { unread, enabled: inboxEnabled } = useNotifications()
  const reorder = useReorder()

  const orders = useRequest(() => ordersApi.list({ limit: 5 }), [])
  const wallet = useRequest(() => walletApi.get({ limit: 1 }), [], { enabled: Boolean(features.wallet) })
  const points = useRequest(() => pointsApi.get({ limit: 1 }), [], { enabled: Boolean(features.points) })

  // 'edit' | 'notifications' | 'password' | 'delete' | 'help' | { toast } | null
  const [modal, setModal] = useState(null)
  const [rateError, setRateError] = useState('')
  const closeModal = () => setModal(null)

  useEffect(() => {
    refreshUser().catch(() => {})
  }, [refreshUser])

  const rate = async (order, rating) => {
    setRateError('')
    try {
      await ordersApi.review(order.id, { rating })
      orders.reload()
    } catch (caught) {
      setRateError(caught.message)
    }
  }

  const logOut = async () => {
    await signOut()
    window.location.assign('#')
  }

  if (!user) return <ProfileLoading />

  return (
    <>
      <ProfileHero back={false} glow>
        <div className="profile-hero-row">
          <div>
            <h1 className="profile-hero-name">{user.name}</h1>
            <p className="profile-hero-email">
              {user.email}
              {user.phone ? ` · ${user.phone}` : ''}
            </p>
          </div>
          <button type="button" className="profile-ghost-btn" onClick={() => setModal('edit')}>
            Edit profile
          </button>
        </div>
      </ProfileHero>

      <div className="profile-body profile-container">
        {user.emailVerified === false && (
          <div className="checkout-card checkout-verify mb-8" role="status">
            <MailCheck strokeWidth={1.5} aria-hidden="true" />
            <p>Confirm your email to place orders. We sent a 6-digit code to {user.email}.</p>
            <button
              type="button"
              className="cart-chip"
              onClick={() => openAuth('verify', { onDone: () => refreshUser().catch(() => {}) })}
            >
              Enter code
            </button>
          </div>
        )}

        <div className="profile-columns">
          <div className="profile-rail">
            <div className="profile-tiles">
              <ProfileTile href={profilePath('orders')} icon={Receipt} label="My Orders" />
              <ProfileTile href={profilePath('favourites')} icon={Heart} label="Favourites" />
            </div>

            {features.wallet && (
              <section className="profile-section">
                <h2 className="profile-section-title">Loyalty Wallet</h2>
                <a className="profile-card" href={profilePath('wallet')}>
                  <span className="profile-card-left">
                    <ModalImage name="wallet-coin" className="profile-card-art" />
                    <span>
                      <span className="profile-card-title">
                        {wallet.data ? formatPrice(wallet.data.balance) : '—'}
                      </span>
                      <span className="profile-card-text block">Available balance</span>
                    </span>
                  </span>
                  <ProfileCaret />
                </a>
              </section>
            )}

            {features.points && !features.wallet && (
              <section className="profile-section">
                <h2 className="profile-section-title">Reward Points</h2>
                <a className="profile-card" href={profilePath('points')}>
                  <span className="profile-card-left">
                    <PointsIcon size={32} />
                    <span>
                      <span className="profile-card-title">{points.data?.balance ?? '—'}</span>
                      <span className="profile-card-text block">Points</span>
                    </span>
                  </span>
                  <ProfileCaret />
                </a>
              </section>
            )}

            <hr className="profile-divider" />

            <section className="profile-section">
              <h2 className="profile-section-title">Manage</h2>
              <ProfileRow icon={MapPin} label="Addresses" onClick={openAddressBook} />
              {features.saved_cards && (
                <ProfileRow icon={CreditCard} label="Payment Method" href={profilePath('payment-methods')} />
              )}
              {inboxEnabled && (
                <ProfileRow icon={Inbox} label="Inbox" href={profilePath('inbox')} badge={unread || null} />
              )}
              <ProfileRow icon={Bell} label="Notifications" onClick={() => setModal('notifications')} />
              <ProfileRow icon={KeyRound} label="Change password" onClick={() => setModal('password')} />
            </section>

            <section className="profile-section">
              <h2 className="profile-section-title">More</h2>
              {features.points && features.scratch_cards && (
                <ProfileRow icon={Ticket} label="Scratch cards" href={profilePath('scratch-cards')} />
              )}
              <ProfileRow icon={MessageSquareText} label="My support requests" href={profilePath('requests')} />
              <ProfileRow icon={CircleQuestionMark} label="Help & Support" onClick={() => setModal('help')} />
              <ProfileRow icon={Trash2} label="Delete my account" danger onClick={() => setModal('delete')} />
              <ProfileRow icon={LogOut} label="Log out" danger onClick={logOut} />
            </section>
          </div>

          <div className="profile-main">
            <div className="profile-section-head">
              <h2 className="profile-section-title">Recent orders</h2>
              <a className="profile-pill-btn" href={profilePath('orders')}>
                View all
              </a>
            </div>
            {rateError && <p className="modal-error">{rateError}</p>}
            {orders.loading && !orders.data ? (
              <ProfileLoading />
            ) : orders.error ? (
              <ProfileError error={orders.error} onRetry={orders.reload} />
            ) : orders.data.data.length === 0 ? (
              <p className="profile-empty">
                No orders yet. <a href="#menu" className="auth-link">Browse the menu</a>
              </p>
            ) : (
              <div className="profile-orders">
                {orders.data.data.map((order) => (
                  <ProfileOrderCard
                    key={order.id}
                    order={order}
                    onRate={(rating) => rate(order, rating)}
                    onReorder={() => reorder(order)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {modal === 'help' && <HelpCenter onClose={closeModal} />}

      {modal === 'edit' && (
        <EditProfileModal
          account={user}
          onSaved={(updated) => {
            setUser(updated)
            closeModal()
          }}
          onClose={closeModal}
        />
      )}

      {modal === 'notifications' && <NotificationsModal onClose={closeModal} />}

      {modal === 'password' && (
        <ChangePasswordModal onDone={() => setModal({ toast: 'Password changed' })} onClose={closeModal} />
      )}

      {modal === 'delete' && (
        <DeleteAccountModal
          onDeleted={() => {
            closeModal()
            window.location.assign('#')
          }}
          onClose={closeModal}
        />
      )}

      {modal?.toast && <SuccessToast title={modal.toast} onDone={closeModal} />}
    </>
  )
}

export default Overview
