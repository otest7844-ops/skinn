import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import CasinoAssistantLauncher from './CasinoAssistantLauncher'
import { AudioSettingsProvider } from './AudioSettingsContext'
import ImmersiveAmbienceProvider from './ImmersiveAmbience'
import SeasonalExperienceProvider from './SeasonalExperienceProvider'
import { LocalizationProvider } from './localization'
import { getStoredAppearanceTheme } from './AppearanceThemeContext'
import AppearanceThemeProvider from './AppearanceThemeProvider'
import './AppearanceTheme.css'
import './CasinoLobby.css'
import './WhiteTheme.css'
import './IosArcadeTheme.css'
import './CompactApplication.css'
import './ChicagoArcadeHome.css'
import './ChicagoArcadeTheme.css'

document.body.dataset.appearanceTheme = getStoredAppearanceTheme()

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.warn('Service worker registration failed:', error)
    })
  })
}

const appTree = (
  <AppearanceThemeProvider>
    <LocalizationProvider>
      <SeasonalExperienceProvider>
        <AudioSettingsProvider>
          <ImmersiveAmbienceProvider>
            <App />
            <CasinoAssistantLauncher />
          </ImmersiveAmbienceProvider>
        </AudioSettingsProvider>
      </SeasonalExperienceProvider>
    </LocalizationProvider>
  </AppearanceThemeProvider>
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>{appTree}</StrictMode>,
)
