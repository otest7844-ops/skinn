import { createContext, useContext, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'

export const backgroundMusicPlayEvent = 'chicago:background-music-play'
export const backgroundMusicPauseEvent = 'chicago:background-music-pause'

type AudioSettings = {
  clickSoundsEnabled: boolean
  setClickSoundsEnabled: Dispatch<SetStateAction<boolean>>
  musicEnabled: boolean
  setMusicEnabled: Dispatch<SetStateAction<boolean>>
  musicPlaying: boolean
  setMusicPlaying: Dispatch<SetStateAction<boolean>>
  musicAvailable: boolean
  setMusicAvailable: Dispatch<SetStateAction<boolean>>
  introComplete: boolean
  setIntroComplete: Dispatch<SetStateAction<boolean>>
}

const AudioSettingsContext = createContext<AudioSettings | null>(null)

export function AudioSettingsProvider({ children }: { children: ReactNode }) {
  const [clickSoundsEnabled, setClickSoundsEnabled] = useState(true)
  const [musicEnabled, setMusicEnabled] = useState(true)
  const [musicPlaying, setMusicPlaying] = useState(false)
  const [musicAvailable, setMusicAvailable] = useState(true)
  const [introComplete, setIntroComplete] = useState(false)

  const value = useMemo(() => ({
    clickSoundsEnabled,
    setClickSoundsEnabled,
    musicEnabled,
    setMusicEnabled,
    musicPlaying,
    setMusicPlaying,
    musicAvailable,
    setMusicAvailable,
    introComplete,
    setIntroComplete,
  }), [clickSoundsEnabled, musicEnabled, musicPlaying, musicAvailable, introComplete])

  return <AudioSettingsContext.Provider value={value}>{children}</AudioSettingsContext.Provider>
}

export function useAudioSettings() {
  const settings = useContext(AudioSettingsContext)
  if (!settings) throw new Error('useAudioSettings must be used within AudioSettingsProvider')
  return settings
}
