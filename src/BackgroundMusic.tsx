import { useCallback, useEffect, useRef } from 'react'
import {
  backgroundMusicPauseEvent,
  backgroundMusicPlayEvent,
  useAudioSettings,
} from './AudioSettingsContext'

export default function BackgroundMusic() {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const userPausedRef = useRef(false)
  const {
    musicEnabled,
    setMusicEnabled,
    setMusicPlaying,
    musicAvailable,
    setMusicAvailable,
    introComplete,
  } = useAudioSettings()
  const musicEnabledRef = useRef(musicEnabled)
  const introCompleteRef = useRef(introComplete)
  musicEnabledRef.current = musicEnabled
  introCompleteRef.current = introComplete

  const startPlayback = useCallback(async (explicit = false) => {
    const audio = audioRef.current
    if (
      !audio ||
      !introCompleteRef.current ||
      (!musicEnabledRef.current && !explicit) ||
      userPausedRef.current ||
      !audio.paused ||
      !musicAvailable
    ) return

    try {
      await audio.play()
    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotAllowedError') return
      console.error('Unable to play the background music:', error)
      setMusicAvailable(false)
      setMusicEnabled(false)
    }
  }, [musicAvailable, setMusicAvailable, setMusicEnabled])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.volume = 0.24
    audio.preload = introComplete ? 'auto' : 'none'

    const resumeAfterGesture = (event: Event) => {
      const source = event.target
      if (source instanceof Element && source.closest('[data-audio-settings-control]')) return
      void startPlayback()
    }
    const handlePlayRequest = () => {
      userPausedRef.current = false
      musicEnabledRef.current = true
      void startPlayback(true)
    }
    const handlePauseRequest = () => {
      userPausedRef.current = true
      musicEnabledRef.current = false
      audio.pause()
      setMusicPlaying(false)
    }

    document.addEventListener('pointerdown', resumeAfterGesture, true)
    document.addEventListener('keydown', resumeAfterGesture, true)
    window.addEventListener(backgroundMusicPlayEvent, handlePlayRequest)
    window.addEventListener(backgroundMusicPauseEvent, handlePauseRequest)

    if (introComplete && musicEnabled && !userPausedRef.current) {
      void startPlayback()
    } else if (!introComplete || !musicEnabled) {
      audio.pause()
    }

    return () => {
      document.removeEventListener('pointerdown', resumeAfterGesture, true)
      document.removeEventListener('keydown', resumeAfterGesture, true)
      window.removeEventListener(backgroundMusicPlayEvent, handlePlayRequest)
      window.removeEventListener(backgroundMusicPauseEvent, handlePauseRequest)
    }
  }, [introComplete, musicEnabled, setMusicPlaying, startPlayback])

  const handleAudioError = () => {
    console.error('Unable to load the background music:', audioRef.current?.error)
    setMusicAvailable(false)
    setMusicEnabled(false)
    setMusicPlaying(false)
  }

  return (
    <audio
      ref={audioRef}
      src="/audio/background-music.mp3"
      loop
      preload="none"
      onPlay={() => setMusicPlaying(true)}
      onPause={() => setMusicPlaying(false)}
      onError={handleAudioError}
    />
  )
}
