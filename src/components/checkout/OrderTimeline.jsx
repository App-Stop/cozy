import { ORDER_STATUS_LABELS, formatTime, formatDate } from '../../lib/format'

// The order's story so far (`events`, oldest first): status and time only.
const OrderTimeline = ({ events = [] }) => {
  if (events.length === 0) return null

  return (
    <div className="order-card">
      <p className="order-card-title">Order timeline</p>
      <ol className="timeline">
        {events.map((event, index) => (
          <li
            key={`${event.status}-${event.at}`}
            className={`timeline-step ${index === events.length - 1 ? 'timeline-step--current' : ''}`}
          >
            <span className="timeline-dot" aria-hidden="true" />
            <span className="timeline-label">{ORDER_STATUS_LABELS[event.status] ?? event.status}</span>
            <time className="timeline-time" dateTime={event.at} title={formatDate(event.at)}>
              {formatTime(event.at)}
            </time>
          </li>
        ))}
      </ol>
    </div>
  )
}

export default OrderTimeline
