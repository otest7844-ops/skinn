import { Volume2, VolumeX } from 'lucide-react'
import { useRadioPlayer } from './RadioPlayerContext'

export default function RadioPlayerButton({ className = '' }: { className?: string }) {
  const { status, currentTrackTitle, toggle } = useRadioPlayer()
  const isPlaying = status === 'playing'
  const label = isPlaying ? 'Couper la musique' : 'Activer la musique'

  return (
    <button
      type="button"
      className={`radio-player-button ${className}`.trim()}
      onClick={toggle}
      aria-label={label}
      aria-pressed={isPlaying}
      title={currentTrackTitle ? `${label} — ${currentTrackTitle}` : label}
    >
      {isPlaying ? <VolumeX size={17} aria-hidden="true" /> : <Volume2 size={17} aria-hidden="true" />}
    </button>
  )
}
