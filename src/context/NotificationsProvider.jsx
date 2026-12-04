import { useCallback, useEffect, useState } from 'react'
import { NotificationsContext } from './notifications'
import { useAuth } from './auth'
import { useConfig } from './config'
import { notificationsApi } from '../services/endpoints'

const POLL_MS = 60_000

// The dot on the bell: how many inbox entries are unread. A guest has no inbox.
const NotificationsProvider = ({ children }) => {
  const { signedIn } = useAuth()
  const { features } = useConfig()
  const enabled = signedIn && features.notification_inbox !== false
  const [unread, setUnread] = useState(0)

  const refreshUnread = useCallback(async () => {
    if (!enabled) return
    try {
      setUnread(await notificationsApi.unreadCount())
    } catch {
      // Keep the last count.
    }
  }, [enabled])

  useEffect(() => {
    // The count is set once the request answers, not during the effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refreshUnread()
    if (!enabled) return undefined
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refreshUnread()
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [enabled, refreshUnread])

  return (
    <NotificationsContext.Provider value={{ enabled, unread: enabled ? unread : 0, setUnread, refreshUnread }}>
      {children}
    </NotificationsContext.Provider>
  )
}

export default NotificationsProvider
