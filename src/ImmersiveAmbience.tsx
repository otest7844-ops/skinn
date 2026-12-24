import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Volume2, VolumeX } from 'lucide-react'
import { ActiveSceneContext, type AmbientScene } from './ImmersiveAmbienceContext'
import './ImmersiveAmbience.css'

const ambienceAudioSources: Record<AmbientScene, string> = {
  stars: '/audio/ambience-stars.m4a',
  rain: '/audio/ambience-rain.m4a',
  club: '/audio/ambience-club.m4a',
  desert: '/audio/ambience-desert.m4a',
  snow: '/audio/ambience-snow.m4a',
  night: '/audio/ambience-night.m4a',
}

export default function ImmersiveAmbienceProvider({ children }: { children: ReactNode }) {
  const [activeScene, setActiveScene] = useState<AmbientScene | null>(null)
  const [audioEnabled, setAudioEnabled] = useState(false)
  const [audioError, setAudioError] = useState('')
  const audioRef = useRef<HTMLAudioElement>(null)
  const loadedSceneRef = useRef<AmbientScene | null>(null)

  const loadSceneAudio = useCallback((scene: AmbientScene) => {
    const audio = audioRef.current
    if (!audio) return null

    if (loadedSceneRef.current !== scene) {
      audio.pause()
      audio.src = ambienceAudioSources[scene]
      audio.volume = 0.32
      audio.load()
      loadedSceneRef.current = scene
    }

    return audio
  }, [])

  const reportAudioFailure = useCallback((error: unknown) => {
    setAudioEnabled(false)
    if (error instanceof DOMException && error.name === 'NotAllowedError') {
      setAudioError('Le navigateur a bloqué le son. Réessaie avec le bouton Son.')
      return
    }

    setAudioError('Le son d’ambiance n’a pas pu être chargé.')
    console.error('Unable to play Chicago Arcade ambient audio:', error)
  }, [])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    if (!activeScene || !audioEnabled || document.hidden) {
      audio.pause()
      return
    }

    if (!audio.paused) return
    const sceneAudio = loadSceneAudio(activeScene)
    if (!sceneAudio) return
    void sceneAudio.play().catch(reportAudioFailure)
  }, [activeScene, audioEnabled, loadSceneAudio, reportAudioFailure])

  useEffect(() => {
    const handleVisibilityChange = () => {
      const audio = audioRef.current
      if (document.hidden) {
        audio?.pause()
        return
      }

      if (!audioEnabled || !activeScene || !audio?.paused) return
      const sceneAudio = loadSceneAudio(activeScene)
      if (sceneAudio) void sceneAudio.play().catch(reportAudioFailure)
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [activeScene, audioEnabled, loadSceneAudio, reportAudioFailure])

  useEffect(() => () => audioRef.current?.pause(), [])

  const toggleAudio = () => {
    const audio = audioRef.current
    if (!audio || !activeScene) return

    if (audioEnabled) {
      audio.pause()
      setAudioEnabled(false)
      setAudioError('')
      return
    }

    const sceneAudio = loadSceneAudio(activeScene)
    if (!sceneAudio) return
    void sceneAudio.play().then(() => {
      setAudioError('')
      setAudioEnabled(true)
    }).catch(reportAudioFailure)
  }

  return (
    <ActiveSceneContext.Provider value={setActiveScene}>
      {children}
      {createPortal(
        <>
          {activeScene && (
            <button
              type="button"
              className="immersive-ambience-audio-toggle"
              onClick={toggleAudio}
              aria-label={audioEnabled ? 'Couper le son d’ambiance' : 'Activer le son d’ambiance'}
              aria-pressed={audioEnabled}
              title={audioEnabled ? 'Couper le son d’ambiance' : 'Activer le son d’ambiance'}
              aria-describedby={audioError ? 'immersive-ambience-audio-status' : undefined}
            >
              {audioEnabled
                ? <Volume2 size={17} aria-hidden="true" />
                : <VolumeX size={17} aria-hidden="true" />}
              <span>Son</span>
            </button>
          )}
          {audioError && (
            <span id="immersive-ambience-audio-status" className="immersive-ambience-audio-status" role="status">
              {audioError}
            </span>
          )}
          <audio
            ref={audioRef}
            loop
            preload="none"
            aria-hidden="true"
            tabIndex={-1}
            onError={() => {
              const error = audioRef.current?.error
              if (error) reportAudioFailure(new Error(`Media error ${error.code}: ${error.message}`))
            }}
          />
        </>,
        document.body,
      )}
    </ActiveSceneContext.Provider>
  )
}
