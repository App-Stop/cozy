import { useState } from 'react'
import { CircleQuestionMark, LogIn } from 'lucide-react'
import HelpCenter from '../components/help/HelpCenter'
import { ProfileHero, ProfileRow } from '../components/profile/ProfileParts'
import { useAuth } from '../context/auth'
import Overview from './profile/Overview'
import WalletSection from './profile/WalletSection'
import PointsSection from './profile/PointsSection'
import OrdersSection from './profile/OrdersSection'
import FavouritesSection from './profile/FavouritesSection'
import InboxSection from './profile/InboxSection'
import PaymentMethodsSection from './profile/PaymentMethodsSection'
import ScratchCardsSection from './profile/ScratchCardsSection'
import RequestsSection from './profile/RequestsSection'
import './profile.css'
import './checkout.css'

const SECTIONS = {
  wallet: WalletSection,
  points: PointsSection,
  orders: OrdersSection,
  favourites: FavouritesSection,
  inbox: InboxSection,
  'payment-methods': PaymentMethodsSection,
  'scratch-cards': ScratchCardsSection,
  requests: RequestsSection,
}

// Shown to a guest: the account pages need a sign-in.
const SignedOut = () => {
  const { openAuth } = useAuth()
  const [helpOpen, setHelpOpen] = useState(false)

  return (
    <>
      <ProfileHero back={false} glow>
        <div className="profile-hero-row">
          <div>
            <h1 className="profile-hero-name">Your account</h1>
            <p className="profile-hero-email">Log in to see your orders, wallet, points and favourites.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="profile-primary-btn" onClick={() => openAuth('login')}>
              Log in
            </button>
            <button type="button" className="profile-ghost-btn" onClick={() => openAuth('signup')}>
              Sign up
            </button>
          </div>
        </div>
      </ProfileHero>
      <div className="profile-body profile-container">
        <div className="profile-rail">
          <section className="profile-section">
            <ProfileRow icon={LogIn} label="Log in or create an account" onClick={() => openAuth('login')} />
            <ProfileRow icon={CircleQuestionMark} label="Help & Support" onClick={() => setHelpOpen(true)} />
          </section>
        </div>
      </div>
      {helpOpen && <HelpCenter onClose={() => setHelpOpen(false)} />}
    </>
  )
}

const Profile = ({ section = 'overview' }) => {
  const { signedIn } = useAuth()
  const Section = SECTIONS[section] ?? Overview

  return <div className="profile-page">{signedIn ? <Section /> : <SignedOut />}</div>
}

export default Profile
