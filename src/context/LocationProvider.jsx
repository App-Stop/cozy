import { useCallback, useEffect, useMemo, useState } from 'react'
import DeliverModal from '../components/modals/DeliverModal'
import AddressFormModal from '../components/modals/AddressFormModal'
import AddressBookModal from '../components/modals/AddressBookModal'
import { LocationContext } from './location'
import { useAuth } from './auth'
import { addressApi, menuApi } from '../services/endpoints'
import { storage, uuid } from '../services/api'
import { useRequest } from '../hooks/useRequest'
import { formatAddress } from '../lib/format'
import { branchAddress } from '../lib/branch'

const GUEST_ADDRESSES = 'guest-addresses'

// Owns the bakery's branches, the saved addresses (the account's, or this
// browser's for a guest), and the chosen delivery / pickup option — plus the
// modals that change them, so any screen can open them.
const LocationProvider = ({ children }) => {
  const { signedIn } = useAuth()

  const branchesRequest = useRequest(() => menuApi.branches(), [], { initialData: [] })
  const branches = useMemo(() => branchesRequest.data ?? [], [branchesRequest.data])

  const accountAddresses = useRequest(() => addressApi.list(), [signedIn], {
    enabled: signedIn,
    initialData: [],
  })
  const [guestAddresses, setGuestAddresses] = useState(() => storage.get(GUEST_ADDRESSES, []))
  const addresses = useMemo(
    () => (signedIn ? accountAddresses.data ?? [] : guestAddresses),
    [signedIn, accountAddresses.data, guestAddresses],
  )

  // `{ type: 'delivery' | 'pickup', branchId, addressId }`
  const [choice, setChoice] = useState(() => storage.get('fulfilment', { type: 'delivery' }))
  // Where the customer is, when they used "my current location".
  const [coords, setCoords] = useState(() => storage.get('location', null))

  useEffect(() => storage.set('fulfilment', choice), [choice])
  useEffect(() => storage.set('location', coords), [coords])
  useEffect(() => storage.set(GUEST_ADDRESSES, guestAddresses), [guestAddresses])

  // 'deliver' | 'address-book' | 'address-form' | null
  const [activeModal, setActiveModal] = useState(null)
  const [formState, setFormState] = useState({ address: null, returnTo: 'deliver', notice: null, coords: null })
  const [pickerTab, setPickerTab] = useState(null)

  const deliveryBranches = useMemo(() => branches.filter((branch) => branch.acceptsDelivery), [branches])
  const pickupBranches = useMemo(() => branches.filter((branch) => branch.acceptsPickup), [branches])

  const isPickup = choice.type === 'pickup'

  // The chosen branch when it can do the job; for delivery, otherwise the first
  // open delivery branch, so the basket can always be priced.
  const branch = useMemo(() => {
    const pool = isPickup ? pickupBranches : deliveryBranches
    const chosen = pool.find((item) => item.id === choice.branchId)
    if (chosen || isPickup) return chosen ?? null
    return pool.find((item) => item.status === 'open') ?? pool[0] ?? null
  }, [isPickup, pickupBranches, deliveryBranches, choice.branchId])

  const address = useMemo(() => {
    if (isPickup) return null
    return (
      addresses.find((item) => item.id === choice.addressId) ??
      (choice.addressId ? null : addresses.find((item) => item.isDefault) ?? null)
    )
  }, [isPickup, addresses, choice.addressId])

  // Picks the closest branch that delivers to a pinned spot. Returns the check.
  const checkDelivery = useCallback(async ({ latitude, longitude }) => {
    const check = await menuApi.deliveryCheck({ latitude, longitude })
    if (check?.deliverable && check.branchId) {
      setChoice((current) => ({ ...current, type: 'delivery', branchId: check.branchId }))
    }
    return check
  }, [])

  const chooseAddress = useCallback(
    (addressId) => {
      setChoice((current) => ({ ...current, type: 'delivery', addressId }))
      const picked = addresses.find((item) => item.id === addressId)
      if (picked?.latitude != null && picked?.longitude != null) {
        setCoords({ latitude: picked.latitude, longitude: picked.longitude })
        checkDelivery(picked).catch(() => {})
      }
    },
    [addresses, checkDelivery],
  )

  const closeModal = () => setActiveModal(null)

  const openAddressForm = (address = null, returnTo = 'deliver', extras = {}) => {
    setFormState({ address, returnTo, notice: extras.notice ?? null, coords: extras.coords ?? null })
    setActiveModal('address-form')
  }

  // Guest addresses live in this browser and are sent inline with the order.
  const saveAddress = async (fields, existing) => {
    if (!signedIn) {
      if (existing) {
        setGuestAddresses((list) => list.map((item) => (item.id === existing.id ? { ...item, ...fields } : item)))
        return existing.id
      }
      const id = `local-${uuid()}`
      setGuestAddresses((list) => [...list, { ...fields, id }])
      return id
    }

    const saved = existing ? await addressApi.update(existing.id, fields) : await addressApi.create(fields)
    accountAddresses.reload()
    return saved.id
  }

  const deleteAddress = async (id) => {
    if (signedIn) {
      await addressApi.remove(id)
      accountAddresses.reload()
    } else {
      setGuestAddresses((list) => list.filter((item) => item.id !== id))
    }
    if (choice.addressId === id) setChoice((current) => ({ ...current, addressId: null }))
  }

  // A new address becomes the delivery address straight away.
  const chooseAddressAfterSave = (id, fields) => {
    setChoice((current) => ({ ...current, type: 'delivery', addressId: id }))
    if (fields.latitude != null && fields.longitude != null) {
      setCoords({ latitude: fields.latitude, longitude: fields.longitude })
      checkDelivery(fields).catch(() => {})
    }
  }

  const describe = isPickup
    ? {
        type: 'pickup',
        label: 'Pickup from',
        value: branch ? `${branch.name}, ${branchAddress(branch)}` : 'Select a shop',
        instructions: '',
      }
    : {
        type: 'delivery',
        label: 'Deliver to',
        value: address ? formatAddress(address) : 'Select your address',
        instructions: address?.instructions ?? '',
      }

  const value = {
    ...describe,
    fulfilment: choice,
    branch,
    branches,
    branchesLoading: branchesRequest.loading,
    branchesError: branchesRequest.error,
    reloadBranches: branchesRequest.reload,
    deliveryBranches,
    pickupBranches,
    address,
    addresses,
    addressesLoading: accountAddresses.loading,
    coords,
    setDeliveryBranch: (branchId) => setChoice((current) => ({ ...current, type: 'delivery', branchId })),
    openLocationPicker: (tab = null) => {
      branchesRequest.reload()
      setPickerTab(tab)
      setActiveModal('deliver')
    },
    openAddressBook: () => setActiveModal('address-book'),
    openAddressForm: (address = null) => openAddressForm(address, null),
  }

  return (
    <LocationContext.Provider value={value}>
      {children}

      {activeModal === 'deliver' && (
        <DeliverModal
          initialTab={pickerTab ?? (isPickup ? 'pickup' : 'delivery')}
          addresses={addresses}
          selectedAddressId={address?.id}
          deliveryBranches={deliveryBranches}
          pickupBranches={pickupBranches}
          deliveryBranchId={!isPickup ? branch?.id : null}
          selectedShopId={isPickup ? branch?.id : choice.branchId}
          onSelectAddress={(addressId) => {
            chooseAddress(addressId)
            closeModal()
          }}
          onSelectDeliveryBranch={(branchId) => setChoice((current) => ({ ...current, type: 'delivery', branchId }))}
          onLocated={(located, check) => {
            setCoords(located)
            if (check?.deliverable) setChoice((current) => ({ ...current, type: 'delivery', branchId: check.branchId }))
            openAddressForm(null, 'deliver', {
              coords: located,
              notice: check?.deliverable
                ? `${check.branchName} delivers here${check.distanceKm != null ? ` (${check.distanceKm.toFixed(1)} km away)` : ''}. Add your street so the rider can find you.`
                : null,
            })
          }}
          checkDelivery={(located) => menuApi.deliveryCheck(located)}
          onSaveShop={(branchId) => {
            setChoice((current) => ({ ...current, type: 'pickup', branchId }))
            closeModal()
          }}
          onAddAddress={() => openAddressForm()}
          onEditAddress={(item) => openAddressForm(item)}
          onClose={closeModal}
        />
      )}

      {activeModal === 'address-book' && (
        <AddressBookModal
          addresses={addresses}
          loading={signedIn && accountAddresses.loading}
          selectedAddressId={!isPickup ? address?.id : null}
          onSelect={chooseAddress}
          onEdit={(item) => openAddressForm(item, 'address-book')}
          onAdd={() => openAddressForm(null, 'address-book')}
          onClose={closeModal}
        />
      )}

      {activeModal === 'address-form' && (
        <AddressFormModal
          address={formState.address}
          initialCoords={formState.coords}
          notice={formState.notice}
          canBeDefault={signedIn}
          onSubmit={async (fields) => {
            const id = await saveAddress(fields, formState.address)
            if (!formState.address) chooseAddressAfterSave(id, fields)
            setActiveModal(formState.returnTo)
          }}
          onDelete={async (id) => {
            await deleteAddress(id)
            setActiveModal(formState.returnTo)
          }}
          onClose={() => setActiveModal(formState.returnTo)}
        />
      )}
    </LocationContext.Provider>
  )
}

export default LocationProvider
