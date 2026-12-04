import Modal from '../modals/Modal'
import ModalImage from '../modals/ModalImage'
import { describePayment } from '../../data/orders'
import { formatPrice } from '../../lib/format'

const CARD_BRANDS = ['card-mastercard', 'card-visa', 'card-amex']

// Figma node 1:8424 — the ways to pay this bakery accepts for this basket
// (the quote's `paymentMethods`). Card details are entered on Stripe's own
// form after the order is placed, never here.
const PaymentPicker = ({ methods, value, amountDue, cardMinimum, pickup, onChange, onClose }) => (
  <Modal title="Payment Method" onClose={onClose}>
    <div className="pay-options" role="radiogroup" aria-label="Payment method">
      {methods.map((method) => {
        const info = describePayment(method, amountDue, { pickup })
        const tooSmall = method === 'card' && cardMinimum != null && amountDue < cardMinimum

        return (
          <button
            key={method}
            type="button"
            role="radio"
            aria-checked={value === method}
            disabled={tooSmall}
            className="pay-option"
            onClick={() => {
              onChange(method)
              onClose()
            }}
          >
            <ModalImage name={info.icon} className="pay-option-icon" />
            <span className="payment-text">
              <span className="payment-title">{info.title}</span>
              {method === 'card' ? (
                <>
                  <span className="pay-brands">
                    {CARD_BRANDS.map((brand) => (
                      <ModalImage key={brand} name={brand} className="pay-brand" />
                    ))}
                  </span>
                  {tooSmall && (
                    <span className="payment-detail">Cards need a total of at least {formatPrice(cardMinimum)}</span>
                  )}
                </>
              ) : (
                <span className="payment-detail">{info.detail}</span>
              )}
            </span>
            <span className="checkout-radio" aria-hidden="true" />
          </button>
        )
      })}
      {methods.length === 0 && <p className="modal-hint">This bakery is not taking payments online yet.</p>}
    </div>
  </Modal>
)

export default PaymentPicker
