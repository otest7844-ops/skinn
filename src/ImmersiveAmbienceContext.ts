import { createContext, useContext, type Dispatch, type SetStateAction } from 'react'

export type AmbientScene = 'stars' | 'rain' | 'club' | 'desert' | 'snow' | 'night'

export const ActiveSceneContext = createContext<Dispatch<SetStateAction<AmbientScene | null>> | null>(null)

export function useImmersiveAmbience() {
  const setActiveScene = useContext(ActiveSceneContext)
  if (!setActiveScene) throw new Error('useImmersiveAmbience must be used within ImmersiveAmbienceProvider.')
  return { setActiveScene }
}
