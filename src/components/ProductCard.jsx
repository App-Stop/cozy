import { useState } from 'react'
import ProductImage from './ProductImage'
import { useCart } from '../context/cart'
import { useFavourites } from '../context/favourites'
import { needsOptions } from '../context/menu'
import { formatPrice } from '../lib/format'
import { productPath } from '../hooks/useHashRoute'
import fireIcon from '../assets/product-card/fire.svg'
import starIcon from '../assets/product-card/star.svg'
import basketAddIcon from '../assets/product-card/basket-add.svg'
import favouriteIcon from '../assets/product-card/favourite.svg'

const compactCount = (count) => (count >= 1000 ? `${(count / 1000).toFixed(1).replace(/\.0$/, '')}k+` : count)

// Figma node 1:266 — the photo sits on a blurred copy of itself, which gives
// the soft, colour-matched glow behind each product. The name link stretches
// over the whole card so clicking anywhere opens the product page.
const ProductCard = ({ product }) => {
  const { addItem } = useCart()
  const { isFavourite, toggle } = useFavourites()
  const [added, setAdded] = useState(false)
  const { id, name, photoThumbUrl, photoUrl, price, priceFrom, compareAtPrice, sizes, unit, calories, rating, ratingCount, isNew } =
    product
  const image = photoThumbUrl ?? photoUrl
  const hasSizes = sizes?.length > 0

  // Products with sizes or required extras are chosen on their page.
  const handleAdd = () => {
    if (needsOptions(product)) {
      window.location.assign(productPath(id))
      return
    }
    addItem({ productId: id })
    setAdded(true)
    setTimeout(() => setAdded(false), 1200)
  }

  return (
    <article className="product-card">
      <ProductImage src={image} className="product-card-glow" />
      <ProductImage src={image} className="product-card-image" />

      <div className="product-card-body">
        <div className="product-card-info">
          <h3 className="product-card-name">
            <a href={productPath(id)} className="product-card-link">
              {name}
            </a>
          </h3>

          <p className="product-card-price">
            {hasSizes && <span className="product-card-unit">from </span>}
            {formatPrice(price ?? priceFrom ?? 0)}
            {!hasSizes && unit && <span className="product-card-unit">/{unit}</span>}
            {compareAtPrice != null && <s className="product-card-compare">{formatPrice(compareAtPrice)}</s>}
          </p>

          <div className="product-card-meta">
            {calories != null && (
              <span className="product-card-stat">
                <img src={fireIcon} alt="" />
                {calories}kCal
              </span>
            )}
            {rating != null && (
              <span className="product-card-stat">
                <img src={starIcon} alt="" />
                {rating}
                {ratingCount > 0 && <span className="product-card-reviews">({compactCount(ratingCount)})</span>}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          className="product-card-add"
          aria-label={needsOptions(product) ? `Choose options for ${name}` : `Add ${name} to cart`}
          onClick={handleAdd}
        >
          <img src={basketAddIcon} alt="" />
          {added ? 'Added' : needsOptions(product) ? 'Choose' : 'Add to cart'}
        </button>
      </div>

      {isNew && <span className="product-card-tag">NEW</span>}

      <button
        type="button"
        className="product-card-fav"
        aria-label={`Save ${name} to favourites`}
        aria-pressed={isFavourite(id)}
        onClick={() => toggle(product)}
      >
        <img src={favouriteIcon} alt="" />
      </button>
    </article>
  )
}

export default ProductCard
