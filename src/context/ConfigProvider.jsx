import { useCallback, useEffect, useMemo, useState } from 'react'
import { ConfigContext } from './config'
import { appApi } from '../services/endpoints'
import { setApiLanguage, storage } from '../services/api'
import { setCurrencySymbol, setTimeZone } from '../lib/format'

// Used until the first answer (or when the bakery cannot be reached).
const DEFAULT_CONFIG = {
  app_name: 'BakeMyApp',
  currency_symbol: 'Rs',
  currency_code: 'PKR',
  timezone: 'Asia/Karachi',
  logo_url: null,
  support_phone: null,
  support_email: null,
  terms_url: null,
  privacy_url: null,
  accepting_orders: true,
  supported_languages: ['en'],
  default_language: 'en',
  refund_policy: null,
  refund_policy_faq_id: null,
  features: {},
  theme: null,
}

// The bakery picks one colour; the lighter and darker shades are made from it.
// Set VITE_BAKERY_THEME=off to keep the site's own colours.
const applyTheme = (primary) => {
  if (import.meta.env.VITE_BAKERY_THEME === 'off') return
  if (!/^#[0-9a-f]{6}$/i.test(primary ?? '')) return
  const root = document.documentElement.style
  root.setProperty('--color-primary', primary)
  root.setProperty('--color-primary-light', `color-mix(in srgb, ${primary} 9%, white)`)
  root.setProperty('--color-primary-dark', `color-mix(in srgb, ${primary} 45%, black)`)
}

const applyConfig = (config) => {
  setCurrencySymbol(config.currency_symbol)
  setTimeZone(config.timezone)
  applyTheme(config.theme?.primary)
  if (config.app_name) document.title = config.app_name
}

const pickLanguage = (config, wanted) => {
  const supported = config.supported_languages?.length ? config.supported_languages : ['en']
  if (wanted && supported.includes(wanted)) return wanted
  const browser = navigator.language?.slice(0, 2)
  if (supported.includes(browser)) return browser
  return config.default_language && supported.includes(config.default_language)
    ? config.default_language
    : supported[0]
}

const ConfigProvider = ({ children }) => {
  const [config, setConfig] = useState(() => {
    const cached = { ...DEFAULT_CONFIG, ...storage.get('config', {}) }
    applyConfig(cached)
    return cached
  })
  // 'loading' | 'ready' | 'unavailable' (unknown or suspended bakery) | 'offline'
  const [status, setStatus] = useState('loading')
  const [language, setLanguageState] = useState(() => {
    const lang = pickLanguage(config, storage.get('language', null))
    setApiLanguage(lang)
    return lang
  })

  useEffect(() => {
    let active = true
    appApi
      .config()
      .then((data) => {
        if (!active) return
        const next = { ...DEFAULT_CONFIG, ...data, features: data.features ?? {} }
        storage.set('config', next)
        applyConfig(next)
        setConfig(next)
        setStatus('ready')
        setLanguageState((current) => {
          const lang = pickLanguage(next, current)
          setApiLanguage(lang)
          return lang
        })
      })
      .catch((error) => {
        if (!active) return
        // Keep the last config or the defaults; never block the site.
        setStatus(error.status === 404 ? 'unavailable' : 'offline')
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'
  }, [language])

  const setLanguage = useCallback((lang) => {
    setApiLanguage(lang)
    storage.set('language', lang)
    setLanguageState(lang)
  }, [])

  const value = useMemo(
    () => ({
      config,
      features: config.features ?? {},
      status,
      unavailable: status === 'unavailable',
      acceptingOrders: config.accepting_orders !== false,
      language,
      setLanguage,
      languages: config.supported_languages?.length ? config.supported_languages : ['en'],
    }),
    [config, status, language, setLanguage],
  )

  return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>
}

export default ConfigProvider
