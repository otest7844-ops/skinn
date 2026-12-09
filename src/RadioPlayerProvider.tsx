import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { RadioPlayerContext, type RadioPlaybackStatus } from './RadioPlayerContext'

const radioTracks = [
  { title: 'Rae Sremmurd — Not So Bad', src: '/audio/radio/track-01.mp3' },
  { title: 'Skillibeng — Whap Whap', src: '/audio/radio/track-02.mp3' },
  { title: 'Himra — Freestyle Drill Ivoire #3', src: '/audio/radio/track-03.mp3' },
  { title: 'Blaqbonez — Big Performer', src: '/audio/radio/track-04.mp3' },
  { title: 'Ruger — Asiwaju', src: '/audio/radio/track-05.mp3' },
  { title: 'Shallipopi — Obapluto', src: '/audio/radio/track-06.mp3' },
  { title: 'Blaqbonez feat. Asake — Ikebe 3000', src: '/audio/radio/track-07.mp3' },
  { title: 'Shallipopi — Free Service', src: '/audio/radio/track-08.mp3' },
  { title: 'Shallipopi — Hightension', src: '/audio/radio/track-09.mp3' },
  { title: 'NBA YoungBoy — Zero IQ Freestyle', src: '/audio/radio/track-10.mp3' },
  { title: 'Mustard feat. Roddy Ricch — Ballin’', src: '/audio/radio/track-11.mp3' },
  { title: 'BADX55 — Abobolais Mignon', src: '/audio/radio/track-12.mp3' },
  { title: 'Fireboy DML — Vibration', src: '/audio/radio/track-13.mp3' },
  { title: 'Kodak Black — Z Look Jamaican', src: '/audio/radio/track-14.mp3' },
  { title: 'Lil Nas X feat. Billy Ray Cyrus — Old Town Road', src: '/audio/radio/track-15.mp3' },
  { title: 'DaBaby feat. Roddy Ricch — Rockstar', src: '/audio/radio/track-16.mp3' },
  { title: 'Lil Tecca — Ransom', src: '/audio/radio/track-17.mp3' },
  { title: 'Amadou & Mariam — Je pense à toi', src: '/audio/radio/track-18.mp3' },
  { title: 'Zaho feat. Amadou & Mariam — Ma chérie', src: '/audio/radio/track-19.mp3' },
  { title: 'Kodak Black feat. DJ E Money & G6Reddot — By Myself', src: '/audio/radio/track-20.mp3' },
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
