import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import CasinoAssistantLauncher from './CasinoAssistantLauncher'
import { AudioSettingsProvider } from './AudioSettingsContext'
import { RadioPlayerProvider } from './RadioPlayerProvider'
import SeasonalExperienceProvider from './SeasonalExperienceProvider'
import './AdventureTheme.css'
import './ReferenceOrange.css'
import { LocalizationProvider } from './localization'
import { getStoredAppearanceTheme } from './AppearanceThemeContext'
import AppearanceThemeProvider from './AppearanceThemeProvider'
import './AppearanceTheme.css'
import './CasinoTealTheme.css'
import './PrototypeThemes.css'
import './SafariTheme.css'
import './PixelArcadeTheme.css'
import './CasinoLobby.css'
import './PremiumDarkCasinoTheme.css'
import './CompactGameLobby.css'
import './CasinoPages.css'
import './WhiteTheme.css'
import './IosArcadeTheme.css'
import './ArcadeFantasyGameTheme.css'
import './CompactApplication.css'

document.body.dataset.appearanceTheme = getStoredAppearanceTheme()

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
      <LocalizationProvider>
        <SeasonalExperienceProvider>
          <AudioSettingsProvider>
            <RadioPlayerProvider>
              <App />
              <CasinoAssistantLauncher />
            </RadioPlayerProvider>
          </AudioSettingsProvider>
        </SeasonalExperienceProvider>
      </LocalizationProvider>
    </AppearanceThemeProvider>
  </StrictMode>,
)
