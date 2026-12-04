import ModalImage from '../modals/ModalImage'
import { formatPrice } from '../../lib/format'
import qrCode from '../../assets/app-promo/qr-code.png'
import appMockup from '../../assets/app-promo/app-mockup.png'
import { lineChoices, priceRows } from '../../lib/orderTotals'

// Figma "BG Glow" — two soft primary blobs drifting behind a status illustration.
export const StatusGlow = () => (
  <div className="status-glow" aria-hidden="true">
    <span className="status-glow-blob status-glow-blob--a" />
    <span className="status-glow-blob status-glow-blob--b" />
  </div>
)

// Illustration + title used by the order status card and the order modals.
export const StatusHero = ({ art, title, text, titleAs: Title = 'h2', artClassName = '' }) => (
  <div className="status-hero">
    <ModalImage name={art} className={`status-art ${artClassName}`} />
    <div className="status-copy">
      <Title className="status-title">{title}</Title>
      {text && <p className="status-text">{text}</p>}
    </div>
  </div>
)

// Lines of a quote or an order: `{ productName, quantity, lineTotal, sizeName, addons, note }`.
export const OrderLines = ({ lines }) =>
  lines.map((line, index) => {
    const choices = lineChoices(line)
    return (
      <div key={line.id ?? `${line.productId}-${index}`} className="order-row order-row--line">
        <span className="min-w-0">
          {line.quantity}x {line.productName}
          {choices && <span className="order-row-detail">{choices}</span>}
          {line.note && <span className="order-row-detail">“{line.note}”</span>}
        </span>
        <span>{formatPrice(line.lineTotal)}</span>
      </div>
    )
  })

export const PriceRows = ({ rows }) =>
  rows.map(({ label, value, tone }) => (
    <div key={label} className={`order-row ${tone ? `order-row--${tone}` : ''}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  ))

// The part paid from the wallet and what is left for cash or card.
export const WalletRows = ({ totals }) =>
  totals?.walletApplied > 0 ? (
    <>
      <div className="order-row order-row--saving">
        <span>Paid from wallet</span>
        <span>-{formatPrice(totals.walletApplied)}</span>
      </div>
      <div className="order-row">
        <span>Left to pay</span>
        <span>{formatPrice(totals.amountDue)}</span>
      </div>
    </>
  ) : null

export const InfoCard = ({ title, children, action }) => (
  <div className="order-card">
    <div className="order-card-head">
      <p className="order-card-title">{title}</p>
      {action}
    </div>
    <div className="order-card-text">{children}</div>
  </div>
)

// An order's lines, price breakdown and total.
export const OrderItemsCard = ({ order, title = 'Your order', note }) => (
  <div className="order-card">
    <p className="order-card-title">{title}</p>
    <OrderLines lines={order.items ?? []} />
    <hr className="order-divider" />
    <PriceRows rows={priceRows(order)} />
    <hr className="order-divider" />
    <div className="order-row">
      <span>Total</span>
      <span>
        {formatPrice(order.total)}
        {note && ` (${note})`}
      </span>
    </div>
    <WalletRows totals={order} />
  </div>
)

// Figma node 1:3452 — compact app download card.
export const AppPromoCard = () => (
  <aside className="promo-card" aria-label="Get the app">
    <div className="promo-card-content">
      <div className="promo-card-copy">
        <h2 className="promo-card-title">Get 20% OFF on the app</h2>
        <p className="promo-card-text">
          Save more with every order — download now and enjoy free delivery on your first 3 orders.
        </p>
      </div>

      <div className="promo-card-qr-row">
        <img src={qrCode} alt="QR code to download the app" className="promo-card-qr" />
        <p className="promo-card-qr-label">Scan to download!</p>
      </div>
    </div>

    <img src={appMockup} alt="" className="promo-card-mockup" />
  </aside>
)
