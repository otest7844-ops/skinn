import { createContext, useContext } from 'react'
import type { SeasonalEvent, SeasonalEventConfiguration } from './seasonal-events'

export type SeasonalExperienceContextValue = {
  activeEvent: SeasonalEvent | null
  configurationError: string
  previewEvent: SeasonalEvent | null
  acceptConfiguration: (configuration: SeasonalEventConfiguration) => void
  refreshConfiguration: () => Promise<void>
  setPreviewEvent: (event: SeasonalEvent | null) => void
}

export const SeasonalExperienceContext = createContext<SeasonalExperienceContextValue | null>(null)

export function useSeasonalExperience() {
  const context = useContext(SeasonalExperienceContext)
  if (!context) throw new Error('useSeasonalExperience must be used within SeasonalExperienceProvider.')
  return context
}
