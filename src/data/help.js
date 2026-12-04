// Help Center menu and copy. The questions and answers come from
// GET /help/faqs; `topic` on a menu entry is the FAQ topic it lists.

export const HELP_MENU = [
  {
    title: 'Orders',
    items: [
      { id: 'order-help', icon: 'invoice', label: 'Get help with my order', screen: 'orders' },
      { id: 'order-trouble', icon: 'invoice', label: 'Trouble placing order', screen: 'faq', topic: 'placing_order' },
      { id: 'payments', icon: 'payment', label: 'Payment & refunds', screen: 'faq', topic: 'payments' },
    ],
  },
  {
    title: 'Account',
    items: [
      { id: 'account', icon: 'user-circle', label: 'My account', screen: 'faq', topic: 'account' },
      { id: 'requests', icon: 'user-edit', label: 'My support requests', screen: 'requests' },
    ],
  },
  {
    title: 'Experience',
    items: [
      { id: 'safety', icon: 'security', label: 'Safety concerns', screen: 'faq', topic: 'safety' },
      { id: 'rewards', icon: 'discount', label: 'Discounts & rewards', screen: 'faq', topic: 'rewards' },
      { id: 'faqs', icon: 'help', label: 'FAQs', screen: 'faq', topic: 'general' },
    ],
  },
]

export const FAQ_TITLES = {
  placing_order: 'Trouble placing order',
  payments: 'Payments & Refunds',
  account: 'Help with my account',
  safety: 'Safety Guidelines',
  rewards: 'Discounts & Rewards',
  general: 'FAQs',
}

export const TICKET_TYPES = {
  refund_status: 'Refund status',
  missing_points: 'Missing points',
  order_feedback: 'Order feedback',
}

// Topics offered once an order is picked. `ticket` screens send a request
// (POST /support/tickets) of that type; `refund-time` shows the bakery's policy.
export const orderTopics = ({ pointsName, points }) =>
  [
    { id: 'refund-time', label: 'What is my refund turnaround time?' },
    { id: 'refund_status', label: 'Check my refund status', ticket: true },
    points && { id: 'missing_points', label: `I did not receive ${pointsName}`, ticket: true },
    { id: 'order_feedback', label: 'Feedback on order', ticket: true },
  ].filter(Boolean)

export const TICKET_SCREENS = {
  refund_status: {
    title: 'Refund status',
    lines: ["Asked for a refund but haven't received it yet?", 'Tell the bakery and they will look into it.'],
    placeholder: 'I did not get my refund',
  },
  missing_points: {
    title: 'Missing points',
    lines: ['Completed orders earn points. If you think some are missing, let the bakery know.'],
    placeholder: 'My points for this order did not show up',
  },
  order_feedback: {
    title: 'Feedback',
    lines: ['Tell the bakery how this order went: what was great and what could be better.'],
    placeholder: 'The croissants were still warm!',
  },
}
