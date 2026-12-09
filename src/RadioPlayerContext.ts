import { createContext, useContext } from 'react'

export type RadioPlaybackStatus = 'paused' | 'playing' | 'blocked' | 'error'

export type RadioPlayerValue = {
  status: RadioPlaybackStatus
  currentTrackTitle: string | null
  play: () => void
  toggle: () => void
}

export const RadioPlayerContext = createContext<RadioPlayerValue | null>(null)

export function useRadioPlayer() {
  const player = useContext(RadioPlayerContext)
  if (!player) throw new Error('useRadioPlayer must be used inside RadioPlayerProvider.')
  return player
}
