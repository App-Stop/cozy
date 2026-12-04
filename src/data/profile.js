// Static copy for the profile pages. Everything else comes from the API.

// The six switches of GET /me/notification-preferences, grouped as the API
// groups them (`orders`, `brand`).
export const NOTIFICATION_GROUPS = [
  {
    title: 'Orders & Updates',
    options: [
      { key: 'order_status', label: 'Order status' },
      { key: 'rider_updates', label: 'Rider updates' },
      { key: 'rate_order', label: 'Rate order' },
    ],
  },
  {
    title: 'From the bakery',
    options: [
      { key: 'promotions', label: 'Promotions & Offers' },
      { key: 'points_updates', label: 'Points updates' },
      { key: 'security_updates', label: 'Security updates' },
    ],
  },
]

// `image` is a file name in src/assets/modals/. The streak text is filled in
// with the bakery's bonus from GET /points.
export const earnMethods = ({ bonusPoints, scratchCards }) =>
  [
    {
      id: 'streaks',
      image: 'points-streak',
      title: 'Complete weekly streaks',
      text: bonusPoints
        ? `Order in back-to-back weeks to earn +${bonusPoints} bonus points every week after the first`
        : 'Order in back-to-back weeks to keep your streak going',
    },
    scratchCards && {
      id: 'scratch',
      image: 'points-scratch-card',
      title: 'Scratch cards',
      text: 'Some completed orders come with a scratch card — be sure to check them out 😄',
    },
    {
      id: 'order',
      image: 'points-order',
      title: 'Or simply, just order',
      text: 'Completed orders earn points on what you buy',
    },
  ].filter(Boolean)
