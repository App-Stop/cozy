import { AlertTriangle, CreditCard, Store } from 'lucide-react'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import CartPill from '../components/cart/CartPill'
import CartSidebar from '../components/cart/CartSidebar'
import ConfigProvider from '../context/ConfigProvider'
import AuthProvider from '../context/AuthProvider'
import LocationProvider from '../context/LocationProvider'
import MenuProvider from '../context/MenuProvider'
import CartProvider from '../context/CartProvider'
import OrderProvider from '../context/OrderProvider'
import FavouritesProvider from '../context/FavouritesProvider'
import NotificationsProvider from '../context/NotificationsProvider'
import { useConfig } from '../context/config'
import { useOrders } from '../context/order'
import { trackingPath } from '../hooks/useHashRoute'

// Site-wide notices from GET /config and the customer's unpaid card orders.
const Banners = () => {
  const { unavailable, acceptingOrders, status } = useConfig()
  const { pendingPayments } = useOrders()
  const unpaid = pendingPayments[0]

  return (
    <>
      {unavailable && (
        <p className="site-banner site-banner--danger" role="alert">
          <AlertTriangle strokeWidth={1.5} aria-hidden="true" />
          This bakery is not available right now. Please check back later.
        </p>
      )}
      {!unavailable && status !== 'loading' && !acceptingOrders && (
        <p className="site-banner" role="status">
          <Store strokeWidth={1.5} aria-hidden="true" />
          We’re getting ready — online ordering opens soon. Have a look at the menu meanwhile.
        </p>
      )}
      {unpaid && (
        <a className="site-banner site-banner--link" href={trackingPath(unpaid.id)}>
          <CreditCard strokeWidth={1.5} aria-hidden="true" />
          Order #{unpaid.number} is waiting for payment.
          <span className="site-banner-action">Finish paying</span>
        </a>
      )}
    </>
  )
}

const MainLayout = ({ children }) => (
  <ConfigProvider>
    <AuthProvider>
      <LocationProvider>
        <MenuProvider>
          <CartProvider>
            <FavouritesProvider>
              <OrderProvider>
                <NotificationsProvider>
                  <div className="app-shell">
                    <Navbar />
                    <Banners />
                    <main className="app-main">{children}</main>
                    <Footer />
                    <CartPill />
                    <CartSidebar />
                  </div>
                </NotificationsProvider>
              </OrderProvider>
            </FavouritesProvider>
          </CartProvider>
        </MenuProvider>
      </LocationProvider>
    </AuthProvider>
  </ConfigProvider>
)

export default MainLayout
