import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import DirtyStreetViewer from './DirtyStreetViewer'

createRoot(document.getElementById('dirty-street-root')!).render(
  <StrictMode>
    <DirtyStreetViewer />
  </StrictMode>,
)
