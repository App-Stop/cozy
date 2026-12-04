import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { supportApi } from '../../services/endpoints'
import { formatDateTime, orderStatusLabel, plural } from '../../lib/format'
import {
  BadgePercent,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleQuestionMark,
  CircleUserRound,
  CreditCard,
  ImagePlus,
  Receipt,
  Search,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  UserPen,
  X,
} from 'lucide-react'

// Figma names its glyphs after the Hugeicons set; these are the lucide matches.
const MENU_ICONS = {
  invoice: Receipt,
  payment: CreditCard,
  'user-edit': UserPen,
  'user-circle': CircleUserRound,
  security: ShieldCheck,
  discount: BadgePercent,
  help: CircleQuestionMark,
}

export const HelpIconButton = ({ icon: Icon, label, onClick }) => (
  <button type="button" className="help-icon-btn" aria-label={label} onClick={onClick}>
    <Icon strokeWidth={1.5} />
  </button>
)

// The home screen has no back button, so the title slot is left empty there.
export const HelpHeader = ({ title, onBack, onClose, closeIcon = X, closeLabel = 'Close help centre' }) => (
  <div className="help-header">
    {onBack ? (
      <HelpIconButton icon={ChevronLeft} label="Back" onClick={onBack} />
    ) : (
      <span className="size-[50px] shrink-0" aria-hidden="true" />
    )}
    {title && <h2 className="help-header-title">{title}</h2>}
    {!title && <span className="flex-1" aria-hidden="true" />}
    <HelpIconButton icon={closeIcon} label={closeLabel} onClick={onClose} />
  </div>
)

export const HelpSearch = ({ placeholder, value, onChange }) => (
  <label className="help-search">
    <Search strokeWidth={1.5} />
    <input
      type="search"
      placeholder={placeholder}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  </label>
)

export const HelpListItem = ({ icon, label, onClick }) => {
  const Icon = MENU_ICONS[icon]

  return (
    <button type="button" className="help-item" onClick={onClick}>
      <span className="help-item-label">
        {Icon && <Icon strokeWidth={1.5} />}
        {label}
      </span>
      <ChevronRight className="help-item-caret" strokeWidth={1.5} />
    </button>
  )
}

const OrderBits = ({ order }) => (
  <>
    <span className="help-order-top">
      <span className="help-order-id">Order #{order.number}</span>
      <span className="help-badge">{orderStatusLabel(order.status, order.fulfilment)}</span>
    </span>
    <span className="help-order-meta">
      <span>{formatDateTime(order.placedAt)}</span>
      <span>{plural(order.itemCount, 'item')}</span>
    </span>
  </>
)

// One order from GET /orders.
export const HelpOrderCard = ({ order, onClick }) => (
  <button type="button" className="help-order-card" onClick={onClick}>
    <OrderBits order={order} />
  </button>
)

// Repeated at the top of every order-scoped screen.
export const HelpOrderSummary = ({ order }) => (
  <div className="help-order-summary">
    <OrderBits order={order} />
  </div>
)

// Questions from GET /help/faqs. The first starts open, matching the designs;
// `onOpenChange` reports the open question so the vote below can follow it.
export const HelpAccordion = ({ faqs, onOpenChange }) => {
  const [openIndex, setOpenIndex] = useState(0)
  const baseId = useId()

  const toggle = (index) => {
    const next = openIndex === index ? -1 : index
    setOpenIndex(next)
    onOpenChange?.(faqs[next] ?? null)
  }

  return (
    <div className="help-faqs">
      {faqs.map((faq, index) => {
        const open = openIndex === index
        const panelId = `${baseId}-${index}`

        return (
          <div className="help-faq" key={faq.id}>
            <button
              type="button"
              className="help-faq-trigger"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => toggle(index)}
            >
              {faq.question}
              <ChevronDown className="help-faq-caret" strokeWidth={1.5} />
            </button>
            {open && (
              <p id={panelId} className="help-faq-answer">
                {faq.answer}
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}

export const HelpField = ({ label, value, placeholder, textarea = false, onChange }) => (
  <label className="help-field">
    <span className="help-field-label">{label}</span>
    {textarea ? (
      <textarea
        rows={1}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    ) : (
      <input
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    )}
  </label>
)

export const HelpImageUpload = ({ file, onChange }) => {
  const inputRef = useRef(null)

  // Built once per file rather than on every render, so the URL can be revoked.
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])

  return (
    <div className="help-upload">
      <div className="help-upload-preview">
        {preview ? <img src={preview} alt={file.name} /> : <ImagePlus strokeWidth={1.5} />}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => onChange(event.target.files?.[0] ?? null)}
      />
      <button type="button" className="help-upload-btn" onClick={() => inputRef.current.click()}>
        {file ? 'Replace image' : 'Upload an image'}
      </button>
    </div>
  )
}

// Grey "Was this helpful?" block: one vote per question (POST /help/faqs/:id/vote).
// Voting again replaces the first answer. Hidden when there is no question to vote on.
export const HelpFeedback = ({ faqId }) => {
  const [vote, setVote] = useState(null)
  const [note, setNote] = useState('')
  const [state, setState] = useState({ sentFor: null, busy: false, error: '' })

  if (!faqId) return null

  if (state.sentFor === faqId) {
    return (
      <div className="help-feedback">
        <p className="help-feedback-sent">Thanks — your feedback helps us improve.</p>
      </div>
    )
  }

  const submit = async (event) => {
    event.preventDefault()
    setState({ sentFor: null, busy: true, error: '' })
    try {
      await supportApi.vote(faqId, { helpful: vote === 'up', comment: note })
      setState({ sentFor: faqId, busy: false, error: '' })
      setVote(null)
      setNote('')
    } catch (caught) {
      setState({ sentFor: null, busy: false, error: caught.message })
    }
  }

  return (
    <form className="help-feedback" onSubmit={submit}>
      <div className="help-feedback-row">
        <p className="help-feedback-title">Was this helpful?</p>
        <div className="help-feedback-votes">
          <button
            type="button"
            className="help-vote"
            aria-label="Not helpful"
            aria-pressed={vote === 'down'}
            onClick={() => setVote(vote === 'down' ? null : 'down')}
          >
            <ThumbsDown strokeWidth={1.5} />
          </button>
          <button
            type="button"
            className="help-vote"
            aria-label="Helpful"
            aria-pressed={vote === 'up'}
            onClick={() => setVote(vote === 'up' ? null : 'up')}
          >
            <ThumbsUp strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <HelpField
        label="Feedback (optional)"
        placeholder="Solved my problem"
        value={note}
        textarea
        onChange={setNote}
      />

      {state.error && <p className="modal-error">{state.error}</p>}

      <button type="submit" className="help-btn help-btn-primary" disabled={!vote || state.busy}>
        {state.busy ? 'Sending…' : 'Submit'}
      </button>
    </form>
  )
}

// Sticky bottom call to action on the article screens.
export const HelpChatFooter = ({ onStartChat, phone, email }) => (
  <div className="help-footer">
    <p className="help-footer-note">Didn’t resolve your issue?</p>
    {onStartChat && (
      <button type="button" className="help-btn help-btn-primary" onClick={onStartChat}>
        Start chat with support team
      </button>
    )}
    {(phone || email) && (
      <p className="help-footer-contact">
        {phone && <a href={`tel:${phone}`}>{phone}</a>}
        {phone && email && ' · '}
        {email && <a href={`mailto:${email}`}>{email}</a>}
      </p>
    )}
  </div>
)
