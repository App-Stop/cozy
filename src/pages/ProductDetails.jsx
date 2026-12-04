import { useState } from 'react'
import { AlertCircle, Check, Egg, Fish, Milk, Minus, Nut, Shell, Sprout, Wheat } from 'lucide-react'
import Breadcrumb from '../components/Breadcrumb'
import ProductCard from '../components/ProductCard'
import ProductImage from '../components/ProductImage'
import AppPromo from '../components/AppPromo'
import BakedSection from '../components/BakedSection'
import { MAX_QUANTITY, useCart } from '../context/cart'
import { useMenu, needsOptions } from '../context/menu'
import { useFavourites } from '../context/favourites'
import { useFulfilment } from '../context/location'
import { menuApi } from '../services/endpoints'
import { useRequest } from '../hooks/useRequest'
import { formatPrice } from '../lib/format'
import { productPath } from '../hooks/useHashRoute'
import fireIcon from '../assets/product-card/fire.svg'
import starIcon from '../assets/product-card/star.svg'
import favouriteIcon from '../assets/product-card/favourite.svg'
import plusIcon from '../assets/cart/plus.svg'
import plusRoundIcon from '../assets/cart/plus-round.svg'
import './productDetails.css'

// Figma node 1:2684 — each allergen is a tinted circle with its icon and label.
const ALLERGENS = {
  gluten: { label: 'Gluten', Icon: Wheat, color: '#FAEAE4' },
  wheat: { label: 'Wheat', Icon: Wheat, color: '#FAEAE4' },
  eggs: { label: 'Eggs', Icon: Egg, color: '#FAF7E4' },
  egg: { label: 'Eggs', Icon: Egg, color: '#FAF7E4' },
  milk: { label: 'Milk', Icon: Milk, color: '#F2F2F2' },
  dairy: { label: 'Dairy', Icon: Milk, color: '#F2F2F2' },
  nuts: { label: 'Nuts', Icon: Nut, color: '#F3EDE6' },
  peanuts: { label: 'Peanuts', Icon: Nut, color: '#F3EDE6' },
  soy: { label: 'Soy', Icon: Sprout, color: '#EEF5E6' },
  sesame: { label: 'Sesame', Icon: Sprout, color: '#F5F0E1' },
  fish: { label: 'Fish', Icon: Fish, color: '#E6F0F5' },
  shellfish: { label: 'Shellfish', Icon: Shell, color: '#F5E9E6' },
}

const allergenInfo = (key) =>
  ALLERGENS[key.toLowerCase()] ?? {
    label: key.charAt(0).toUpperCase() + key.slice(1),
    Icon: AlertCircle,
    color: '#F2F2F2',
  }

// "Optional", "Pick 1", "Pick up to 2", "Pick 1 to 3", "Pick at least 1".
const ruleLabel = ({ minSelect, maxSelect }) => {
  if (minSelect === 0) return maxSelect == null ? 'Optional' : `Optional · up to ${maxSelect}`
  if (maxSelect === minSelect) return `Pick ${minSelect}`
  if (maxSelect == null) return `Pick at least ${minSelect}`
  return `Pick ${minSelect} to ${maxSelect}`
}

const FrequentlyBought = ({ excludeId }) => {
  const { quote, addItem } = useCart()
  const { getProduct } = useMenu()
  const suggestions = (quote?.suggestions ?? []).filter((item) => item.id !== excludeId)

  if (suggestions.length === 0) return null

  const add = (suggestion) => {
    if (needsOptions(getProduct(suggestion.id))) window.location.assign(productPath(suggestion.id))
    else addItem({ productId: suggestion.id })
  }

  return (
    <div className="pd-block">
      <h2 className="pd-block-title">Frequently bought together</h2>
      <div className="pd-extras">
        {suggestions.map((suggestion) => (
          <div key={suggestion.id} className="pd-extra">
            <div className="pd-extra-info">
              <ProductImage src={suggestion.photoThumbUrl ?? suggestion.photoUrl} className="pd-extra-image" />
              <span className="pd-extra-name">{suggestion.name}</span>
              <span className="pd-extra-price">+{formatPrice(suggestion.price)}</span>
            </div>
            <button
              type="button"
              className="pd-round-btn"
              aria-label={`Add ${suggestion.name} to cart`}
              onClick={() => add(suggestion)}
            >
              <img src={plusRoundIcon} alt="" />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

const SizePicker = ({ sizes, value, onChange }) => (
  <div className="pd-block">
    <h2 className="pd-block-title">
      Size <span className="pd-rule">Required</span>
    </h2>
    <div className="chip-group" role="radiogroup" aria-label="Size">
      {sizes.map((size) => (
        <button
          key={size.id}
          type="button"
          role="radio"
          aria-checked={value === size.id}
          className="chip chip--price"
          onClick={() => onChange(size.id)}
        >
          <span>{size.name}</span>
          <span className="chip-price">
            {formatPrice(size.price)}
            {size.compareAtPrice != null && <s>{formatPrice(size.compareAtPrice)}</s>}
          </span>
        </button>
      ))}
    </div>
  </div>
)

const AddonSet = ({ set, selected, onToggle, error }) => {
  const single = set.maxSelect === 1
  const full = set.maxSelect != null && selected.length >= set.maxSelect

  return (
    <div className="pd-block">
      <h2 className="pd-block-title">
        {set.name} <span className="pd-rule">{ruleLabel(set)}</span>
      </h2>
      <div className="pd-options" role={single ? 'radiogroup' : 'group'} aria-label={set.name}>
        {set.options.map((option) => {
          const checked = selected.includes(option.id)
          const disabled = !option.isAvailable || (!checked && full && !single)

          return (
            <button
              key={option.id}
              type="button"
              role={single ? 'radio' : 'checkbox'}
              aria-checked={checked}
              disabled={disabled}
              className={`pd-option ${single ? 'pd-option--radio' : ''}`}
              onClick={() => onToggle(set, option.id)}
            >
              <span className="pd-option-box" aria-hidden="true">
                {checked && !single && <Check strokeWidth={2.5} />}
              </span>
              <span className="pd-option-name">{option.name}</span>
              <span className="pd-option-price">
                {!option.isAvailable ? 'Sold out' : option.price ? `+${formatPrice(option.price)}` : 'Free'}
              </span>
            </button>
          )
        })}
      </div>
      {error && <p className="modal-error">{error}</p>}
    </div>
  )
}

const ProductSection = ({ title, products }) => {
  if (products.length === 0) return null

  return (
    <section className="pd-section page-container">
      <h2 className="menu-section-title">{title}</h2>
      <div className="menu-grid">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  )
}

const Missing = ({ text }) => (
  <div className="pd-missing page-container">
    <h1 className="menu-section-title">We couldn’t find that item</h1>
    {text && <p className="menu-empty">{text}</p>}
    <a href="#menu" className="hero-btn">
      Back to menu
    </a>
  </div>
)

// Figma node 1:2615 — product hero, options, related products, app promo and banner.
const ProductDetails = ({ productId, onOpenCategory }) => {
  const { addItem, openCart } = useCart()
  const { isFavourite, toggle } = useFavourites()
  const { categories, getProduct, loading: menuLoading } = useMenu()
  const { branch } = useFulfilment()
  const fromMenu = getProduct(productId)

  // Not in the loaded menu (another branch's, a link, a favourite): ask for it.
  const fetched = useRequest(() => menuApi.product(productId, branch?.id), [productId, branch?.id], {
    enabled: !fromMenu && !menuLoading,
  })
  const product = fromMenu ?? (fetched.data ? { ...fetched.data.product, categoryId: fetched.data.categoryId } : null)

  const [qty, setQty] = useState(1)
  const [sizeId, setSizeId] = useState(null)
  const [addons, setAddons] = useState({})
  const [note, setNote] = useState('')
  const [showErrors, setShowErrors] = useState(false)
  const [added, setAdded] = useState(false)

  if (!product) {
    if (menuLoading || fetched.loading) return <div className="pd-missing page-container" aria-busy="true" />
    return (
      <Missing
        text={
          fetched.error?.status === 404 && branch
            ? `It isn’t on the menu at ${branch.name} right now.`
            : fetched.error?.message
        }
      />
    )
  }

  const { id, name, photoUrl, unit, calories, rating, ratingCount, description, ingredients, allergens, sizes, addonSets } =
    product
  const size = sizes.find((item) => item.id === sizeId) ?? null
  const chosen = (set) => addons[set.id] ?? []
  const chosenOptions = addonSets.flatMap((set) => set.options.filter((option) => chosen(set).includes(option.id)))
  const basePrice = size?.price ?? product.price ?? product.priceFrom ?? 0
  const unitTotal = basePrice + chosenOptions.reduce((sum, option) => sum + option.price, 0)

  const setErrors = Object.fromEntries(
    addonSets
      .filter((set) => chosen(set).length < set.minSelect)
      .map((set) => [set.id, `Choose at least ${set.minSelect} from ${set.name}`]),
  )
  const sizeMissing = sizes.length > 0 && !size
  const valid = !sizeMissing && Object.keys(setErrors).length === 0

  const toggleOption = (set, optionId) =>
    setAddons((current) => {
      const list = current[set.id] ?? []
      if (set.maxSelect === 1) return { ...current, [set.id]: list.includes(optionId) && set.minSelect === 0 ? [] : [optionId] }
      if (list.includes(optionId)) return { ...current, [set.id]: list.filter((item) => item !== optionId) }
      if (set.maxSelect != null && list.length >= set.maxSelect) return current
      return { ...current, [set.id]: [...list, optionId] }
    })

  const handleAdd = () => {
    if (!valid) {
      setShowErrors(true)
      return
    }
    addItem({
      productId: id,
      sizeId: size?.id ?? null,
      addonOptionIds: chosenOptions.map((option) => option.id),
      quantity: qty,
      note: note.trim() || null,
    })
    setQty(1)
    setNote('')
    setShowErrors(false)
    setAdded(true)
    setTimeout(() => setAdded(false), 1500)
  }

  const category = categories.find((item) => item.id === product.categoryId)
  const catalogue = categories.flatMap((item) => item.products).filter((item) => item.id !== id)
  const similar = catalogue.filter((item) => category?.products.some((entry) => entry.id === item.id)).slice(0, 8)
  const others = catalogue.filter((item) => !similar.includes(item)).slice(0, 8)

  return (
    <div className="product-details">
      <Breadcrumb
        items={[
          { label: 'Home', href: '#' },
          ...(category ? [{ label: category.name, href: '#menu', onClick: () => onOpenCategory?.(category.id) }] : []),
          { label: name },
        ]}
      />

      <section className="pd-hero page-container">
        <ProductImage src={photoUrl} alt={name} className="pd-image" loading="eager" />

        <div className="pd-info">
          <div className="pd-heading">
            <h1 className="pd-title">{name}</h1>
            {description && <p className="pd-description">{description}</p>}
          </div>

          {(calories != null || rating != null || product.prepMinutes) && (
            <div className="pd-chips">
              {calories != null && (
                <span className="pd-chip pd-chip--calories">
                  <img src={fireIcon} alt="" />
                  {calories}kCal
                </span>
              )}
              {rating != null && (
                <span className="pd-chip pd-chip--rating">
                  <img src={starIcon} alt="" />
                  {rating}
                  {ratingCount > 0 && <span className="pd-chip-muted">({ratingCount})</span>}
                </span>
              )}
              {product.prepMinutes ? <span className="pd-chip">{product.prepMinutes} min to make</span> : null}
            </div>
          )}

          {sizes.length > 0 && <SizePicker sizes={sizes} value={sizeId} onChange={setSizeId} />}
          {showErrors && sizeMissing && <p className="modal-error -mt-4">Choose a size for {name}</p>}

          {addonSets.map((set) => (
            <AddonSet
              key={set.id}
              set={set}
              selected={chosen(set)}
              onToggle={toggleOption}
              error={showErrors ? setErrors[set.id] : null}
            />
          ))}

          <label className="pd-block pd-note">
            <span className="pd-block-title">
              Note for the bakery <span className="pd-rule">Optional</span>
            </span>
            <textarea
              rows={2}
              maxLength={200}
              placeholder="e.g. Cut in 8, write “Happy birthday Sara”"
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>

          <div className="pd-purchase">
            <div className="pd-price-row">
              <p className="pd-price">
                {sizes.length > 0 && !size && <span className="pd-unit">from </span>}
                {formatPrice(unitTotal * qty)}
                {!sizes.length && unit && qty === 1 && <span className="pd-unit">/{unit}</span>}
                {product.compareAtPrice != null && !sizes.length && (
                  <s className="pd-compare">{formatPrice(product.compareAtPrice * qty)}</s>
                )}
              </p>

              <div className="pd-stepper">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={qty <= 1}
                  onClick={() => setQty((value) => Math.max(1, value - 1))}
                >
                  <Minus size={20} strokeWidth={1.5} color="#111111" />
                </button>
                <span className="pd-stepper-count" aria-live="polite">
                  {qty}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={qty >= MAX_QUANTITY}
                  onClick={() => setQty((value) => Math.min(MAX_QUANTITY, value + 1))}
                >
                  <img src={plusIcon} alt="" />
                </button>
              </div>
            </div>

            <div className="pd-actions">
              <button type="button" className="pd-add" onClick={handleAdd}>
                {added ? 'Added to cart ✓' : 'Add to cart'}
              </button>
              <button
                type="button"
                className="pd-fav"
                aria-label={`Save ${name} to favourites`}
                aria-pressed={isFavourite(id)}
                onClick={() => toggle(product)}
              >
                <img src={favouriteIcon} alt="" />
              </button>
            </div>
            {added && (
              <button type="button" className="auth-link self-start" onClick={openCart}>
                View cart
              </button>
            )}
          </div>

          <FrequentlyBought excludeId={id} />

          {ingredients?.length > 0 && (
            <div className="pd-block">
              <h2 className="pd-block-title">Ingredients</h2>
              <ul className="pd-ingredients">
                {ingredients.map((ingredient) => (
                  <li key={ingredient}>{ingredient}</li>
                ))}
              </ul>
            </div>
          )}

          {allergens?.length > 0 && (
            <div className="pd-block">
              <h2 className="pd-block-title">Allergens</h2>
              <ul className="pd-allergens">
                {allergens.map((key) => {
                  const { label, Icon, color } = allergenInfo(key)
                  return (
                    <li key={key} className="pd-allergen" style={{ backgroundColor: color }}>
                      <Icon className="pd-allergen-icon" size={32} strokeWidth={1.5} aria-hidden="true" />
                      {label}
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </div>
      </section>

      <ProductSection title="More like this" products={similar} />
      <AppPromo />
      <ProductSection title="You may also want to try" products={others} />
      <BakedSection />
    </div>
  )
}

export default ProductDetails
