import { useEffect, useState } from 'react'
import Modal from '../modals/Modal'
import SuccessToast from '../modals/SuccessToast'
import { FormError, PasswordField, TextField } from '../modals/ModalParts'
import OtpBoxes from './OtpBoxes'
import { emptyCode } from './otp'
import { authApi } from '../../services/endpoints'
import { useConfig } from '../../context/config'

const RESEND_COOLDOWN_S = 60

const PASSWORD_HINT =
  'At least 12 characters with some variety. It can’t contain the part of your email before the @.'

const useCooldown = (initial = 0) => {
  const [seconds, setSeconds] = useState(initial)
  useEffect(() => {
    if (seconds <= 0) return undefined
    const timer = setTimeout(() => setSeconds((value) => value - 1), 1000)
    return () => clearTimeout(timer)
  }, [seconds])
  return [seconds, setSeconds]
}

const AuthSwitch = ({ text, action, onClick }) => (
  <p className="auth-switch">
    {text}{' '}
    <button type="button" className="auth-link" onClick={onClick}>
      {action}
    </button>
  </p>
)

/* ---------- Sign in ---------- */

const LoginView = ({ initialEmail, onSignedIn, onNavigate, onClose }) => {
  const [email, setEmail] = useState(initialEmail ?? '')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await authApi.login({ email: email.trim(), password })
      onSignedIn()
    } catch (caught) {
      setError(caught)
      setSubmitting(false)
    }
  }

  const fields = error?.fields ?? {}

  return (
    <Modal title="Log in" onClose={onClose}>
      <form className="modal-form" onSubmit={handleSubmit}>
        <div className="modal-fields">
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="john@gmail.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={fields.email}
            autoFocus
            required
          />
          <PasswordField
            label="Password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={fields.password}
            required
          />
          <button
            type="button"
            className="auth-link self-end"
            onClick={() => onNavigate('forgot', { email: email.trim() })}
          >
            Forgot password?
          </button>
        </div>

        {/* 401 wrong details, 403 account switched off, 429 locked for N minutes. */}
        <FormError error={error && !error.fieldErrors.length ? error.message : null} />

        <div className="modal-body">
          <button
            type="submit"
            className="modal-btn modal-btn-primary"
            disabled={!email.trim() || !password || submitting}
          >
            {submitting ? 'Logging in…' : 'Log in'}
          </button>
          <AuthSwitch text="New here?" action="Create an account" onClick={() => onNavigate('signup')} />
        </div>
      </form>
    </Modal>
  )
}

/* ---------- Sign up ---------- */

const SignupView = ({ onSignedUp, onNavigate, onClose }) => {
  const { language } = useConfig()
  const [details, setDetails] = useState({ name: '', email: '', phone: '', password: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  const updateField = (key) => (event) => setDetails((current) => ({ ...current, [key]: event.target.value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await authApi.register({
        name: details.name.trim(),
        email: details.email.trim(),
        password: details.password,
        language,
        ...(details.phone.trim() ? { phone: details.phone.trim() } : {}),
      })
      onSignedUp(details.email.trim())
    } catch (caught) {
      setError(caught)
      setSubmitting(false)
    }
  }

  const fields = error?.fields ?? {}
  const alreadyRegistered = error?.status === 409

  return (
    <Modal title="Sign Up" onClose={onClose}>
      <form className="modal-form" onSubmit={handleSubmit}>
        <div className="modal-fields">
          <TextField
            label="Name"
            placeholder="John Doe"
            autoComplete="name"
            value={details.name}
            onChange={updateField('name')}
            error={fields.name}
            autoFocus
            required
            minLength={2}
          />
          <TextField
            label="Email"
            type="email"
            placeholder="john@gmail.com"
            autoComplete="email"
            value={details.email}
            onChange={updateField('email')}
            error={fields.email}
            required
          />
          <TextField
            label={
              <>
                Phone Number<span className="modal-field-label-accent">(Optional)</span>
              </>
            }
            type="tel"
            inputMode="tel"
            placeholder="0300 1234567"
            autoComplete="tel"
            value={details.phone}
            onChange={updateField('phone')}
            error={fields.phone}
          />
          <PasswordField
            label="Password"
            autoComplete="new-password"
            value={details.password}
            onChange={updateField('password')}
            error={fields.password}
            required
            minLength={12}
          />
          {!fields.password && <p className="modal-hint px-[14px]">{PASSWORD_HINT}</p>}
        </div>

        {alreadyRegistered ? (
          <div className="auth-notice" role="alert">
            <p>{error.message}</p>
            <button
              type="button"
              className="auth-link"
              onClick={() => onNavigate('login', { email: details.email.trim() })}
            >
              Sign in instead
            </button>
          </div>
        ) : (
          <FormError error={error && !error.fieldErrors.length ? error.message : null} />
        )}

        <div className="modal-body">
          <button
            type="submit"
            className="modal-btn modal-btn-primary"
            disabled={!details.name.trim() || !details.email.trim() || details.password.length < 12 || submitting}
          >
            {submitting ? 'Creating account…' : 'Continue'}
          </button>
          <AuthSwitch text="Already have an account?" action="Log in" onClick={() => onNavigate('login')} />
        </div>
      </form>
    </Modal>
  )
}

/* ---------- Confirm the email ---------- */

const VerifyView = ({ email, onVerified, onSkip, onClose }) => {
  const [digits, setDigits] = useState(emptyCode)
  const [verifying, setVerifying] = useState(false)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const [cooldown, setCooldown] = useCooldown(RESEND_COOLDOWN_S)
  const code = digits.join('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    setVerifying(true)
    setError(null)
    setNotice('')
    try {
      const user = await authApi.verifyEmail(code)
      onVerified(user)
    } catch (caught) {
      setVerifying(false)
      setError(caught)
      setDigits(emptyCode())
    }
  }

  const resend = async () => {
    setError(null)
    setNotice('')
    try {
      const data = await authApi.resendCode()
      if (data?.alreadyVerified) {
        onVerified(null)
        return
      }
      setNotice('We’ve sent you a new code.')
      setCooldown(RESEND_COOLDOWN_S)
    } catch (caught) {
      setError(caught)
      if (caught.status === 429) setCooldown(RESEND_COOLDOWN_S)
    }
  }

  // 400: expired or used up — the only way on is a new code.
  const expired = error?.status === 400

  return (
    <Modal title="Confirm your email" onClose={onClose}>
      <p className="otp-description">
        We sent a 6-digit code to <span className="otp-phone">{email || 'your email'}</span>. It works for 30
        minutes. You need to confirm your email before you can order.
      </p>

      <form className="otp-form" onSubmit={handleSubmit}>
        <div className="otp-group">
          <div>
            <OtpBoxes value={digits} onChange={setDigits} label="Confirmation code" />
            <FormError error={error ? (expired ? `${error.message} Ask for a new code below.` : error.field('code') ?? error.message) : null} />
            {notice && <p className="modal-hint mt-2">{notice}</p>}
          </div>

          <button type="button" className="otp-resend" disabled={cooldown > 0} onClick={resend}>
            {cooldown > 0 ? `Send a new code in ${cooldown}s` : 'Send me a new code'}
          </button>
        </div>

        <div className="modal-body">
          <button type="submit" className="modal-btn modal-btn-primary" disabled={code.length < 6 || verifying}>
            {verifying ? 'Confirming…' : 'Confirm email'}
          </button>
          {onSkip && (
            <button type="button" className="auth-link self-center" onClick={onSkip}>
              I’ll do it later
            </button>
          )}
        </div>
      </form>
    </Modal>
  )
}

/* ---------- Forgot password ---------- */

const ForgotView = ({ initialEmail, onSent, onNavigate, onClose }) => {
  const [email, setEmail] = useState(initialEmail ?? '')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await authApi.forgotPassword(email.trim())
      onSent(email.trim())
    } catch (caught) {
      setError(caught)
      setSubmitting(false)
    }
  }

  return (
    <Modal title="Forgot password" onClose={onClose}>
      <form className="modal-form" onSubmit={handleSubmit}>
        <p className="otp-description">Enter your email and we’ll send you a code to choose a new password.</p>
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={error?.field('email')}
          autoFocus
          required
        />
        <FormError error={error && !error.field('email') ? error.message : null} />
        <div className="modal-body">
          <button type="submit" className="modal-btn modal-btn-primary" disabled={!email.trim() || submitting}>
            {submitting ? 'Sending…' : 'Send code'}
          </button>
          <AuthSwitch text="Remembered it?" action="Log in" onClick={() => onNavigate('login', { email })} />
        </div>
      </form>
    </Modal>
  )
}

const ResetView = ({ email, onReset, onNavigate, onClose }) => {
  const [digits, setDigits] = useState(emptyCode)
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [cooldown, setCooldown] = useCooldown(RESEND_COOLDOWN_S)
  const code = digits.join('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await authApi.resetPassword({ email, code, password })
      onReset()
    } catch (caught) {
      setError(caught)
      setSubmitting(false)
    }
  }

  const resend = async () => {
    setError(null)
    try {
      await authApi.forgotPassword(email)
      setDigits(emptyCode())
      setCooldown(RESEND_COOLDOWN_S)
    } catch (caught) {
      setError(caught)
    }
  }

  return (
    <Modal title="Choose a new password" onClose={onClose}>
      <p className="otp-description">
        If there is an account for <span className="otp-phone">{email}</span>, we have sent it a code.
      </p>

      <form className="otp-form" onSubmit={handleSubmit}>
        <div className="otp-group">
          <div>
            <OtpBoxes value={digits} onChange={setDigits} label="Reset code" />
            {error?.field('code') && <p className="modal-error">{error.field('code')}</p>}
          </div>
          <PasswordField
            label="New password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={error?.field('password')}
            required
            minLength={12}
          />
          {!error?.field('password') && <p className="modal-hint px-[14px] -mt-5">{PASSWORD_HINT}</p>}
          {/* 400: a wrong, expired or used-up code. */}
          <FormError error={error && !error.fieldErrors.length ? error.message : null} />
          <button type="button" className="otp-resend" disabled={cooldown > 0} onClick={resend}>
            {cooldown > 0 ? `Send a new code in ${cooldown}s` : 'Send me a new code'}
          </button>
        </div>

        <div className="modal-body">
          <button
            type="submit"
            className="modal-btn modal-btn-primary"
            disabled={code.length < 6 || password.length < 12 || submitting}
          >
            {submitting ? 'Saving…' : 'Save new password'}
          </button>
          <AuthSwitch text="Wrong email?" action="Start again" onClick={() => onNavigate('forgot', { email })} />
        </div>
      </form>
    </Modal>
  )
}

/* ---------- Flow ---------- */

// `view` is 'login' | 'signup' | 'verify' | 'forgot' | 'reset'.
const AuthModals = ({ initialView = 'login', initialEmail = '', user, onSignedIn, onUserUpdated, onClose }) => {
  const [view, setView] = useState(initialView)
  const [email, setEmail] = useState(initialEmail || user?.email || '')
  const [toast, setToast] = useState(null)

  const navigate = (next, options = {}) => {
    if (options.email !== undefined) setEmail(options.email)
    setView(next)
  }

  if (toast) return <SuccessToast title={toast.title} onDone={toast.onDone} />

  switch (view) {
    case 'signup':
      return (
        <SignupView
          onNavigate={navigate}
          onClose={onClose}
          onSignedUp={(signedUpEmail) => {
            setEmail(signedUpEmail)
            setView('verify')
          }}
        />
      )
    case 'verify':
      return (
        <VerifyView
          email={email || user?.email}
          onClose={onClose}
          // Signing up already signed the customer in: confirming can wait (ordering cannot).
          onSkip={initialView === 'verify' ? null : () => onSignedIn()}
          onVerified={(verifiedUser) => {
            if (verifiedUser) onUserUpdated(verifiedUser)
            setToast({ title: 'Email confirmed', onDone: () => onSignedIn() })
          }}
        />
      )
    case 'forgot':
      return (
        <ForgotView
          initialEmail={email}
          onNavigate={navigate}
          onClose={onClose}
          onSent={(sentTo) => {
            setEmail(sentTo)
            setView('reset')
          }}
        />
      )
    case 'reset':
      return (
        <ResetView
          email={email}
          onNavigate={navigate}
          onClose={onClose}
          onReset={() =>
            setToast({
              title: 'Password changed',
              onDone: () => {
                setToast(null)
                setView('login')
              },
            })
          }
        />
      )
    default:
      return (
        <LoginView
          key={email}
          initialEmail={email}
          onNavigate={navigate}
          onClose={onClose}
          onSignedIn={() => onSignedIn()}
        />
      )
  }
}

export default AuthModals
