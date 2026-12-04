import { useRef, useState } from 'react'
import { ArrowDown } from 'lucide-react'
import Modal from '../modals/Modal'
import ModalImage from '../modals/ModalImage'
import { FormError, PasswordField, TextField } from '../modals/ModalParts'
import { PointsIcon } from './ProfileParts'
import { formatPrice, toMinor } from '../../lib/format'
import { NOTIFICATION_GROUPS } from '../../data/profile'
import { accountApi, notificationsApi } from '../../services/endpoints'
import { useRequest } from '../../hooks/useRequest'
import editIcon from '../../assets/modals/edit.svg'

// A modal field with a pencil that focuses the input.
const EditableField = ({ label, hint, error, ...inputProps }) => {
  const inputRef = useRef(null)

  return (
    <div>
      <label className={`modal-field profile-edit-field ${error ? 'modal-field--error' : ''}`}>
        <span className="modal-field-label">
          {label}
          {hint && <span className="modal-field-label-accent">{hint}</span>}
        </span>
        <input ref={inputRef} className="modal-field-input" {...inputProps} />
        {!inputProps.readOnly && (
          <button
            type="button"
            className="profile-edit-field-btn"
            aria-label={`Edit ${label.toLowerCase()}`}
            onClick={() => inputRef.current.focus()}
          >
            <img src={editIcon} alt="" />
          </button>
        )}
      </label>
      {error && <p className="modal-error">{error}</p>}
    </div>
  )
}

/* ---------- Edit profile (Figma node 1:8705) ---------- */

export const EditProfileModal = ({ account, onSaved, onClose }) => {
  const [form, setForm] = useState({ name: account.name ?? '', phone: account.phone ?? '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const updateField = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    const changes = {}
    if (form.name.trim() !== account.name) changes.name = form.name.trim()
    if (form.phone.trim() !== (account.phone ?? '')) changes.phone = form.phone.trim() || null
    if (Object.keys(changes).length === 0) {
      onClose()
      return
    }

    setSaving(true)
    setError(null)
    try {
      onSaved(await accountApi.update(changes))
    } catch (caught) {
      setError(caught)
      setSaving(false)
    }
  }

  return (
    <Modal title="My Profile" onClose={onClose}>
      <form className="modal-form" onSubmit={handleSubmit}>
        <div className="modal-fields">
          <EditableField
            label="Name"
            autoComplete="name"
            value={form.name}
            onChange={updateField('name')}
            error={error?.field('name')}
            required
            minLength={2}
          />
          <EditableField
            label="Phone Number"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="0300 1234567"
            value={form.phone}
            onChange={updateField('phone')}
            error={error?.field('phone')}
          />
          <EditableField label="Email" hint="(can’t be changed)" type="email" value={account.email} readOnly />
        </div>

        <FormError error={error && !error.fieldErrors.length ? error.message : null} />

        <button type="submit" className="modal-btn modal-btn-primary" disabled={form.name.trim().length < 2 || saving}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </form>
    </Modal>
  )
}

/* ---------- Notifications (Figma node 1:8737) ---------- */

// Each switch is saved as it is flipped (PATCH /me/notification-preferences).
export const NotificationsModal = ({ onClose }) => {
  const request = useRequest(() => notificationsApi.preferences(), [])
  const [saving, setSaving] = useState(null)
  const [error, setError] = useState('')
  const settings = Object.fromEntries((request.data ?? []).map((item) => [item.key, item.enabled]))

  const toggle = async (key) => {
    setSaving(key)
    setError('')
    try {
      request.setData(await notificationsApi.setPreference(key, !settings[key]))
    } catch (caught) {
      setError(caught.message)
    } finally {
      setSaving(null)
    }
  }

  return (
    <Modal title="Notifications" onClose={onClose}>
      {request.loading && !request.data ? (
        <p className="modal-hint">Loading your settings…</p>
      ) : request.error ? (
        <FormError error={request.error.message} />
      ) : (
        <div className="notification-groups">
          {NOTIFICATION_GROUPS.map(({ title, options }) => (
            <section key={title} className="notification-group">
              <h3 className="notification-group-title">{title}</h3>
              {options.map(({ key, label }) => (
                <div key={key} className="notification-row">
                  <span id={`notification-${key}`}>{label}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(settings[key])}
                    aria-labelledby={`notification-${key}`}
                    className="toggle"
                    disabled={saving === key}
                    onClick={() => toggle(key)}
                  >
                    <span className="toggle-knob" />
                  </button>
                </div>
              ))}
            </section>
          ))}
        </div>
      )}

      <FormError error={error} />
      <p className="modal-hint">These decide which alerts we send. Your inbox always keeps every update.</p>

      <button type="button" className="modal-btn modal-btn-primary" onClick={onClose}>
        Done
      </button>
    </Modal>
  )
}

/* ---------- Change password ---------- */

export const ChangePasswordModal = ({ onDone, onClose }) => {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await accountApi.changePassword({ currentPassword: current, newPassword: next })
      onDone()
    } catch (caught) {
      setError(caught)
      setSaving(false)
    }
  }

  return (
    <Modal title="Change password" onClose={onClose}>
      <form className="modal-form" onSubmit={handleSubmit}>
        <div className="modal-fields">
          <PasswordField
            label="Current password"
            autoComplete="current-password"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
            error={error?.field('currentPassword')}
            required
          />
          <PasswordField
            label="New password"
            autoComplete="new-password"
            value={next}
            onChange={(event) => setNext(event.target.value)}
            error={error?.field('newPassword')}
            required
            minLength={12}
          />
        </div>
        <p className="modal-hint">
          At least 12 characters. You’ll stay signed in here; every other device is signed out.
        </p>
        <FormError error={error && !error.fieldErrors.length ? error.message : null} />
        <button type="submit" className="modal-btn modal-btn-primary" disabled={!current || next.length < 12 || saving}>
          {saving ? 'Saving…' : 'Change password'}
        </button>
      </form>
    </Modal>
  )
}

/* ---------- Delete account ---------- */

export const DeleteAccountModal = ({ onDeleted, onClose }) => {
  const [password, setPassword] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState(null)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setDeleting(true)
    setError(null)
    try {
      await accountApi.remove(password)
      onDeleted()
    } catch (caught) {
      setError(caught)
      setDeleting(false)
    }
  }

  return (
    <Modal title="Delete my account" onClose={onClose}>
      <form className="modal-form" onSubmit={handleSubmit}>
        <div className="danger-note">
          <p>This is permanent. Your account, saved addresses, favourites and every sign-in are deleted.</p>
          <p>
            The bakery keeps its record of your past orders (name, phone, address and items) without the link to
            your account. Wallet money and points are lost.
          </p>
        </div>
        <PasswordField
          label="Your password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={error?.field('password')}
          required
        />
        <label className="check-row">
          <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
          I understand this can’t be undone
        </label>
        <FormError error={error && !error.fieldErrors.length ? error.message : null} />
        <button type="submit" className="modal-btn modal-btn-danger" disabled={!password || !confirmed || deleting}>
          {deleting ? 'Deleting…' : 'Delete my account'}
        </button>
      </form>
    </Modal>
  )
}

/* ---------- Generic confirm ---------- */

export const ConfirmModal = ({ title, text, confirmLabel, danger = false, onConfirm, onClose }) => {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const confirm = async () => {
    setBusy(true)
    setError('')
    try {
      await onConfirm()
    } catch (caught) {
      setError(caught.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <p className="otp-description">{text}</p>
      <FormError error={error} />
      <div className="modal-body">
        <button
          type="button"
          className={`modal-btn ${danger ? 'modal-btn-danger' : 'modal-btn-primary'}`}
          onClick={confirm}
          disabled={busy}
        >
          {busy ? 'Please wait…' : confirmLabel}
        </button>
        <button type="button" className="modal-btn modal-btn-soft" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Modal>
  )
}

/* ---------- Withdraw points ---------- */

export const WithdrawModal = ({ balance, pointValue, onWithdraw, onClose }) => {
  const [points, setPoints] = useState(String(balance))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const amount = Math.floor(Number(points) || 0)
  const valid = amount >= 1 && amount <= balance

  const handleSubmit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onWithdraw(amount)
    } catch (caught) {
      setError(caught)
      setBusy(false)
    }
  }

  return (
    <Modal title="Withdraw to wallet" onClose={onClose}>
      <form className="modal-form" onSubmit={handleSubmit}>
        <TextField
          label={`Points (you have ${balance})`}
          type="number"
          inputMode="numeric"
          min={1}
          max={balance}
          value={points}
          onChange={(event) => setPoints(event.target.value)}
          error={error?.field('points')}
        />
        <p className="modal-hint">
          {valid ? `${amount} points become ${formatPrice(amount * pointValue)} in your wallet.` : 'Enter how many points to turn into wallet money.'}
        </p>
        <FormError error={error && !error.fieldErrors.length ? error.message : null} />
        <button type="submit" className="modal-btn modal-btn-primary" disabled={!valid || busy}>
          {busy ? 'Withdrawing…' : 'Withdraw'}
        </button>
      </form>
    </Modal>
  )
}

/* ---------- Withdraw points success (Figma node 1:8985) ---------- */

export const WithdrawSuccessModal = ({ points, balance, onClose }) => (
  <Modal bare title="Withdraw Successful" cardClassName="modal-toast withdraw-toast" onClose={onClose}>
    <ModalImage name="checkmark" className="otp-verified-check" />
    <p className="otp-verified-title">Withdraw Successful</p>

    <div className="withdraw-flow">
      <div className="withdraw-card">
        <p className="withdraw-card-value">
          <PointsIcon size={24} />
          {points}
        </p>
        <p className="withdraw-card-label">Points</p>
      </div>
      <ArrowDown className="withdraw-arrow" strokeWidth={1.5} aria-hidden="true" />
      <div className="withdraw-card">
        <p className="withdraw-card-value">{formatPrice(balance)}</p>
        <p className="withdraw-card-label">Wallet balance</p>
      </div>
    </div>

    <button type="button" className="modal-btn modal-btn-soft" onClick={onClose}>
      Continue
    </button>
  </Modal>
)

/* ---------- Top up the wallet: choose an amount ---------- */

export const TopUpModal = ({ min, max, onContinue, onClose }) => {
  const suggestions = [min, Math.round((min + max) / 4 / 10000) * 10000, Math.round((min + max) / 2 / 10000) * 10000]
    .filter((value, index, list) => value >= min && value <= max && list.indexOf(value) === index)
  const [major, setMajor] = useState(String(min / 100))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const amount = toMinor(major)
  const valid = amount >= min && amount <= max

  const handleSubmit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onContinue(amount)
    } catch (caught) {
      setError(caught)
      setBusy(false)
    }
  }

  return (
    <Modal title="Top up wallet" illustration="wallet-coin" onClose={onClose}>
      <form className="modal-form" onSubmit={handleSubmit}>
        <div className="chip-group" role="radiogroup" aria-label="Amount">
          {suggestions.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={amount === value}
              className="chip"
              onClick={() => setMajor(String(value / 100))}
            >
              {formatPrice(value)}
            </button>
          ))}
        </div>
        <TextField
          label="Amount"
          type="number"
          inputMode="decimal"
          min={min / 100}
          max={max / 100}
          step="any"
          value={major}
          onChange={(event) => setMajor(event.target.value)}
          error={error?.field('amount')}
        />
        <p className="modal-hint">
          Between {formatPrice(min)} and {formatPrice(max)}. You pay by card on the next screen.
        </p>
        <FormError error={error && !error.fieldErrors.length ? error.message : null} />
        <button type="submit" className="modal-btn modal-btn-primary" disabled={!valid || busy}>
          {busy ? 'Starting…' : `Continue to pay ${valid ? formatPrice(amount) : ''}`}
        </button>
      </form>
    </Modal>
  )
}
