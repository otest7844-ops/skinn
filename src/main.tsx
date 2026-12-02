import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { AudioSettingsProvider } from './AudioSettingsContext'
import './AdventureTheme.css'
import './ReferenceOrange.css'
import './CloudbetTheme.css'
import { LocalizationProvider } from './localization'
import { APPEARANCE_THEME_STORAGE_KEY } from './AppearanceThemeContext'
import AppearanceThemeProvider from './AppearanceThemeProvider'
import './AppearanceTheme.css'
import './CasinoTealTheme.css'
import './PrototypeThemes.css'
import './SafariTheme.css'

const safariAccentModes = ['red', 'green', 'sky', 'black'] as const
type SafariAccentMode = (typeof safariAccentModes)[number]

function SafariAccentCycle() {
  useEffect(() => {
    let currentMode: SafariAccentMode = 'green'
    const intervalId = window.setInterval(() => {
      const nextModes = safariAccentModes.filter((mode) => mode !== currentMode)
      const nextMode = nextModes[Math.floor(Math.random() * nextModes.length)]
      currentMode = nextMode
      document.body.dataset.safariAccent = nextMode
    }, 3000)

    return () => window.clearInterval(intervalId)
  }, [])

  return null
}

const storedAppearanceTheme = window.localStorage.getItem(APPEARANCE_THEME_STORAGE_KEY)
const initialAppearanceTheme = storedAppearanceTheme === 'classic' || storedAppearanceTheme === 'white-orange'
  ? storedAppearanceTheme
  : 'casino-teal'
document.body.dataset.appearanceTheme = initialAppearanceTheme
document.body.dataset.safariAccent = 'green'

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.warn('Service worker registration failed:', error)
    })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppearanceThemeProvider>
      <SafariAccentCycle />
      <LocalizationProvider>
        <AudioSettingsProvider>
          <App />
        </AudioSettingsProvider>
      </LocalizationProvider>
    </AppearanceThemeProvider>
  </StrictMode>,
)
