import { useEffect, useRef } from 'react'
import { useAudioSettings } from './AudioSettingsContext'

const interactiveSelector = 'button, a, [role="button"], input[type="button"], input[type="submit"], summary'

export default function InterfaceClickFeedback() {
  const { clickSoundsEnabled } = useAudioSettings()
  const enabledRef = useRef(true)
  const contextRef = useRef<AudioContext | null>(null)
  enabledRef.current = clickSoundsEnabled

  useEffect(() => {
    const handleInteraction = (event: Event) => {
      if (event.type === 'click' && (event as MouseEvent).detail !== 0) return
      const source = event.target
      const element = source instanceof Element ? source.closest<HTMLElement>(interactiveSelector) : null
      if (!element || element.matches(':disabled') || element.getAttribute('aria-disabled') === 'true') return

      element.classList.remove('interface-click-feedback')
      void element.offsetWidth
      element.classList.add('interface-click-feedback')
      if (!enabledRef.current || element.closest('[data-click-sound="off"]')) return

      try {
        const context = contextRef.current ?? new window.AudioContext()
        contextRef.current = context
        const play = () => {
          if (context.state !== 'running') return
          const now = context.currentTime
          const oscillator = context.createOscillator()
          const gain = context.createGain()
          oscillator.type = 'sine'
          oscillator.frequency.setValueAtTime(760, now)
          oscillator.frequency.exponentialRampToValueAtTime(520, now + 0.055)
          gain.gain.setValueAtTime(0.0001, now)
          gain.gain.exponentialRampToValueAtTime(0.055, now + 0.006)
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07)
          oscillator.connect(gain)
          gain.connect(context.destination)
          oscillator.onended = () => {
            oscillator.disconnect()
            gain.disconnect()
          }
          oscillator.start(now)
          oscillator.stop(now + 0.075)
        }

        if (context.state === 'running') play()
        else void context.resume().then(play).catch((error: unknown) => {
          console.error('Unable to play the interface click sound:', error)
        })
      } catch (error) {
        console.error('Unable to initialize the interface click sound:', error)
      }
    }

    document.addEventListener('pointerdown', handleInteraction, true)
    document.addEventListener('click', handleInteraction, true)
    return () => {
      document.removeEventListener('pointerdown', handleInteraction, true)
      document.removeEventListener('click', handleInteraction, true)
      const context = contextRef.current
      contextRef.current = null
      if (context && context.state !== 'closed') {
        void context.close().catch((error: unknown) => {
          console.error('Unable to close the interface click audio context:', error)
        })
      }
    }
  }, [])

  return null
}
