import ProductCard from '../../components/ProductCard'
import { ProfileError, ProfileHero, ProfileLoading } from '../../components/profile/ProfileParts'
import { useFavourites } from '../../context/favourites'

/* ---------- Favourites (Figma node 1:4902) ---------- */

const FavouritesSection = () => {
  const { products, loading, error, reload } = useFavourites()

  return (
    <>
      <ProfileHero>
        <h1 className="profile-hero-page-title">Favourites</h1>
      </ProfileHero>

      <div className="profile-body profile-container">
        {loading && products.length === 0 ? (
          <ProfileLoading />
        ) : error && products.length === 0 ? (
          <ProfileError error={error} onRetry={reload} />
        ) : products.length === 0 ? (
          <p className="profile-empty">Nothing saved yet — tap the heart on any product.</p>
        ) : (
          <div className="profile-grid">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </>
  )
}

export default FavouritesSection
