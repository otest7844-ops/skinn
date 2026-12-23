import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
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

function particleStyle(index: number, scene: AmbientScene): CSSProperties {
  const style = {
    '--particle-x': `${(index * 37 + 9) % 100}%`,
    '--particle-y': `${(index * 29 + 7) % 78}%`,
    '--particle-delay': `${-((index * 17) % 23) / 10}s`,
    '--particle-duration': scene === 'rain'
      ? `${0.45 + ((index * 7) % 6) / 10}s`
      : scene === 'snow'
        ? `${3.4 + ((index * 13) % 16) / 10}s`
        : scene === 'night'
          ? `${2.5 + ((index * 11) % 24) / 10}s`
        : `${4 + ((index * 13) % 80) / 10}s`,
    '--particle-size': scene === 'rain'
      ? `${18 + ((index * 11) % 18)}px`
      : scene === 'snow'
        ? `${4 + ((index * 7) % 6)}px`
        : scene === 'night'
          ? `${3 + ((index * 7) % 5)}px`
      : scene === 'desert'
        ? `${3 + ((index * 7) % 4)}px`
        : `${2 + ((index * 7) % 5)}px`,
    '--particle-drift': scene === 'desert'
      ? `${45 + ((index * 31) % 110)}px`
      : `${((index * 19) % 45) - 22}px`,
  } as CSSProperties

  return style
}

function AmbientParticles({ scene, count }: { scene: AmbientScene; count: number }) {
  return (
    <div className={`immersive-ambience-particles immersive-ambience-particles--${scene}`}>
      {Array.from({ length: count }, (_, index) => (
        <i key={index} style={particleStyle(index, scene)} />
      ))}
    </div>
  )
}

function ImmersiveAmbienceLayer({ scene }: { scene: AmbientScene | null }) {
  if (!scene) return null

  return (
    <div className={`immersive-ambience-layer immersive-ambience-layer--${scene}`} aria-hidden="true">
      {scene === 'rain' && (
        <>
          <AmbientParticles scene={scene} count={64} />
          <div className="immersive-city-horizon">
            {Array.from({ length: 7 }, (_, index) => <i key={index} />)}
          </div>
        </>
      )}
      {scene === 'snow' && <AmbientParticles scene={scene} count={64} />}
      {scene === 'desert' && <AmbientParticles scene={scene} count={36} />}
      {scene === 'stars' && <AmbientParticles scene={scene} count={36} />}
      {scene === 'night' && <AmbientParticles scene={scene} count={36} />}
      {scene === 'stars' && (
        <div className="immersive-fire">
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
      )}
      {scene === 'club' && (
        <div className="immersive-club-lights">
          <i />
          <i />
          <i />
        </div>
      )}
      {scene === 'night' && (
        <>
          <div className="immersive-night-glow" />
          <div className="immersive-moon" />
        </>
      )}
    </div>
  )
}

export default function ImmersiveAmbienceProvider({ children }: { children: ReactNode }) {
  const [activeScene, setActiveScene] = useState<AmbientScene | null>(null)
  const [audioEnabled, setAudioEnabled] = useState(false)
  const [audioError, setAudioError] = useState('')
  const audioRef = useRef<HTMLAudioElement>(null)
  const loadedSceneRef = useRef<AmbientScene | null>(null)

  useEffect(() => {
    const root = document.documentElement
    if (activeScene) root.dataset.immersiveScene = activeScene
    else delete root.dataset.immersiveScene

    return () => {
      if (root.dataset.immersiveScene === activeScene) delete root.dataset.immersiveScene
    }
  }, [activeScene])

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
          <ImmersiveAmbienceLayer scene={activeScene} />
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
