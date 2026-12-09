import { Hourglass } from 'lucide-react'
import './ArcadeOnline.css'

type CountdownProfile = {
  label: string
  name: string
  avatar: string
  status: string
}

export default function ArcadeCountdownOverlay({
  seconds,
  label,
  gameTitle,
  selfProfile,
  opponentProfile,
}: {
  seconds: number
  label: string
  gameTitle: string
  selfProfile: CountdownProfile
  opponentProfile: CountdownProfile
}) {
  return (
    <div className="arcade-countdown-overlay">
      <div className="arcade-countdown-overlay-panel">
        <span className="arcade-countdown-overlay-label">{label}</span>
        <div className="arcade-countdown-players">
          <div className="arcade-countdown-player is-self">
            <img src={selfProfile.avatar} alt="" />
            <div className="arcade-countdown-player-copy">
              <span>{selfProfile.label}</span>
              <strong>{selfProfile.name}</strong>
              <small>{selfProfile.status}</small>
            </div>
          </div>
          <span className="arcade-countdown-versus" aria-hidden="true">VS</span>
          <div className="arcade-countdown-player is-opponent">
            <div className="arcade-countdown-player-copy">
              <span>{opponentProfile.label}</span>
              <strong>{opponentProfile.name}</strong>
              <small>{opponentProfile.status}</small>
            </div>
            <img src={opponentProfile.avatar} alt="" />
          </div>
        </div>
        <div className="arcade-countdown-clock">
          <Hourglass className="arcade-countdown-hourglass" aria-hidden="true" />
          <strong
            className="arcade-countdown-seconds"
            role="status"
            aria-live="polite"
            aria-atomic="true"
            aria-label={`${label} ${seconds}`}
          >
            {seconds}
          </strong>
        </div>
        <span className="arcade-countdown-overlay-game">{gameTitle}</span>
      </div>
    </div>
  )
}
