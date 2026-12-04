import { useEffect, useRef, useState } from 'react'
import { Bell, Menu, Smile, X } from 'lucide-react'
import TrackOrderModal from './modals/TrackOrderModal'
import { useFulfilment } from '../context/location'
import { useAuth } from '../context/auth'
import { useConfig, LANGUAGE_NAMES } from '../context/config'
import { useMenu } from '../context/menu'
import { useNotifications } from '../context/notifications'
import { useOrders } from '../context/order'
import { accountApi } from '../services/endpoints'
import { profilePath, trackingPath } from '../hooks/useHashRoute'
import logo from '../assets/navbar/logo.svg'
import locationIcon from '../assets/navbar/location.svg'
import gpsIcon from '../assets/navbar/gps.svg'
import searchIcon from '../assets/navbar/search.svg'
import globeIcon from '../assets/navbar/globe.svg'
import arrowDownIcon from '../assets/navbar/arrow-down.svg'

// Typing filters the menu; leaving another page for the results.
const SearchBar = ({ className = '' }) => {
  const { query, setQuery } = useMenu()

  const showResults = () => {
    if (!window.location.hash.startsWith('#menu') && window.location.hash.length > 1) window.location.assign('#menu')
    else document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <form
      role="search"
      className={`navbar-search ${className}`}
      onSubmit={(event) => {
        event.preventDefault()
        showResults()
      }}
    >
      <img src={searchIcon} alt="" className="navbar-icon" />
      <input
        type="search"
        className="navbar-search-input"
        placeholder="Search croissant, cakes, fresh items"
        aria-label="Search the menu"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {query && (
        <button type="button" className="navbar-search-filter" aria-label="Clear search" onClick={() => setQuery('')}>
          <X className="navbar-icon" strokeWidth={1.5} />
        </button>
      )}
    </form>
  )
}

const LanguagePicker = ({ className = '' }) => {
  const { language, languages, setLanguage } = useConfig()
  const { signedIn } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const close = (event) => {
      if (!ref.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const choose = (lang) => {
    setOpen(false)
    setLanguage(lang)
    // The account keeps it, so emails follow too.
    if (signedIn) accountApi.update({ language: lang }).catch(() => {})
  }

  return (
    <div className={`navbar-lang-wrap ${className}`} ref={ref}>
      <button
        type="button"
        className="navbar-lang"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={languages.length < 2}
        onClick={() => setOpen((value) => !value)}
      >
        <img src={globeIcon} alt="" className="navbar-icon" />
        <span className="navbar-lang-value">{language.toUpperCase()}</span>
        {languages.length > 1 && <img src={arrowDownIcon} alt="" className="navbar-lang-caret" />}
      </button>
      {open && (
        <ul className="navbar-lang-menu" role="listbox" aria-label="Language">
          {languages.map((lang) => (
            <li key={lang}>
              <button
                type="button"
                role="option"
                aria-selected={lang === language}
                className="navbar-lang-option"
                onClick={() => choose(lang)}
              >
                {LANGUAGE_NAMES[lang] ?? lang}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const BellLink = () => {
  const { enabled, unread } = useNotifications()
  if (!enabled) return null

  return (
    <a
      href={profilePath('inbox')}
      className="navbar-bell"
      aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
    >
      <Bell strokeWidth={1.5} />
      {unread > 0 && <span className="navbar-bell-badge">{unread > 9 ? '9+' : unread}</span>}
    </a>
  )
}

const Navbar = () => {
  const [trackOpen, setTrackOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const { label, value, openLocationPicker } = useFulfilment()
  const { user, signedIn, openAuth } = useAuth()
  const { config } = useConfig()
  const { findOrderByNumber } = useOrders()

  // Close the mobile menu on Escape, or once the viewport reaches desktop width.
  useEffect(() => {
    if (!menuOpen) return undefined

    const desktop = window.matchMedia('(min-width: 80rem)')
    const close = () => setMenuOpen(false)
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') close()
    }
    const handleBreakpoint = (event) => {
      if (event.matches) close()
    }

    document.addEventListener('keydown', handleKeyDown)
    desktop.addEventListener('change', handleBreakpoint)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      desktop.removeEventListener('change', handleBreakpoint)
    }
  }, [menuOpen])

  const openAuthModal = (view) => {
    setMenuOpen(false)
    openAuth(view)
  }

  // Accepts "#1042", "ORDER-1042" or just "1042".
  const handleTrack = async (input) => {
    const number = input.replace(/\D/g, '')
    if (!number) throw new Error('Enter the order number from your email.')
    const id = await findOrderByNumber(number)
    if (!id) {
      throw new Error(
        signedIn
          ? `We couldn’t find order #${number} on your account.`
          : `We couldn’t find order #${number} on this device. Log in to see all your orders.`,
      )
    }
    setTrackOpen(false)
    window.location.assign(trackingPath(id))
  }

  const fulfilmentButton = (
    <button
      type="button"
      className="navbar-action"
      onClick={() => {
        setMenuOpen(false)
        openLocationPicker()
      }}
    >
      <img src={locationIcon} alt="" className="navbar-icon" />
      <span className="navbar-action-text">
        <span className="navbar-action-label">{label}</span>
        <span className="navbar-action-value navbar-address-value">{value}</span>
      </span>
    </button>
  )

  const trackButton = (
    <button
      type="button"
      className="navbar-action"
      onClick={() => {
        setMenuOpen(false)
        setTrackOpen(true)
      }}
    >
      <img src={gpsIcon} alt="" className="navbar-icon" />
      <span className="navbar-action-value">Track your order</span>
    </button>
  )

  // Figma node 1:4095 — signed in, the pill links through to the profile.
  const authControls = signedIn ? (
    <a href={profilePath()} className="navbar-profile" onClick={() => setMenuOpen(false)}>
      <Smile strokeWidth={1.5} className="navbar-profile-icon" />
      <span className="navbar-profile-copy">
        <span className="navbar-profile-name">{user?.name ?? 'My account'}</span>
        <span className="navbar-profile-link">View profile</span>
      </span>
    </a>
  ) : (
    <>
      <button type="button" className="navbar-btn-outline" onClick={() => openAuthModal('login')}>
        Log in
      </button>

      <button type="button" className="navbar-btn-solid" onClick={() => openAuthModal('signup')}>
        Sign up for free delivery
      </button>
    </>
  )

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="navbar-left">
          <a href="#" className="navbar-brand">
            {config.logo_url ? (
              <img src={config.logo_url} alt={config.app_name} className="navbar-logo" />
            ) : (
              <img src={logo} alt={config.app_name} className="navbar-logo" />
            )}
          </a>

          <div className="navbar-actions">
            <span className="navbar-divider" />
            {fulfilmentButton}
            <span className="navbar-divider" />
            {trackButton}
          </div>
        </div>

        <SearchBar className="navbar-search--desktop" />

        <div className="navbar-right">
          <LanguagePicker className="navbar-lang--desktop" />
          <BellLink />
          <div className="navbar-auth">{authControls}</div>

          <button
            type="button"
            className="navbar-menu-toggle"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="navbar-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
      </div>

      <div className="navbar-mobile-search">
        <SearchBar />
      </div>

      {menuOpen && (
        <nav id="navbar-menu" className="navbar-menu" aria-label="Main menu">
          {fulfilmentButton}
          {trackButton}

          <div className="navbar-menu-extra">
            <span className="navbar-menu-divider" />
            <LanguagePicker />
            <div className="navbar-menu-auth">{authControls}</div>
          </div>
        </nav>
      )}

      {trackOpen && <TrackOrderModal onTrack={handleTrack} onClose={() => setTrackOpen(false)} />}
    </header>
  )
}

export default Navbar
