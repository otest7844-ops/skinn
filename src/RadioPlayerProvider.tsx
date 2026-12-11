import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { RadioPlayerContext, type RadioPlaybackStatus } from './RadioPlayerContext'

const radioTracks = [
  { title: 'Kaaris feat. La B7 — Bébé Lion', src: '/audio/radio/track-01.mp3' },
  { title: 'PhilipAyne feat. Enfant Noir — A Faga', src: '/audio/radio/track-02.mp3' },
  { title: 'Himra — Big Up', src: '/audio/radio/track-03.mp3' },
  { title: 'Himra — Solo instrumental', src: '/audio/radio/track-04.mp3' },
  { title: 'Tiakola — Cœur de pirate (instrumental)', src: '/audio/radio/track-05.mp3' },
]

function getNextTrackIndex(currentIndex: number | null) {
  const nextIndex = Math.floor(Math.random() * radioTracks.length)
  if (currentIndex === null || nextIndex !== currentIndex) return nextIndex
  return (nextIndex + 1 + Math.floor(Math.random() * (radioTracks.length - 1))) % radioTracks.length
}

export function RadioPlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const currentTrackIndexRef = useRef<number | null>(null)
  const startRequestedRef = useRef(false)
  const userControlledRef = useRef(false)
  const [status, setStatus] = useState<RadioPlaybackStatus>('paused')
  const [currentTrackTitle, setCurrentTrackTitle] = useState<string | null>(null)

  const reportPlaybackFailure = useCallback((error: unknown) => {
    if (error instanceof Error && error.name === 'NotAllowedError') {
      setStatus('blocked')
      return
    }

    setStatus('error')
    console.error('Radio track playback failed', error)
  }, [])

  const playTrack = useCallback((index: number) => {
    const audio = audioRef.current
    const track = radioTracks[index]
    if (!audio || !track) {
      reportPlaybackFailure(new RangeError(`Unknown radio track index: ${index}`))
      return
    }

    currentTrackIndexRef.current = index
    startRequestedRef.current = true
    setCurrentTrackTitle(track.title)
    audio.src = track.src
    void audio.play().catch(reportPlaybackFailure)
  }, [reportPlaybackFailure])

  const play = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return

    startRequestedRef.current = true
    if (currentTrackIndexRef.current === null || audio.ended) {
      playTrack(getNextTrackIndex(currentTrackIndexRef.current))
      return
    }

    if (audio.error) audio.load()
    void audio.play().catch(reportPlaybackFailure)
  }, [playTrack, reportPlaybackFailure])

  const toggle = useCallback(() => {
    userControlledRef.current = true
    const audio = audioRef.current
    if (audio && !audio.paused && !audio.ended) {
      audio.pause()
      return
    }
    play()
  }, [play])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const handlePlay = () => setStatus('playing')
    const handlePause = () => {
      if (!audio.error) setStatus('paused')
    }
    const handleEnded = () => {
      playTrack(getNextTrackIndex(currentTrackIndexRef.current))
    }
    const handleError = () => {
      reportPlaybackFailure(audio.error ?? new Error('The browser could not decode the radio track.'))
    }

    audio.addEventListener('play', handlePlay)
    audio.addEventListener('pause', handlePause)
    audio.addEventListener('ended', handleEnded)
    audio.addEventListener('error', handleError)

    return () => {
      audio.removeEventListener('play', handlePlay)
      audio.removeEventListener('pause', handlePause)
      audio.removeEventListener('ended', handleEnded)
      audio.removeEventListener('error', handleError)
    }
  }, [playTrack, reportPlaybackFailure])

  useEffect(() => {
    const resumeAfterGesture = (event: Event) => {
      if (!startRequestedRef.current || userControlledRef.current || status !== 'blocked') return
      if (event.target instanceof Element && event.target.closest('.radio-player-button, #son')) return
      play()
    }

    document.addEventListener('pointerdown', resumeAfterGesture, true)
    document.addEventListener('keydown', resumeAfterGesture, true)
    return () => {
      document.removeEventListener('pointerdown', resumeAfterGesture, true)
      document.removeEventListener('keydown', resumeAfterGesture, true)
    }
  }, [play, status])

  return (
    <RadioPlayerContext.Provider value={{ status, currentTrackTitle, play, toggle }}>
      <audio ref={audioRef} preload="none" hidden aria-hidden="true" tabIndex={-1} />
      {children}
    </RadioPlayerContext.Provider>
  )
}
