import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useLocalization } from './useLocalization'
import { hideBrokenImage } from './responsive-image'
import { getSafeMatchmakingAvatar } from './matchmaking-profile'

type MatchOutcome = 'win' | 'loss'
type MatchProfile = { name: string; avatar?: string; score?: string }

const particleStyles = Array.from({ length: 48 }, (_, index) => ({
  left: `${(index * 37 + 8) % 100}%`,
  '--pixel-static-y': `${(index * 41) % 100}%`,
  animationDelay: `${-((index * 13) % 47) / 10}s`,
  animationDuration: `${3.2 + (index % 6) * 0.42}s`,
  '--pixel-drift': `${((index * 29) % 120) - 60}px`,
  '--pixel-rotation': `${(index % 2 ? 1 : -1) * (180 + (index % 5) * 90)}deg`,
  '--pixel-size': `${1.2 + (index % 4) * 0.3}rem`,
} as CSSProperties))

function MatchProfileCard({
  profile,
  label,
  isWinner,
  compact = false,
}: {
  profile: MatchProfile
  label: string
  isWinner: boolean
  compact?: boolean
}) {
  const { t } = useLocalization()

  return (
    <article className={`arcade-result-profile${isWinner ? ' is-winner' : ''}${compact ? ' is-compact' : ''}`}>
      <span className="arcade-result-profile-label">{label}</span>
      <div className="arcade-result-profile-identity">
        <div className="arcade-result-profile-avatar">
          <img
            src={getSafeMatchmakingAvatar(profile.avatar)}
            alt=""
            onError={hideBrokenImage}
          />
        </div>
        <h2 title={profile.name}>{profile.name}</h2>
      </div>
      <span className="arcade-result-profile-rank">
        {t('lobby.matchmakingUnranked')}
      </span>
      <div className="arcade-result-profile-performance">
        <span>{t('lobby.resultPerformance')}</span>
        <strong>{profile.score || '—'}</strong>
      </div>
    </article>
  )
}

export default function ArcadeMatchResult({
  outcome,
  gameTitle,
  selfProfile,
  opponentProfile,
  score,
  reward,
  onRematch,
  onReturn,
  rematchDisabled,
}: {
  outcome: MatchOutcome
  gameTitle: string
  selfProfile: MatchProfile
  opponentProfile: MatchProfile
  score?: string | null
  reward?: string | null
  onRematch: () => void
  onReturn: () => void
  rematchDisabled: boolean
}) {
  const { t } = useLocalization()
  const [revealActive, setRevealActive] = useState(true)
  const [secondsRemaining, setSecondsRemaining] = useState(10)
  const continueButtonRef = useRef<HTMLButtonElement>(null)
  const resultHeadingRef = useRef<HTMLHeadingElement>(null)
  const won = outcome === 'win'
  const particles = won ? ['🪙', '💰', '💸', '💵'] : ['😭', '💩', '😢', '😭']

  useEffect(() => {
    if (!revealActive) {
      resultHeadingRef.current?.focus()
      return
    }

    continueButtonRef.current?.focus()
    const deadline = Date.now() + 10_000
    const interval = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      setSecondsRemaining(remaining)
      if (remaining === 0) setRevealActive(false)
    }, 100)

    return () => window.clearInterval(interval)
  }, [revealActive])

  return (
    <section
      className={`arcade-match-result arcade-match-result--casino arcade-match-result--${outcome}`}
      role="region"
      aria-labelledby="arcade-match-result-title"
    >
      <div className="arcade-match-result-rain" aria-hidden="true">
        {particleStyles.map((style, index) => (
          <span className="arcade-match-result-particle" style={style} key={index}>
            {particles[index % particles.length]}
          </span>
        ))}
      </div>
      {revealActive ? (
        <section
          className="arcade-result-versus"
          role="dialog"
          aria-modal="true"
          aria-labelledby="arcade-match-result-title"
          onKeyDown={(event) => {
            if (event.key === 'Escape') setRevealActive(false)
            if (event.key === 'Tab') {
              event.preventDefault()
              continueButtonRef.current?.focus()
            }
          }}
        >
          <header className="arcade-result-versus-header">
            <span>{t('lobby.matchmakingProfiles')}</span>
            <span className="arcade-result-countdown" aria-label={`${t('lobby.resultCountdown')} ${secondsRemaining}`}>
              <strong>{secondsRemaining}</strong>s
            </span>
          </header>
          <div className="arcade-result-versus-heading">
            <span>{gameTitle} · {t('lobby.result')}</span>
            <h1 id="arcade-match-result-title">
              {t(won ? 'lobby.victory' : 'lobby.defeat')}
            </h1>
          </div>
          <div className="arcade-result-profiles">
            <MatchProfileCard
              profile={selfProfile}
              label={t('lobby.matchmakingYourProfile')}
              isWinner={won}
            />
            <span className="arcade-result-versus-mark" aria-hidden="true">VS</span>
            <MatchProfileCard
              profile={opponentProfile}
              label={t('lobby.matchmakingOpponent')}
              isWinner={!won}
            />
          </div>
          <div className="arcade-result-countdown-track" aria-hidden="true">
            <span style={{ width: `${((10 - secondsRemaining) / 10) * 100}%` }} />
          </div>
          <button
            ref={continueButtonRef}
            className="arcade-result-continue"
            type="button"
            onClick={() => setRevealActive(false)}
          >
            {t('lobby.continueToResult')}
          </button>
        </section>
      ) : (
        <div className="arcade-match-result-card">
          <span className="arcade-match-result-eyebrow">{gameTitle} · {t('lobby.result')}</span>
          <div className="arcade-match-result-emblem" aria-hidden="true">{won ? '🏆' : '😭'}</div>
          <h1 id="arcade-match-result-title" ref={resultHeadingRef} tabIndex={-1}>
            {t(won ? 'lobby.victory' : 'lobby.defeat')}
          </h1>
          <p>{t(won ? 'lobby.matchResultWin' : 'lobby.matchResultLoss')}</p>
          <div className="arcade-result-compact-profiles">
            <MatchProfileCard
              profile={selfProfile}
              label={t('lobby.matchmakingYourProfile')}
              isWinner={won}
              compact
            />
            <MatchProfileCard
              profile={opponentProfile}
              label={t('lobby.matchmakingOpponent')}
              isWinner={!won}
              compact
            />
          </div>
          {score && <strong className="arcade-match-result-score">{score}</strong>}
          {won && reward && <strong className="arcade-match-result-reward">+{reward}</strong>}
          <div className="arcade-match-result-actions">
            <button type="button" className="arcade-match-result-rematch" disabled={rematchDisabled} onClick={onRematch}>
              {t('lobby.rematch')}
            </button>
            <button type="button" className="arcade-match-result-return" onClick={onReturn}>
              {t('lobby.return')}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
