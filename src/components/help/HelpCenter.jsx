import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Coins, ImagePlus, Minimize2, Send, X } from 'lucide-react'
import {
  HelpAccordion,
  HelpChatFooter,
  HelpFeedback,
  HelpField,
  HelpHeader,
  HelpImageUpload,
  HelpListItem,
  HelpOrderCard,
  HelpOrderSummary,
  HelpSearch,
} from './HelpParts'
import { useDialog } from '../../hooks/useDialog'
import { useRequest } from '../../hooks/useRequest'
import { useAuth } from '../../context/auth'
import { useConfig } from '../../context/config'
import { ordersApi, pointsApi, supportApi } from '../../services/endpoints'
import { formatDateTime, formatTime } from '../../lib/format'
import { profilePath } from '../../hooks/useHashRoute'
import { FAQ_TITLES, HELP_MENU, TICKET_SCREENS, TICKET_TYPES, orderTopics } from '../../data/help'
import './help.css'

const CHAT_RETRY_MS = 3000
const TYPING_HIDE_MS = 6000
const TYPING_SEND_MS = 4000

// Shown in place of a screen that needs an account.
const SignInPrompt = ({ text }) => {
  const { openAuth } = useAuth()
  return (
    <div className="help-section">
      <p className="help-text">{text}</p>
      <button type="button" className="help-btn help-btn-primary" onClick={() => openAuth('login')}>
        Log in
      </button>
    </div>
  )
}

/* ---------- Screens ---------- */

const HomeScreen = ({ faqs, onOpen }) => {
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()

  const groups = HELP_MENU.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.label.toLowerCase().includes(term)),
  })).filter((group) => group.items.length > 0)

  // Typing also searches every question and answer.
  const matches = term
    ? (faqs ?? []).filter((faq) => `${faq.question} ${faq.answer}`.toLowerCase().includes(term))
    : []

  return (
    <div className="help-section">
      <h2 className="help-heading">Help Center</h2>
      <HelpSearch placeholder="Search help..." value={query} onChange={setQuery} />

      {groups.length === 0 && matches.length === 0 && <p className="help-empty">No help topics match “{query}”.</p>}

      {matches.length > 0 && (
        <div className="help-group">
          <h3 className="help-group-title">Questions</h3>
          {matches.slice(0, 8).map((faq) => (
            <HelpListItem key={faq.id} label={faq.question} onClick={() => onOpen({ screen: 'faq', topic: faq.topic, faqId: faq.id })} />
          ))}
        </div>
      )}

      {groups.map((group, index) => (
        <React.Fragment key={group.title}>
          {(index > 0 || matches.length > 0) && <hr className="help-divider" />}
          <div className="help-group">
            <h3 className="help-group-title">{group.title}</h3>
            {group.items.map((item) => (
              <HelpListItem
                key={item.id}
                icon={item.icon}
                label={item.label}
                onClick={() => onOpen({ screen: item.screen, topic: item.topic })}
              />
            ))}
          </div>
        </React.Fragment>
      ))}
    </div>
  )
}

const OrdersScreen = ({ onOpen }) => {
  const { signedIn } = useAuth()
  const [query, setQuery] = useState('')
  const orders = useRequest(() => ordersApi.list({ limit: 30 }), [], { enabled: signedIn })

  if (!signedIn) return <SignInPrompt text="Log in to get help with one of your orders." />

  const term = query.trim().replace(/^#/, '')
  const list = (orders.data?.data ?? []).filter((order) => String(order.number).includes(term))

  return (
    <div className="help-section">
      <h2 className="help-heading">Get help with your order</h2>
      <HelpSearch placeholder="Search by order number" value={query} onChange={setQuery} />

      {orders.loading && !orders.data && <p className="help-empty">Loading your orders…</p>}
      {orders.error && <p className="help-empty">{orders.error.message}</p>}
      {orders.data && list.length === 0 && (
        <p className="help-empty">{term ? `No order matches “${query}”.` : 'You have no orders yet.'}</p>
      )}

      <div className="help-orders">
        {list.map((order) => (
          <HelpOrderCard key={order.id} order={order} onClick={() => onOpen({ screen: 'order-topics', order })} />
        ))}
      </div>
    </div>
  )
}

const OrderTopicsScreen = ({ order, onOpen }) => {
  const { config, features } = useConfig()
  const topics = orderTopics({ pointsName: `${config.app_name ?? 'reward'} points`, points: features.points })

  return (
    <div className="help-section">
      <HelpOrderSummary order={order} />
      <div className="help-group">
        {topics.map((topic) => (
          <HelpListItem
            key={topic.id}
            label={topic.label}
            onClick={() => onOpen({ screen: topic.ticket ? 'ticket' : topic.id, type: topic.id, order })}
          />
        ))}
      </div>
    </div>
  )
}

// The bakery's refund policy from GET /config, with its own vote.
const RefundTimeScreen = ({ order }) => {
  const { config } = useConfig()
  return (
    <>
      <div className="help-section">
        <HelpOrderSummary order={order} />
        <p className="help-text">
          {config.refund_policy ??
            'A cancelled card order is refunded to the same card. Money paid from your wallet goes back to your wallet.'}
        </p>
      </div>
      <div className="flex-1" />
      <HelpFeedback faqId={config.refund_policy_faq_id} />
    </>
  )
}

// A request about one order: refund status, missing points or feedback.
const TicketScreen = ({ order, type, onOpen }) => {
  const screen = TICKET_SCREENS[type]
  const [message, setMessage] = useState('')
  const [image, setImage] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(null)

  if (sent) {
    return (
      <div className="help-section">
        <HelpOrderSummary order={order} />
        <p className="help-text">
          Thanks — your request is with the bakery. Their reply will show in My support requests.
        </p>
        <button type="button" className="help-btn help-btn-primary" onClick={() => onOpen({ screen: 'requests' })}>
          View my requests
        </button>
      </div>
    )
  }

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const imageId = image ? (await supportApi.uploadImage(image)).imageId : undefined
      setSent(await supportApi.createTicket({ orderId: order.id, type, message: message.trim(), imageId }))
    } catch (caught) {
      setError(caught.message)
      setBusy(false)
    }
  }

  return (
    <form className="help-section" onSubmit={submit}>
      <HelpOrderSummary order={order} />

      {screen.lines.map((line) => (
        <p className="help-text" key={line}>
          {line}
        </p>
      ))}

      <div className="flex flex-col gap-[10px]">
        <HelpField
          label="Explain the issue"
          placeholder={screen.placeholder}
          value={message}
          textarea
          onChange={(value) => setMessage(value.slice(0, 1000))}
        />
        <HelpImageUpload file={image} onChange={setImage} />
        <p className="help-hint">PNG, JPEG or WebP, up to 3 MB.</p>
      </div>

      {error && <p className="modal-error">{error}</p>}

      <button type="submit" className="help-btn help-btn-primary" disabled={!message.trim() || busy}>
        {busy ? 'Sending…' : 'Send to the bakery'}
      </button>
    </form>
  )
}

// The customer's requests and the bakery's one reply.
const RequestsScreen = ({ onOpen }) => {
  const { signedIn } = useAuth()
  const tickets = useRequest(() => supportApi.tickets({ limit: 30 }), [], { enabled: signedIn })

  if (!signedIn) return <SignInPrompt text="Log in to see your support requests." />

  const list = tickets.data?.data ?? []

  return (
    <div className="help-section">
      {tickets.loading && !tickets.data && <p className="help-empty">Loading…</p>}
      {tickets.error && <p className="help-empty">{tickets.error.message}</p>}
      {tickets.data && list.length === 0 && (
        <p className="help-empty">No requests yet. Pick an order under “Get help with my order” to ask about it.</p>
      )}
      <div className="help-orders">
        {list.map((ticket) => (
          <button
            key={ticket.id}
            type="button"
            className="help-order-card"
            onClick={() => onOpen({ screen: 'request', ticket })}
          >
            <span className="help-order-top">
              <span className="help-order-id">{TICKET_TYPES[ticket.type]}</span>
              <span className="help-badge">{ticket.status === 'open' ? 'Open' : 'Answered'}</span>
            </span>
            <span className="help-order-meta">
              <span>{ticket.order ? `Order #${ticket.order.number}` : ''}</span>
              <span>{formatDateTime(ticket.createdAt)}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

const RequestScreen = ({ ticket: summary }) => {
  const ticket = useRequest(() => supportApi.ticket(summary.id), [summary.id], { initialData: summary })
  const data = ticket.data

  return (
    <div className="help-section">
      <p className="help-text-muted">
        {data.order ? `Order #${data.order.number} · ` : ''}
        {formatDateTime(data.createdAt)}
      </p>
      <div className="help-chat-msg help-chat-msg--customer">
        <p className="help-chat-sent">{data.message}</p>
        {data.imageUrl && <img src={data.imageUrl} alt="Attached" className="help-chat-image" />}
      </div>
      {data.reply ? (
        <div className="help-chat-msg">
          <p className="help-chat-bubble">{data.reply}</p>
          <p className="help-chat-byline">
            <span className="help-chat-author">The bakery</span>
            <span className="help-chat-time">{formatDateTime(data.repliedAt)}</span>
          </p>
        </div>
      ) : (
        <p className="help-text-muted">No reply yet. The bakery answers each request once.</p>
      )}
    </div>
  )
}

const FaqScreen = ({ topic, faqs, faqsError, startFaqId, onStartChat }) => {
  const { signedIn } = useAuth()
  const { config, features } = useConfig()
  const list = useMemo(() => {
    const inTopic = (faqs ?? []).filter((faq) => faq.topic === topic)
    // A question picked from search opens first.
    const start = inTopic.findIndex((faq) => faq.id === startFaqId)
    return start > 0 ? [inTopic[start], ...inTopic.filter((_, index) => index !== start)] : inTopic
  }, [faqs, topic, startFaqId])
  const [openFaq, setOpenFaq] = useState(null)
  const activeFaq = openFaq === null ? list[0] : openFaq || null
  const showPoints = topic === 'rewards' && signedIn && features.points
  const points = useRequest(() => pointsApi.get({ limit: 1 }), [], { enabled: Boolean(showPoints) })

  return (
    <>
      {showPoints && (
        <>
          <div className="help-section">
            <h2 className="help-heading">Your points</h2>
            <div className="help-points">
              <div className="flex flex-col gap-1">
                <p className="help-points-value">
                  <span className="help-points-coin">
                    <Coins strokeWidth={1.5} />
                  </span>
                  {points.data?.balance ?? '—'}
                </p>
                <p className="help-points-label">{config.app_name ?? 'Reward'} Points</p>
              </div>
              <a className="help-points-view" href={profilePath('points')}>
                View
              </a>
            </div>
          </div>
          <hr className="help-divider" />
        </>
      )}

      <div className="help-section">
        {showPoints && <h2 className="help-heading">Get help</h2>}
        {!faqs && !faqsError && <p className="help-empty">Loading…</p>}
        {faqsError && <p className="help-empty">{faqsError.message}</p>}
        {faqs && list.length === 0 && <p className="help-empty">No questions here yet.</p>}
        {list.length > 0 && <HelpAccordion faqs={list} onOpenChange={(faq) => setOpenFaq(faq ?? false)} />}
      </div>

      <HelpFeedback key={activeFaq?.id} faqId={activeFaq?.id} />
      <div className="flex-1" />
      <HelpChatFooter
        onStartChat={features.live_chat === false ? null : onStartChat}
        phone={config.support_phone}
        email={config.support_email}
      />
    </>
  )
}

/* ---------- Live chat ---------- */

const mergeMessages = (list, incoming) => {
  const byId = new Map(list.map((message) => [message.id, message]))
  incoming.forEach((message) => byId.set(message.id, message))
  return [...byId.values()].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
}

const ChatMessage = ({ message, showByline }) => {
  const customer = message.sender === 'customer'
  return (
    <div className={`help-chat-msg ${customer ? 'help-chat-msg--customer' : ''}`}>
      {message.body && <p className={customer ? 'help-chat-sent' : 'help-chat-bubble'}>{message.body}</p>}
      {message.imageUrl && <img src={message.imageUrl} alt="Picture" className="help-chat-image" />}
      {showByline && (
        <p className="help-chat-byline">
          {!customer && <span className="help-chat-author">{message.senderName}</span>}
          <span className="help-chat-time">{formatTime(message.createdAt)}</span>
        </p>
      )}
    </div>
  )
}

const ChatScreen = () => {
  const { user, signedIn } = useAuth()
  const { config } = useConfig()
  const [messages, setMessages] = useState([])
  const [status, setStatus] = useState('loading') // 'loading' | 'ready' | 'error'
  const [live, setLive] = useState(false)
  const [staffTyping, setStaffTyping] = useState(false)
  const [draft, setDraft] = useState('')
  const [image, setImage] = useState(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const lastIdRef = useRef(null)
  const logRef = useRef(null)
  const fileRef = useRef(null)
  const typingSentRef = useRef(0)
  const typingTimerRef = useRef(null)

  const add = useCallback((incoming) => {
    if (!incoming.length) return
    setMessages((list) => {
      const next = mergeMessages(list, incoming)
      lastIdRef.current = next[next.length - 1]?.id ?? null
      return next
    })
  }, [])

  // Everything newer than what is shown; the whole conversation the first time.
  const catchUp = useCallback(async () => {
    const after = lastIdRef.current ?? undefined
    add(await supportApi.chat({ after }))
  }, [add])

  useEffect(() => {
    if (!signedIn) return undefined
    const controller = new AbortController()
    let stopped = false

    const showTyping = (typing) => {
      clearTimeout(typingTimerRef.current)
      setStaffTyping(typing)
      if (typing) typingTimerRef.current = setTimeout(() => setStaffTyping(false), TYPING_HIDE_MS)
    }

    const run = async () => {
      try {
        await catchUp()
        setStatus('ready')
      } catch {
        setStatus('error')
      }

      // Keep the stream open; when it drops, wait, catch up and open it again.
      while (!stopped) {
        try {
          await supportApi.stream({
            signal: controller.signal,
            onEvent: (name, data) => {
              if (name === 'ready') {
                setLive(true)
                catchUp().catch(() => {})
              } else if (name === 'message' && data?.id) {
                add([data])
                showTyping(false)
              } else if (name === 'typing') {
                showTyping(Boolean(data?.typing))
              }
            },
          })
        } catch {
          // Dropped or refused: try again below.
        }
        if (stopped) break
        setLive(false)
        await new Promise((resolve) => setTimeout(resolve, CHAT_RETRY_MS))
        if (stopped) break
        catchUp()
          .then(() => setStatus('ready'))
          .catch(() => {})
      }
    }

    run()
    return () => {
      stopped = true
      controller.abort()
      clearTimeout(typingTimerRef.current)
    }
  }, [signedIn, add, catchUp])

  // Newest message in view.
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages.length, staffTyping])

  // Tell the bakery the customer is writing, at most every few seconds.
  const handleDraft = (value) => {
    setDraft(value.slice(0, 1000))
    const now = Date.now()
    if (value && now - typingSentRef.current > TYPING_SEND_MS) {
      typingSentRef.current = now
      supportApi.typing(true).catch(() => {})
    }
  }

  const send = async (text) => {
    const body = text.trim()
    if ((!body && !image) || sending) return
    setSending(true)
    setError('')
    try {
      const imageId = image ? (await supportApi.uploadImage(image)).imageId : undefined
      const message = await supportApi.sendMessage({ body, imageId })
      add([message])
      setDraft('')
      setImage(null)
      typingSentRef.current = 0
      supportApi.typing(false).catch(() => {})
    } catch (caught) {
      setError(caught.message)
    } finally {
      setSending(false)
    }
  }

  if (!signedIn) {
    return (
      <div className="help-body">
        <SignInPrompt text="Log in to chat with the bakery." />
        {(config.support_phone || config.support_email) && (
          <HelpChatFooter phone={config.support_phone} email={config.support_email} />
        )}
      </div>
    )
  }

  const firstName = user?.name?.split(' ')[0]

  return (
    <div className="help-chat">
      <div ref={logRef} className="help-chat-log" aria-live="polite">
        <div className="help-chat-msg">
          <p className="help-chat-bubble">
            Hi{firstName ? ` ${firstName}` : ''}, thanks for reaching out to {config.app_name ?? 'us'}. How can we help
            you today?
          </p>
          <p className="help-chat-byline">
            <span className="help-chat-author">{config.app_name ?? 'Support'}</span>
            <span className="help-chat-time">{live ? 'Online' : 'Connecting…'}</span>
          </p>
        </div>

        {status === 'loading' && <p className="help-empty">Loading the conversation…</p>}
        {status === 'error' && <p className="help-empty">Couldn’t load earlier messages. Retrying…</p>}

        {messages.map((message, index) => (
          <ChatMessage
            key={message.id}
            message={message}
            showByline={messages[index + 1]?.sender !== message.sender}
          />
        ))}

        {staffTyping && (
          <div className="help-chat-msg">
            <p className="help-chat-bubble help-chat-typing" aria-label="Typing">
              <span />
              <span />
              <span />
            </p>
          </div>
        )}
      </div>

      {error && <p className="modal-error px-[30px]">{error}</p>}

      {image && (
        <div className="help-chat-attachment">
          <span>{image.name}</span>
          <button type="button" aria-label="Remove picture" onClick={() => setImage(null)}>
            <X strokeWidth={1.5} />
          </button>
        </div>
      )}

      <form
        className="help-chat-compose"
        onSubmit={(event) => {
          event.preventDefault()
          send(draft)
        }}
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(event) => {
            setImage(event.target.files?.[0] ?? null)
            event.target.value = ''
          }}
        />
        <button type="button" className="help-chat-attach" aria-label="Attach a picture" onClick={() => fileRef.current.click()}>
          <ImagePlus strokeWidth={1.5} />
        </button>
        <input
          type="text"
          placeholder="Type message..."
          aria-label="Message support"
          value={draft}
          onChange={(event) => handleDraft(event.target.value)}
          onBlur={() => typingSentRef.current && supportApi.typing(false).catch(() => {})}
        />
        <button type="submit" className="help-chat-send" aria-label="Send" disabled={(!draft.trim() && !image) || sending}>
          <Send strokeWidth={1.5} />
        </button>
      </form>
    </div>
  )
}

/* ---------- Drawer ---------- */

// `initialScreen` lets callers open straight into the support chat.
const HelpCenter = ({ initialScreen = 'home', onClose }) => {
  const { config } = useConfig()
  const [stack, setStack] = useState([{ screen: initialScreen }])
  const dialogRef = useDialog(onClose)
  const faqs = useRequest(() => supportApi.faqs(), [])

  const current = stack[stack.length - 1]
  const push = (entry) => setStack((list) => [...list, entry])
  const back = () => setStack((list) => list.slice(0, -1))
  const startChat = () => push({ screen: 'chat' })

  const handleBackdropMouseDown = (event) => {
    if (event.target === event.currentTarget) onClose()
  }

  let title = null
  let content

  switch (current.screen) {
    case 'home':
      content = <HomeScreen faqs={faqs.data} onOpen={push} />
      break
    case 'orders':
      title = 'Orders'
      content = <OrdersScreen onOpen={push} />
      break
    case 'order-topics':
      title = 'Orders'
      content = <OrderTopicsScreen order={current.order} onOpen={push} />
      break
    case 'refund-time':
      title = 'Refund turnaround time'
      content = <RefundTimeScreen order={current.order} />
      break
    case 'ticket':
      title = TICKET_SCREENS[current.type].title
      content = <TicketScreen order={current.order} type={current.type} onOpen={push} />
      break
    case 'requests':
      title = 'My support requests'
      content = <RequestsScreen onOpen={push} />
      break
    case 'request':
      title = TICKET_TYPES[current.ticket.type]
      content = <RequestScreen ticket={current.ticket} />
      break
    case 'faq':
      title = FAQ_TITLES[current.topic]
      content = (
        <FaqScreen
          topic={current.topic}
          faqs={faqs.data}
          faqsError={faqs.error}
          startFaqId={current.faqId}
          onStartChat={startChat}
        />
      )
      break
    default:
      title = `${config.app_name ?? ''} Support Chat`.trim()
      content = <ChatScreen />
  }

  const isChat = current.screen === 'chat'

  return createPortal(
    <div className="help-backdrop" onMouseDown={handleBackdropMouseDown}>
      <div
        ref={dialogRef}
        className="help-panel"
        role="dialog"
        aria-modal="true"
        aria-label={title ?? 'Help Center'}
        tabIndex={-1}
      >
        <HelpHeader
          title={title}
          onBack={stack.length > 1 ? back : undefined}
          onClose={onClose}
          closeIcon={isChat ? Minimize2 : X}
          closeLabel={isChat ? 'Minimise chat' : 'Close help centre'}
        />

        {isChat ? content : <div className="help-body">{content}</div>}
      </div>
    </div>,
    document.body,
  )
}

export default HelpCenter
