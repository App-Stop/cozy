import { useState } from 'react'
import { MessageSquareText } from 'lucide-react'
import HelpCenter from '../../components/help/HelpCenter'
import Modal from '../../components/modals/Modal'
import {
  LoadMore,
  ProfileCaret,
  ProfileError,
  ProfileHero,
  ProfileLoading,
} from '../../components/profile/ProfileParts'
import { supportApi } from '../../services/endpoints'
import { useRequest } from '../../hooks/useRequest'
import { splitList, usePaged } from '../../hooks/usePaged'
import { formatDateTime } from '../../lib/format'
import { TICKET_TYPES } from '../../data/help'

const TicketStatus = ({ status }) => (
  <span className={`status-chip ${status === 'open' ? 'status-chip--warning' : 'status-chip--success'}`}>
    {status === 'open' ? 'Open' : 'Closed'}
  </span>
)

const TicketModal = ({ ticketId, onClose }) => {
  const ticket = useRequest(() => supportApi.ticket(ticketId), [ticketId])
  const data = ticket.data

  return (
    <Modal title={data ? TICKET_TYPES[data.type] : 'Request'} onClose={onClose}>
      {ticket.loading && !data ? (
        <ProfileLoading />
      ) : ticket.error ? (
        <ProfileError error={ticket.error} onRetry={ticket.reload} />
      ) : (
        <div className="ticket-thread">
          <div className="flex flex-wrap items-center gap-2">
            <TicketStatus status={data.status} />
            {data.order && <span className="profile-detail-date">Order #{data.order.number}</span>}
          </div>
          <div className="ticket-message">
            <p className="ticket-message-meta">You · {formatDateTime(data.createdAt)}</p>
            <p>{data.message}</p>
            {data.imageUrl && <img src={data.imageUrl} alt="Attached" className="ticket-image" />}
          </div>
          {data.reply ? (
            <div className="ticket-message ticket-message--reply">
              <p className="ticket-message-meta">The bakery · {formatDateTime(data.repliedAt)}</p>
              <p>{data.reply}</p>
            </div>
          ) : (
            <p className="modal-hint">The bakery hasn’t replied yet. We’ll let you know in your inbox.</p>
          )}
        </div>
      )}
    </Modal>
  )
}

const RequestsSection = () => {
  const tickets = usePaged((page) => supportApi.tickets({ page }).then(splitList), [])
  const [openId, setOpenId] = useState(null)
  const [helpOpen, setHelpOpen] = useState(false)

  return (
    <>
      <ProfileHero>
        <div className="profile-hero-row">
          <h1 className="profile-hero-page-title">Support requests</h1>
          <button type="button" className="profile-ghost-btn" onClick={() => setHelpOpen(true)}>
            Get help
          </button>
        </div>
      </ProfileHero>

      <div className="profile-body profile-container profile-narrow">
        {tickets.loading && tickets.items.length === 0 ? (
          <ProfileLoading />
        ) : tickets.error && tickets.items.length === 0 ? (
          <ProfileError error={tickets.error} onRetry={tickets.reload} />
        ) : tickets.items.length === 0 ? (
          <p className="profile-empty">
            No requests yet. Need a hand with an order?{' '}
            <button type="button" className="auth-link" onClick={() => setHelpOpen(true)}>
              Get help
            </button>
          </p>
        ) : (
          <div className="profile-list">
            {tickets.items.map((ticket) => (
              <button
                key={ticket.id}
                type="button"
                className="profile-list-item ticket-row"
                onClick={() => setOpenId(ticket.id)}
              >
                <span className="profile-list-left">
                  <MessageSquareText strokeWidth={1.5} />
                  <span className="min-w-0">
                    <span className="profile-list-label block">
                      {TICKET_TYPES[ticket.type]}
                      {ticket.order ? ` · Order #${ticket.order.number}` : ''}
                    </span>
                    <span className="profile-list-date block truncate">{ticket.reply ?? ticket.message}</span>
                    <span className="profile-list-date block">{formatDateTime(ticket.createdAt)}</span>
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <TicketStatus status={ticket.status} />
                  <ProfileCaret />
                </span>
              </button>
            ))}
            <LoadMore pagination={tickets.pagination} loading={tickets.loadingMore} onMore={tickets.loadMore} />
          </div>
        )}
      </div>

      {openId && <TicketModal ticketId={openId} onClose={() => setOpenId(null)} />}
      {helpOpen && (
        <HelpCenter
          onClose={() => {
            setHelpOpen(false)
            tickets.reload()
          }}
        />
      )}
    </>
  )
}

export default RequestsSection
