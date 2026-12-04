import { useState } from 'react'
import { Bike, Coins, Megaphone, Receipt, ShieldCheck } from 'lucide-react'
import {
  LoadMore,
  ProfileError,
  ProfileHero,
  ProfileLoading,
} from '../../components/profile/ProfileParts'
import { useNotifications } from '../../context/notifications'
import { notificationsApi } from '../../services/endpoints'
import { splitList, usePaged } from '../../hooks/usePaged'
import { dayKey, formatDate, formatTime } from '../../lib/format'
import { profilePath, trackingPath } from '../../hooks/useHashRoute'

const TYPE_ICONS = { order: Receipt, rider: Bike, promo: Megaphone, points: Coins, security: ShieldCheck }

// Today, Yesterday, Earlier this week and Older, from `createdAt`.
const groupLabel = (iso) => {
  const today = dayKey(new Date())
  const day = dayKey(new Date(iso))
  const daysAgo = Math.round((new Date(today) - new Date(day)) / 86400000)
  if (daysAgo <= 0) return 'Today'
  if (daysAgo === 1) return 'Yesterday'
  if (daysAgo < 7) return 'Earlier this week'
  return 'Older'
}

const groupBy = (items) =>
  items.reduce((groups, item) => {
    const label = groupLabel(item.createdAt)
    const last = groups[groups.length - 1]
    if (last?.label === label) last.items.push(item)
    else groups.push({ label, items: [item] })
    return groups
  }, [])

// `order` and `rider` open the order; `points` opens the points page; the rest stay here.
const targetOf = (item) => {
  if ((item.type === 'order' || item.type === 'rider') && item.orderId) return trackingPath(item.orderId)
  if (item.type === 'points') return profilePath('points')
  return null
}

const InboxSection = () => {
  const { unread, setUnread, refreshUnread } = useNotifications()
  const inbox = usePaged((page) => notificationsApi.list({ page }).then(splitList), [])
  const [error, setError] = useState('')

  const markRead = (item) => {
    if (item.isRead) return
    inbox.setItems((items) => items.map((entry) => (entry.id === item.id ? { ...entry, isRead: true } : entry)))
    setUnread((count) => Math.max(0, count - 1))
    notificationsApi.read(item.id).catch(() => refreshUnread())
  }

  const markAll = async () => {
    setError('')
    try {
      await notificationsApi.readAll()
      inbox.setItems((items) => items.map((entry) => ({ ...entry, isRead: true })))
      setUnread(0)
    } catch (caught) {
      setError(caught.message)
    }
  }

  const open = (item) => {
    markRead(item)
    const target = targetOf(item)
    if (target) window.location.assign(target)
  }

  return (
    <>
      <ProfileHero>
        <div className="profile-hero-row">
          <h1 className="profile-hero-page-title">Inbox</h1>
          {unread > 0 && (
            <button type="button" className="profile-ghost-btn" onClick={markAll}>
              Mark all as read
            </button>
          )}
        </div>
      </ProfileHero>

      <div className="profile-body profile-container profile-narrow">
        {error && <p className="modal-error">{error}</p>}
        {inbox.loading && inbox.items.length === 0 ? (
          <ProfileLoading />
        ) : inbox.error && inbox.items.length === 0 ? (
          <ProfileError error={inbox.error} onRetry={inbox.reload} />
        ) : inbox.items.length === 0 ? (
          <p className="profile-empty">You’re all caught up. Order updates and offers will show up here.</p>
        ) : (
          <div className="inbox">
            {groupBy(inbox.items).map((group) => (
              <section key={group.label} className="profile-section">
                <h2 className="profile-section-title">{group.label}</h2>
                <div className="inbox-list">
                  {group.items.map((item) => {
                    const Icon = TYPE_ICONS[item.type] ?? Receipt
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`inbox-item ${item.isRead ? '' : 'inbox-item--unread'}`}
                        onClick={() => open(item)}
                      >
                        <span className={`inbox-icon inbox-icon--${item.type}`}>
                          <Icon strokeWidth={1.5} aria-hidden="true" />
                        </span>
                        <span className="inbox-copy">
                          <span className="inbox-title">{item.title}</span>
                          <span className="inbox-body">{item.body}</span>
                          <span className="inbox-time">
                            {group.label === 'Today' || group.label === 'Yesterday'
                              ? formatTime(item.createdAt)
                              : `${formatDate(item.createdAt)}, ${formatTime(item.createdAt)}`}
                          </span>
                        </span>
                        {!item.isRead && <span className="inbox-dot" aria-label="Unread" />}
                      </button>
                    )
                  })}
                </div>
              </section>
            ))}
            <LoadMore pagination={inbox.pagination} loading={inbox.loadingMore} onMore={inbox.loadMore} />
          </div>
        )}
      </div>
    </>
  )
}

export default InboxSection
