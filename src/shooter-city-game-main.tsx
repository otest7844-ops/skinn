import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import ShooterCityGame from './ShooterCityGame'

createRoot(document.getElementById('shooter-city-game-root')!).render(
  <StrictMode>
    <ShooterCityGame />
  </StrictMode>,
)
