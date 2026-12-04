import { useState } from 'react'
import { Clock, Phone } from 'lucide-react'
import Modal from './Modal'
import ModalImage from './ModalImage'
import { MapCard, SelectField } from './ModalParts'
import { formatAddress } from '../../lib/format'
import { branchAddress, branchStatusText, todaysHours } from '../../lib/branch'
import { useConfig } from '../../context/config'
import locationIcon from '../../assets/modals/location-outline.svg'
import editIcon from '../../assets/modals/edit.svg'
import shopPinIcon from '../../assets/modals/shop-pin.svg'
import shopPinActiveIcon from '../../assets/modals/shop-pin-active.svg'
import pinShadow from '../../assets/modals/pin-shadow.svg'

const TABS = [
  { id: 'delivery', label: 'Delivery', icon: 'delivery-scooter' },
  { id: 'pickup', label: 'Pickup', icon: 'pickup-shop' },
]

// Spreads the branches' real coordinates over the map card (±150px × ±110px).
const pinOffsets = (branches) => {
  const placed = branches.filter((branch) => branch.latitude != null && branch.longitude != null)
  if (placed.length === 0) return {}
  const lats = placed.map((branch) => branch.latitude)
  const lngs = placed.map((branch) => branch.longitude)
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)]
  const scale = (value, min, max, half) => (max === min ? 0 : ((value - min) / (max - min)) * 2 * half - half)

  return Object.fromEntries(
    placed.map((branch) => [
      branch.id,
      { x: scale(branch.longitude, minLng, maxLng, 150), y: -scale(branch.latitude, minLat, maxLat, 110) },
    ]),
  )
}

const statusOption = (branch, timeZone) =>
  branch.status === 'open' ? branch.name : `${branch.name} (${branchStatusText(branch, timeZone)})`

export const BranchStatus = ({ branch }) => {
  const { config } = useConfig()
  return (
    <span className={`branch-status branch-status--${branch.status}`}>
      {branchStatusText(branch, config.timezone)}
    </span>
  )
}

const DeliveryPanel = ({
  addresses,
  selectedAddressId,
  deliveryBranches,
  deliveryBranchId,
  onSelectAddress,
  onSelectDeliveryBranch,
  onLocated,
  checkDelivery,
  onAddAddress,
  onEditAddress,
}) => {
  const { config } = useConfig()
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState('')

  const locate = () => {
    if (!navigator.geolocation) {
      setError('Location is not supported by this browser.')
      return
    }

    setLocating(true)
    setError('')
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const located = { latitude: coords.latitude, longitude: coords.longitude }
        try {
          const check = await checkDelivery(located)
          setLocating(false)
          if (check?.deliverable) {
            onLocated(located, check)
          } else {
            setError(
              check?.branchName && check?.distanceKm != null
                ? `We don’t deliver there yet. The closest branch, ${check.branchName}, is ${check.distanceKm.toFixed(1)} km away — try pickup instead.`
                : 'We don’t deliver there yet. Try pickup instead.',
            )
          }
        } catch (caught) {
          setLocating(false)
          setError(caught.message)
        }
      },
      () => {
        setLocating(false)
        setError('We couldn’t get your location. Check your browser permissions.')
      },
      { timeout: 10000 },
    )
  }

  return (
    <div className="address-list">
      <div>
        <button type="button" className="address-option" onClick={locate} disabled={locating}>
          <img src={locationIcon} alt="" className="address-location-icon" />
          <span>{locating ? 'Checking your location…' : 'Use my current location'}</span>
        </button>
        {error && <p className="modal-error">{error}</p>}
      </div>

      {addresses.length > 0 ? (
        <div className="address-list" role="radiogroup" aria-label="Saved addresses">
          {addresses.map((address) => {
            const label = address.label ? `${address.label} · ${formatAddress(address)}` : formatAddress(address)

            return (
              <div key={address.id} className="address-row">
                <button
                  type="button"
                  role="radio"
                  aria-checked={address.id === selectedAddressId}
                  className="address-option"
                  onClick={() => onSelectAddress(address.id)}
                >
                  <span className="address-radio" />
                  <span className="truncate">{label}</span>
                </button>

                <button
                  type="button"
                  className="address-edit"
                  aria-label={`Edit ${label}`}
                  onClick={() => onEditAddress(address)}
                >
                  <img src={editIcon} alt="" />
                </button>
              </div>
            )
          })}
        </div>
      ) : (
        <p className="modal-hint">You haven’t saved any addresses yet.</p>
      )}

      {deliveryBranches.length > 1 && (
        <SelectField
          label="Deliver from"
          value={deliveryBranchId ?? ''}
          onChange={(event) => onSelectDeliveryBranch(event.target.value)}
          options={deliveryBranches.map((branch) => ({
            value: branch.id,
            label: statusOption(branch, config.timezone),
          }))}
        />
      )}

      {deliveryBranches.length === 0 && (
        <p className="modal-error">No branch is delivering right now. Try pickup instead.</p>
      )}

      <button type="button" className="modal-btn modal-btn-soft" onClick={onAddAddress}>
        Add new address
      </button>
    </div>
  )
}

const BranchDetails = ({ branch }) => {
  const { config } = useConfig()
  const hours = todaysHours(branch.hours, config.timezone)

  return (
    <div className="branch-details">
      <BranchStatus branch={branch} />
      <p className="branch-details-row">
        <Clock strokeWidth={1.5} aria-hidden="true" />
        Ready in about {branch.prepTimeMinutes} minutes{hours ? ` · Today ${hours}` : ''}
      </p>
      {branch.phone && (
        <a className="branch-details-row branch-details-link" href={`tel:${branch.phone}`}>
          <Phone strokeWidth={1.5} aria-hidden="true" />
          {branch.phone}
        </a>
      )}
    </div>
  )
}

const PickupPanel = ({ branches, selectedShopId, onSaveShop }) => {
  const { config } = useConfig()
  const cities = [...new Set(branches.map((branch) => branch.city))]
  const initialShop = branches.find((branch) => branch.id === selectedShopId) ?? branches[0]
  const [city, setCity] = useState(initialShop?.city ?? cities[0])
  const [shopId, setShopId] = useState(initialShop?.id)

  const shops = branches.filter((branch) => branch.city === city)
  const selectedShop = shops.find((branch) => branch.id === shopId)
  const offsets = pinOffsets(shops)

  if (branches.length === 0) {
    return <p className="modal-hint">No branch offers pickup right now.</p>
  }

  const changeCity = (nextCity) => {
    setCity(nextCity)
    setShopId(branches.find((branch) => branch.city === nextCity)?.id)
  }

  return (
    <>
      <div className="modal-fields">
        {cities.length > 1 && (
          <SelectField
            label="City"
            value={city}
            onChange={(event) => changeCity(event.target.value)}
            options={cities.map((name) => ({ value: name, label: name }))}
          />
        )}
        <SelectField
          label="Shop"
          value={shopId ?? ''}
          onChange={(event) => setShopId(event.target.value)}
          options={shops.map((branch) => ({ value: branch.id, label: statusOption(branch, config.timezone) }))}
        />
      </div>

      <MapCard image="map-shops" title={selectedShop ? branchAddress(selectedShop) : 'Choose a shop'}>
        {shops.map((branch) => {
          const offset = offsets[branch.id]
          if (!offset) return null
          const active = branch.id === shopId

          return (
            <button
              key={branch.id}
              type="button"
              className="map-pin"
              aria-pressed={active}
              aria-label={branch.name}
              style={{ left: `calc(50% + ${offset.x}px)`, top: `calc(50% + ${offset.y}px)` }}
              onClick={() => setShopId(branch.id)}
            >
              {active && (
                <span className="map-pin-shadow">
                  <img src={pinShadow} alt="" />
                </span>
              )}
              <img src={active ? shopPinActiveIcon : shopPinIcon} alt="" />
            </button>
          )
        })}
      </MapCard>

      {selectedShop && <BranchDetails branch={selectedShop} />}

      <button
        type="button"
        className="modal-btn modal-btn-primary"
        disabled={!selectedShop}
        onClick={() => onSaveShop(shopId)}
      >
        Save changes
      </button>
    </>
  )
}

const DeliverModal = ({ initialTab = 'delivery', pickupBranches, selectedShopId, onSaveShop, onClose, ...deliveryProps }) => {
  const [tab, setTab] = useState(initialTab)
  const isPickup = tab === 'pickup'

  return (
    <Modal
      title={isPickup ? 'Select a shop' : 'Where to deliver?'}
      illustration={isPickup ? 'pickup-shop' : 'delivery-scooter'}
      onClose={onClose}
    >
      <div className="modal-body">
        <div className="modal-tabs" role="tablist">
          {TABS.map(({ id, label, icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className="modal-tab"
              onClick={() => setTab(id)}
            >
              <ModalImage name={icon} className="modal-tab-icon" />
              {label}
            </button>
          ))}
        </div>

        {isPickup ? (
          <PickupPanel branches={pickupBranches} selectedShopId={selectedShopId} onSaveShop={onSaveShop} />
        ) : (
          <DeliveryPanel {...deliveryProps} />
        )}
      </div>
    </Modal>
  )
}

export default DeliverModal
