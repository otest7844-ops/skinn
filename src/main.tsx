import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import BackgroundMusic from './BackgroundMusic'
import { AudioSettingsProvider } from './AudioSettingsContext'
import InterfaceClickFeedback from './InterfaceClickFeedback'
import './AdventureTheme.css'
import { LocalizationProvider } from './localization'

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.warn('Service worker registration failed:', error)
    })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LocalizationProvider>
      <AudioSettingsProvider>
        <App />
        <BackgroundMusic />
        <InterfaceClickFeedback />
      </AudioSettingsProvider>
    </LocalizationProvider>
  </StrictMode>,
)
