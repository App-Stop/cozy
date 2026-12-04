import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import ModalImage from './ModalImage'
import caretIcon from '../../assets/modals/caret-down.svg'

// `error` is the server's message for this field, shown under it.
export const TextField = ({ label, error, textarea = false, ...inputProps }) => (
  <div>
    <label className={`modal-field ${error ? 'modal-field--error' : ''}`}>
      <span className="modal-field-label">{label}</span>
      {textarea ? (
        <textarea rows={2} className="modal-field-input modal-field-textarea" {...inputProps} />
      ) : (
        <input type="text" className="modal-field-input" aria-invalid={Boolean(error)} {...inputProps} />
      )}
    </label>
    {error && <p className="modal-error">{error}</p>}
  </div>
)

export const PasswordField = ({ label, error, ...inputProps }) => {
  const [visible, setVisible] = useState(false)

  return (
    <div>
      <label className={`modal-field ${error ? 'modal-field--error' : ''}`}>
        <span className="modal-field-label">{label}</span>
        <span className="modal-field-row">
          <input
            type={visible ? 'text' : 'password'}
            className="modal-field-input"
            aria-invalid={Boolean(error)}
            {...inputProps}
          />
          <button
            type="button"
            className="modal-field-toggle"
            aria-label={visible ? 'Hide password' : 'Show password'}
            onClick={() => setVisible((value) => !value)}
          >
            {visible ? <EyeOff strokeWidth={1.5} /> : <Eye strokeWidth={1.5} />}
          </button>
        </span>
      </label>
      {error && <p className="modal-error">{error}</p>}
    </div>
  )
}

export const SelectField = ({ label, options, error, ...selectProps }) => (
  <div>
    <label className={`modal-field ${error ? 'modal-field--error' : ''}`}>
      <span className="modal-field-label">{label}</span>
      <select className="modal-field-input modal-field-select" {...selectProps}>
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
      <img src={caretIcon} alt="" className="modal-field-caret" />
    </label>
    {error && <p className="modal-error">{error}</p>}
  </div>
)

// A labelled on/off switch row.
export const SwitchRow = ({ id, label, checked, onChange, disabled }) => (
  <div className="notification-row">
    <span id={id}>{label}</span>
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      aria-labelledby={id}
      className="toggle"
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span className="toggle-knob" />
    </button>
  </div>
)

export const MapCard = ({ image, title, children }) => (
  <div className="map-card">
    <ModalImage name={image} className="map-card-image" />
    {children}
    <p className="map-card-title">{title}</p>
  </div>
)

// Error banner for a whole form (not tied to one field).
export const FormError = ({ error }) =>
  error ? (
    <p className="modal-error modal-error--block" role="alert">
      {error}
    </p>
  ) : null
