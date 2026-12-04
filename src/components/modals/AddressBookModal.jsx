import { Plus } from 'lucide-react'
import Modal from './Modal'
import { formatAddress } from '../../lib/format'
import editIcon from '../../assets/modals/edit.svg'

const MAX_ADDRESSES = 10

// Figma node 1:8768 — saved addresses opened from the profile page. Picking
// one makes it the delivery address; the pencil opens the address form.
const AddressBookModal = ({ addresses, loading, selectedAddressId, onSelect, onEdit, onAdd, onClose }) => (
  <Modal title="Addresses" onClose={onClose}>
    {loading && addresses.length === 0 ? (
      <p className="modal-hint">Loading your addresses…</p>
    ) : addresses.length > 0 ? (
      <div className="address-cards" role="radiogroup" aria-label="Saved addresses">
        {addresses.map((address) => (
          <div key={address.id} className="address-card">
            <button
              type="button"
              role="radio"
              aria-checked={address.id === selectedAddressId}
              className="address-option address-card-option"
              onClick={() => onSelect(address.id)}
            >
              <span className="address-radio" />
              <span className="min-w-0">
                <span className="flex items-center gap-2">
                  <span className="font-semibold">{address.label || address.recipientName}</span>
                  {address.isDefault && <span className="status-chip">Default</span>}
                </span>
                <span className="block truncate font-normal text-muted">{formatAddress(address)}</span>
              </span>
            </button>

            <button
              type="button"
              className="address-edit"
              aria-label={`Edit ${formatAddress(address)}`}
              onClick={() => onEdit(address)}
            >
              <img src={editIcon} alt="" />
            </button>
          </div>
        ))}
      </div>
    ) : (
      <p className="modal-hint">You haven’t saved any addresses yet.</p>
    )}

    {addresses.length >= MAX_ADDRESSES ? (
      <p className="modal-hint">You can keep up to 10 addresses. Delete one to add another.</p>
    ) : (
      <button type="button" className="modal-btn modal-btn-soft gap-[10px]" onClick={onAdd}>
        <Plus className="size-6" strokeWidth={1.5} aria-hidden="true" />
        Add new address
      </button>
    )}
  </Modal>
)

export default AddressBookModal
