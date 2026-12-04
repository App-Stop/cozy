import croissant from '../assets/menu/croissant.svg'
import cake from '../assets/menu/cake.svg'
import coffee from '../assets/menu/coffee.svg'
import bread from '../assets/menu/bread.svg'
import cupcake from '../assets/menu/cupcake.svg'
import cookie from '../assets/menu/cookie.svg'
import donut from '../assets/menu/donut.svg'

// A category the owner gave no icon gets the closest built-in one by name.
const FALLBACK_ICONS = [
  [/croissant|pastr|viennois/i, croissant],
  [/cupcake|muffin/i, cupcake],
  [/cake|gateau/i, cake],
  [/coffee|tea|drink|beverage/i, coffee],
  [/bread|loaf|sourdough|bun/i, bread],
  [/cookie|biscuit|brownie/i, cookie],
  [/donut|doughnut/i, donut],
]

const categoryIcon = (category) =>
  category.iconUrl ?? FALLBACK_ICONS.find(([pattern]) => pattern.test(category.name))?.[1] ?? croissant

// Figma node 1:198 — category tabs shown below the hero.
const MenuTabs = ({ categories, activeId, onChange }) => (
  <div className="menu-tabs" role="tablist" aria-label="Menu categories">
    {categories.map((category) => (
      <button
        key={category.id}
        type="button"
        role="tab"
        id={`menu-tab-${category.id}`}
        aria-selected={category.id === activeId}
        className="menu-tab"
        onClick={() => onChange?.(category.id)}
      >
        <span className="menu-tab-label">
          {/* Icon is masked so it takes the tab's text colour. */}
          <span className="menu-tab-icon" style={{ '--icon': `url("${categoryIcon(category)}")` }} aria-hidden="true" />
          {category.name}
        </span>
        <span className="menu-tab-count">{category.products.length}</span>
      </button>
    ))}
  </div>
)

export default MenuTabs
