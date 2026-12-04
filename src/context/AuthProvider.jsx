import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AuthContext } from './auth'
import { useConfig } from './config'
import AuthModals from '../components/auth/AuthModals'
import { getSession, onSessionChange, updateSessionUser } from '../services/api'
import { accountApi, authApi } from '../services/endpoints'

// Owns the signed-in customer and the sign-in modals, so any screen can ask
// for an account (`requireAuth`) and carry on once the customer has one.
const AuthProvider = ({ children }) => {
  const { languages, language, setLanguage } = useConfig()
  const [session, setSession] = useState(getSession)
  // `{ view, email }` while the sign-in modals are open.
  const [modal, setModal] = useState(null)
  const afterAuthRef = useRef(null)

  useEffect(() => onSessionChange(setSession), [])

  const user = session?.user ?? null
  const signedIn = Boolean(session?.refreshToken)

  // On start: a saved session gets a fresh profile (renewing the access token if it expired).
  useEffect(() => {
    if (!getSession()) return
    accountApi
      .me()
      .then(updateSessionUser)
      .catch(() => {
        // 401 after a failed refresh already cleared the session; anything else keeps it.
      })
  }, [])

  // The customer's language follows them between devices.
  const userLanguage = user?.language
  useEffect(() => {
    if (userLanguage && userLanguage !== language && languages.includes(userLanguage)) setLanguage(userLanguage)
    // Only when the account's language changes, not when the picker does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userLanguage])

  const openAuth = useCallback((view = 'login', { email, onDone } = {}) => {
    afterAuthRef.current = onDone ?? null
    setModal({ view, email })
  }, [])

  const closeAuth = useCallback(() => {
    afterAuthRef.current = null
    setModal(null)
  }, [])

  const finishAuth = useCallback(() => {
    const next = afterAuthRef.current
    afterAuthRef.current = null
    setModal(null)
    next?.()
  }, [])

  const requireAuth = useCallback(
    (action) => {
      if (getSession()) action?.()
      else openAuth('login', { onDone: action })
    },
    [openAuth],
  )

  const refreshUser = useCallback(async () => {
    const fresh = await accountApi.me()
    updateSessionUser(fresh)
    return fresh
  }, [])

  const value = useMemo(
    () => ({
      user,
      signedIn,
      openAuth,
      requireAuth,
      refreshUser,
      setUser: updateSessionUser,
      signOut: authApi.logout,
    }),
    [user, signedIn, openAuth, requireAuth, refreshUser],
  )

  return (
    <AuthContext.Provider value={value}>
      {children}

      {modal && (
        <AuthModals
          initialView={modal.view}
          initialEmail={modal.email}
          user={user}
          onSignedIn={finishAuth}
          onUserUpdated={updateSessionUser}
          onClose={closeAuth}
        />
      )}
    </AuthContext.Provider>
  )
}

export default AuthProvider
