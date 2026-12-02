import { createContext, useContext, useMemo, useState, type ReactNode, type Dispatch, type SetStateAction } from 'react'

type AudioSettings = {
  clickSoundsEnabled: boolean
  setClickSoundsEnabled: Dispatch<SetStateAction<boolean>>
}

const AudioSettingsContext = createContext<AudioSettings | null>(null)

export function AudioSettingsProvider({ children }: { children: ReactNode }) {
  const [clickSoundsEnabled, setClickSoundsEnabled] = useState(false)

  const value = useMemo(() => ({
    clickSoundsEnabled,
    setClickSoundsEnabled,
  }), [clickSoundsEnabled])

  return <AudioSettingsContext.Provider value={value}>{children}</AudioSettingsContext.Provider>
}

export function useAudioSettings() {
  const settings = useContext(AudioSettingsContext)
  if (!settings) throw new Error('useAudioSettings must be used within AudioSettingsProvider')
  return settings
}
