import { useEffect, useState } from 'react'
import MainLayout from './layouts/MainLayout'
import Hero from './components/Hero'
import MenuTabs from './components/MenuTabs'
import MenuSection from './components/MenuSection'
import BakedSection from './components/BakedSection'
import AppPromo from './components/AppPromo'
import ProductDetails from './pages/ProductDetails'
import Checkout from './pages/Checkout'
import Tracking from './pages/Tracking'
import Profile from './pages/Profile'
import { useMenu } from './context/menu'
import { useHashRoute } from './hooks/useHashRoute'

const MenuSkeleton = () => (
  <div className="menu-grid" aria-busy="true" aria-label="Loading the menu">
    {Array.from({ length: 4 }, (_, index) => (
      <div key={index} className="product-card product-card--skeleton" />
    ))}
  </div>
)

const HomeMenu = ({ category, onCategoryChange }) => {
  const { categories, loading, error, reload, branchName, query, setQuery, searchResults } = useMenu()

  if (searchResults) {
    return (
      <section id="menu" className="page-container">
        <div className="menu-search-head">
          <p className="menu-search-count">
            {searchResults.length} {searchResults.length === 1 ? 'result' : 'results'} for “{query.trim()}”
          </p>
          <button type="button" className="cart-chip" onClick={() => setQuery('')}>
            Clear search
          </button>
        </div>
        <MenuSection
          title="Search results"
          products={searchResults}
          emptyText="Nothing matches that. Try another word, or browse the menu."
        />
      </section>
    )
  }

  if (loading) {
    return (
      <section id="menu" className="page-container menu-section">
        <MenuSkeleton />
      </section>
    )
  }

  if (error && categories.length === 0) {
    return (
      <section id="menu" className="page-container menu-section menu-state">
        <h2 className="menu-section-title">We couldn’t load the menu</h2>
        <p className="menu-empty">{error.message}</p>
        <button type="button" className="hero-btn" onClick={reload}>
          Try again
        </button>
      </section>
    )
  }

  if (categories.length === 0) {
    return (
      <section id="menu" className="page-container menu-section menu-state">
        <h2 className="menu-section-title">The menu is on its way</h2>
        <p className="menu-empty">
          {branchName ? `${branchName} has nothing on the menu right now.` : 'Nothing is on the menu yet.'} Check
          back soon.
        </p>
      </section>
    )
  }

  const active = categories.find(({ id }) => id === category) ?? categories[0]

  return (
    <section id="menu" className="page-container">
      <MenuTabs categories={categories} activeId={active.id} onChange={onCategoryChange} />
      <MenuSection
        id={active.id}
        title={active.name}
        description={active.description}
        products={active.products}
        emptyText={`Fresh ${active.name.toLowerCase()} are coming soon.`}
      />
    </section>
  )
}

const App = () => {
  const [category, setCategory] = useState(null)
  const { page, productId, orderId, section } = useHashRoute()

  // Switching pages replaces the content, so jump to the top — or to the
  // in-page anchor (e.g. `#menu`) once the home page has rendered it.
  useEffect(() => {
    const anchor =
      page === 'home' && window.location.hash.length > 1 ? document.getElementById(window.location.hash.slice(1)) : null

    if (anchor) anchor.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [page, productId, orderId, section])

  return (
    <MainLayout>
      {page === 'product' && <ProductDetails key={productId} productId={productId} onOpenCategory={setCategory} />}

      {page === 'checkout' && <Checkout />}

      {page === 'tracking' && <Tracking key={orderId} orderId={orderId} />}

      {page === 'profile' && <Profile key={section} section={section} />}

      {page === 'home' && (
        <>
          <Hero />
          <HomeMenu category={category} onCategoryChange={setCategory} />
          <AppPromo />
          <BakedSection />
        </>
      )}
    </MainLayout>
  )
}

export default App
