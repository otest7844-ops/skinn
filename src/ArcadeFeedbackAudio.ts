import { useCallback, useEffect, useRef } from 'react'

export type ArcadeFeedbackSound = 'search' | 'scroll' | 'match' | 'countdown' | 'win' | 'loss'

type Note = {
  frequency: number
  duration: number
  delay: number
  endFrequency?: number
}

const gameFrequencies: Record<string, number> = {
  'ping-pong': 760,
  'basketball-stars': 520,
  'ball-rush': 680,
  'forest-bridge': 580,
  'damned-maze': 440,
  'princess-race': 720,
  'grotte-aux-couteaux': 470,
  'colonnes-du-canyon': 500,
  'arena-helice': 650,
  'duel-de-troncs': 560,
  'chess-3d': 500,
  embuscade: 410,
  'moto-taxi-afrique': 530,
  'chemin-de-couleurs': 700,
  'duel-de-cartes': 580,
  ghasaq: 360,
  'counter-siege': 390,
  dashbot: 640,
  'piaf-plume': 740,
  'lave-montante': 460,
  'mirror-run': 680,
  'cube-2x2-chrono': 820,
  'dino-duel': 620,
  'kiko-quest': 760,
  'snake-ia': 800,
  'football-19': 580,
  'head-football': 620,
  'striker-3d': 450,
  'tap-tape-arena': 780,
  'memo-5x5': 660,
  'word-search': 620,
  'dictation-duel': 540,
  'quiz-arena': 680,
  'logo-quiz': 700,
}

export function useArcadeFeedbackAudio(game: string) {
  const contextRef = useRef<AudioContext | null>(null)

  const prepare = useCallback(() => {
    if (typeof window === 'undefined' || !window.AudioContext) return

    try {
      contextRef.current ??= new window.AudioContext()
      if (contextRef.current.state === 'suspended') {
        void contextRef.current.resume().catch((error: unknown) => {
          console.warn('Arcade audio could not be resumed:', error)
        })
      }
    } catch (error) {
      console.warn('Arcade audio could not be prepared:', error)
    }
  }, [])

  const play = useCallback((sound: ArcadeFeedbackSound) => {
    const context = contextRef.current
    if (!context) return

    const base = gameFrequencies[game] ?? 600
    const notes: Record<ArcadeFeedbackSound, Note[]> = {
      search: [{ frequency: base * 0.48, endFrequency: base * 0.76, duration: 0.12, delay: 0 }],
      scroll: [{ frequency: base * 1.35, endFrequency: base, duration: 0.055, delay: 0 }],
      match: [
        { frequency: base * 0.9, duration: 0.085, delay: 0 },
        { frequency: base * 1.12, duration: 0.085, delay: 0.09 },
        { frequency: base * 1.42, duration: 0.14, delay: 0.18 },
      ],
      countdown: [{ frequency: base * 0.82, duration: 0.1, delay: 0 }],
      win: [
        { frequency: base, duration: 0.1, delay: 0 },
        { frequency: base * 1.25, duration: 0.1, delay: 0.1 },
        { frequency: base * 1.5, duration: 0.1, delay: 0.2 },
        { frequency: base * 2, duration: 0.2, delay: 0.3 },
      ],
      loss: [
        { frequency: base * 0.78, duration: 0.14, delay: 0 },
        { frequency: base * 0.64, duration: 0.14, delay: 0.15 },
        { frequency: base * 0.48, duration: 0.22, delay: 0.3 },
      ],
    }

    const schedule = () => {
      if (context.state !== 'running') return
      const startAt = context.currentTime + 0.01
      for (const note of notes[sound]) {
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        const noteStart = startAt + note.delay
        const noteEnd = noteStart + note.duration

        oscillator.type = 'square'
        oscillator.frequency.setValueAtTime(note.frequency, noteStart)
        if (note.endFrequency) {
          oscillator.frequency.exponentialRampToValueAtTime(note.endFrequency, noteEnd)
        }
        gain.gain.setValueAtTime(0.0001, noteStart)
        gain.gain.linearRampToValueAtTime(0.035, noteStart + 0.008)
        gain.gain.exponentialRampToValueAtTime(0.0001, noteEnd)
        oscillator.connect(gain)
        gain.connect(context.destination)
        oscillator.start(noteStart)
        oscillator.stop(noteEnd + 0.01)
      }
    }

    if (context.state === 'running') {
      schedule()
      return
    }

    void context.resume().then(() => {
      if (context.state === 'running') schedule()
    }).catch((error: unknown) => {
      console.warn('Arcade sound effect could not be played:', error)
    })
  }, [game])

  useEffect(() => () => {
    const context = contextRef.current
    if (context && context.state !== 'closed') {
      void context.close().catch((error: unknown) => {
        console.warn('Arcade audio context could not be closed:', error)
      })
    }
  }, [])

  return { prepare, play }
}
