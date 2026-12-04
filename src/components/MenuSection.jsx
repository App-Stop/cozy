import ProductCard from './ProductCard'

// Figma node 1:263 — heading and product grid for the selected menu tab (or
// the search results).
const MenuSection = ({ id, title, description, products, emptyText }) => (
  <div className="menu-section" role="tabpanel" aria-labelledby={id ? `menu-tab-${id}` : undefined}>
    <div className="flex flex-col gap-2">
      <h2 className="menu-section-title">{title}</h2>
      {description && <p className="menu-section-description">{description}</p>}
    </div>

    {products.length > 0 ? (
      <div className="menu-grid">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    ) : (
      <p className="menu-empty">{emptyText}</p>
    )}
  </div>
)

export default MenuSection
