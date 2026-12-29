type UiInteractionSound = 'click' | 'touch' | 'open' | 'close' | 'scroll'

type UiSoundNote = {
  frequency: number
  endFrequency: number
  duration: number
  delay: number
  volume: number
  waveform: OscillatorType
}

const uiSoundNotes: Record<UiInteractionSound, UiSoundNote[]> = {
  click: [{ frequency: 760, endFrequency: 520, duration: 0.065, delay: 0, volume: 0.72, waveform: 'triangle' }],
  touch: [{ frequency: 420, endFrequency: 280, duration: 0.095, delay: 0, volume: 0.78, waveform: 'sine' }],
  open: [
    { frequency: 480, endFrequency: 620, duration: 0.11, delay: 0, volume: 0.66, waveform: 'triangle' },
    { frequency: 720, endFrequency: 880, duration: 0.14, delay: 0.075, volume: 0.6, waveform: 'sine' },
  ],
  close: [
    { frequency: 640, endFrequency: 470, duration: 0.1, delay: 0, volume: 0.58, waveform: 'triangle' },
    { frequency: 420, endFrequency: 330, duration: 0.11, delay: 0.045, volume: 0.48, waveform: 'sine' },
  ],
  scroll: [{ frequency: 980, endFrequency: 660, duration: 0.055, delay: 0, volume: 0.42, waveform: 'sine' }],
}

let audioContext: AudioContext | null = null
let outputGain: GainNode | null = null
let coinSamplePromise: Promise<AudioBuffer> | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || !window.AudioContext) return null
  if (audioContext && audioContext.state !== 'closed') return audioContext

  try {
    audioContext = new window.AudioContext()
    outputGain = audioContext.createGain()
    outputGain.gain.value = 0.68
    const limiter = audioContext.createDynamicsCompressor()
    limiter.threshold.value = -8
    limiter.knee.value = 6
    limiter.ratio.value = 8
    outputGain.connect(limiter)
    limiter.connect(audioContext.destination)
    return audioContext
  } catch (error) {
    console.warn('Unable to initialize Chicago interface audio.', error)
    return null
  }
}

export function prepareUiInteractionAudio(): void {
  const context = getAudioContext()
  if (!context || context.state !== 'suspended') return

  void context.resume().catch((error: unknown) => {
    console.warn('Unable to enable Chicago interface audio.', error)
  })
}

function loadCoinSample(context: AudioContext): Promise<AudioBuffer> {
  if (!coinSamplePromise) {
    // Mixkit "Clinking coins" sample, under the Mixkit Free Sound Effects License.
    coinSamplePromise = fetch(`${import.meta.env.BASE_URL}audio/coin-clinking.mp3`)
      .then((response) => {
        if (!response.ok) throw new Error(`Coin sound request failed (${response.status}).`)
        return response.arrayBuffer()
      })
      .then((data) => context.decodeAudioData(data))
      .catch((error: unknown) => {
        coinSamplePromise = null
        throw error
      })
  }
  return coinSamplePromise
}

export function playCoinShowerSound(): void {
  const context = getAudioContext()
  if (!context || context.state === 'closed') return

  const play = () => {
    if (context.state !== 'running') return
    void loadCoinSample(context).then((buffer) => {
      const destination = outputGain
      if (context.state !== 'running' || !destination) return

      const startAt = context.currentTime + 0.01
      for (let index = 0; index < 12; index += 1) {
        const source = context.createBufferSource()
        const voiceGain = context.createGain()
        const noteStart = startAt + index * 0.12 + Math.random() * 0.045

        source.buffer = buffer
        source.playbackRate.setValueAtTime(0.85 + Math.random() * 0.3, noteStart)
        voiceGain.gain.setValueAtTime(0.0001, noteStart)
        voiceGain.gain.linearRampToValueAtTime(0.13 + Math.random() * 0.045, noteStart + 0.01)
        source.connect(voiceGain)
        voiceGain.connect(destination)
        source.onended = () => {
          source.disconnect()
          voiceGain.disconnect()
        }
        source.start(noteStart)
      }
    }).catch((error: unknown) => {
      console.warn('Unable to load Chicago coin sound.', error)
    })
  }

  if (context.state === 'running') {
    play()
    return
  }

  void context.resume().then(play).catch((error: unknown) => {
    console.warn('Unable to enable Chicago coin sound.', error)
  })
}

export function playUiInteractionSound(sound: UiInteractionSound): void {
  const context = getAudioContext()
  if (!context || !outputGain || context.state === 'closed') return

  const schedule = () => {
    const destination = outputGain
    if (context.state !== 'running' || !destination) return
    const startAt = context.currentTime + 0.005

    uiSoundNotes[sound].forEach((note) => {
      const oscillator = context.createOscillator()
      const envelope = context.createGain()
      const noteStart = startAt + note.delay
      const noteEnd = noteStart + note.duration

      oscillator.type = note.waveform
      oscillator.frequency.setValueAtTime(note.frequency, noteStart)
      oscillator.frequency.exponentialRampToValueAtTime(note.endFrequency, noteEnd)
      envelope.gain.setValueAtTime(0.0001, noteStart)
      envelope.gain.linearRampToValueAtTime(note.volume, noteStart + 0.008)
      envelope.gain.exponentialRampToValueAtTime(0.0001, noteEnd)
      oscillator.connect(envelope)
      envelope.connect(destination)
      oscillator.start(noteStart)
      oscillator.stop(noteEnd + 0.01)
    })
  }

  if (context.state === 'running') {
    schedule()
    return
  }

  void context.resume().then(schedule).catch((error: unknown) => {
    console.warn('Unable to play Chicago interface audio.', error)
  })
}
