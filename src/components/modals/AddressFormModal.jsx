import { useState } from 'react'
import { LocateFixed } from 'lucide-react'
import Modal, { IconButton } from './Modal'
import { FormError, MapCard, SwitchRow, TextField } from './ModalParts'
import { formatAddress } from '../../lib/format'
import { useAuth } from '../../context/auth'
import homePinIcon from '../../assets/modals/home-pin.svg'
import deleteIcon from '../../assets/modals/delete.svg'

const LABELS = ['Home', 'Work', 'Other']

// Optional text fields are sent as null when left blank (null clears them on edit).
const orNull = (value) => (value.trim() ? value.trim() : null)

// Pass `address` to edit an existing address; omit it to add a new one.
const AddressFormModal = ({ address, initialCoords, notice, canBeDefault, onSubmit, onDelete, onClose }) => {
  const { user } = useAuth()
  const isEdit = Boolean(address)
  const [form, setForm] = useState({
    label: address?.label ?? '',
    recipientName: address?.recipientName ?? user?.name ?? '',
    phone: address?.phone ?? user?.phone ?? '',
    addressLine1: address?.addressLine1 ?? '',
    addressLine2: address?.addressLine2 ?? '',
    area: address?.area ?? '',
    city: address?.city ?? '',
    instructions: address?.instructions ?? '',
    isDefault: address?.isDefault ?? false,
  })
  const [coords, setCoords] = useState(
    address?.latitude != null ? { latitude: address.latitude, longitude: address.longitude } : initialCoords ?? null,
  )
  const [locating, setLocating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const updateField = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const pinLocation = () => {
    if (!navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords: position }) => {
        setLocating(false)
        setCoords({ latitude: position.latitude, longitude: position.longitude })
      },
      () => setLocating(false),
      { timeout: 10000 },
    )
  }

  const canSubmit =
    form.recipientName.trim().length >= 2 &&
    form.phone.trim() &&
    form.addressLine1.trim().length >= 3 &&
    form.city.trim().length >= 2 &&
    !saving

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await onSubmit({
        label: orNull(form.label),
        recipientName: form.recipientName.trim(),
        phone: form.phone.trim(),
        addressLine1: form.addressLine1.trim(),
        addressLine2: orNull(form.addressLine2),
        area: orNull(form.area),
        city: form.city.trim(),
        instructions: orNull(form.instructions),
        ...(coords ? coords : {}),
        ...(canBeDefault && form.isDefault ? { isDefault: true } : {}),
      })
    } catch (caught) {
      setError(caught)
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    setSaving(true)
    setError(null)
    try {
      await onDelete(address.id)
    } catch (caught) {
      setError(caught)
      setSaving(false)
    }
  }

  const fields = error?.fields ?? {}
  const preview = formatAddress({ ...form })

  return (
    <Modal
      title={isEdit ? 'Edit Address' : 'Add New Address'}
      onClose={onClose}
      actions={isEdit && <IconButton icon={deleteIcon} label="Delete address" onClick={handleDelete} />}
    >
      <form className="modal-form" onSubmit={handleSubmit}>
        <div className="modal-body">
          {notice && <p className="auth-notice">{notice}</p>}

          <MapCard image="map-address" title={preview || 'Enter your address below'}>
            <img src={homePinIcon} alt="" className="map-pin-static" />
          </MapCard>

          <button type="button" className="address-option" onClick={pinLocation} disabled={locating}>
            <LocateFixed className="address-location-icon text-primary" strokeWidth={1.5} aria-hidden="true" />
            <span>
              {locating
                ? 'Finding you…'
                : coords
                  ? 'Pinned to your location · update pin'
                  : 'Pin this address to my current location'}
            </span>
          </button>

          <div className="chip-group" role="radiogroup" aria-label="Label">
            {LABELS.map((label) => (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={form.label === label}
                className="chip"
                onClick={() => setForm((current) => ({ ...current, label: current.label === label ? '' : label }))}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="modal-fields">
            <div className="field-pair">
              <TextField
                label="Recipient name"
                autoComplete="name"
                value={form.recipientName}
                onChange={updateField('recipientName')}
                error={fields.recipientName}
                required
              />
              <TextField
                label="Phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0300 1234567"
                value={form.phone}
                onChange={updateField('phone')}
                error={fields.phone}
                required
              />
            </div>
            <TextField
              label="Address"
              placeholder="House 4, Street 9"
              autoComplete="address-line1"
              value={form.addressLine1}
              onChange={updateField('addressLine1')}
              error={fields.addressLine1}
              required
            />
            <TextField
              label="Apartment, floor (Optional)"
              autoComplete="address-line2"
              value={form.addressLine2}
              onChange={updateField('addressLine2')}
              error={fields.addressLine2}
            />
            <div className="field-pair">
              <TextField
                label="Area (Optional)"
                placeholder="Clifton"
                value={form.area}
                onChange={updateField('area')}
                error={fields.area}
              />
              <TextField
                label="City"
                placeholder="Karachi"
                autoComplete="address-level2"
                value={form.city}
                onChange={updateField('city')}
                error={fields.city}
                required
              />
            </div>
            <TextField
              label="Instructions for rider (Optional)"
              placeholder="e.g. Blue gate, ring twice"
              value={form.instructions}
              onChange={updateField('instructions')}
              error={fields.instructions}
              maxLength={300}
            />
          </div>

          {canBeDefault && (
            <SwitchRow
              id="address-default"
              label="Make this my default address"
              checked={form.isDefault}
              onChange={(isDefault) => setForm((current) => ({ ...current, isDefault }))}
              disabled={address?.isDefault}
            />
          )}

          {/* The 11th address is refused on `address`. */}
          <FormError error={fields.address ?? (error && !error.fieldErrors.length ? error.message : null)} />
        </div>

        <button type="submit" className="modal-btn modal-btn-primary" disabled={!canSubmit}>
          {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add Address'}
        </button>
      </form>
    </Modal>
  )
}

export default AddressFormModal
