import { useEffect, useState } from 'react'
import { ArrowRight, Award, Crown, Gem, LogOut, Medal, Plus, RefreshCw, Shield, Star, Trophy, User } from 'lucide-react'
import { getAuthApiBaseUrl } from './multiplayer-url'
import { playCoinShowerSound } from './ui-interaction-audio'

type AccountHomeDashboardProps = {
  view?: 'home' | 'trophies'
  profileName: string
  profileImage: string | null
  balance: number
  animationTrigger: number
  bonusBalance: string
  bonusError: string
  onDeposit: () => void
  onWithdraw: () => void
  onLogout: () => void
}

const levels = [
  { id: 'star', name: 'Étoile néon', threshold: 5_000, icon: Star },
  { id: 'diamond', name: 'Diamant de cristal', threshold: 10_000, icon: Gem },
  { id: 'shield', name: 'Bouclier gardien', threshold: 15_000, icon: Shield },
  { id: 'cup', name: 'Coupe du champion', threshold: 20_000, icon: Trophy },
  { id: 'crown', name: 'Couronne royale', threshold: 25_000, icon: Crown },
  { id: 'eagle', name: 'Aigle légendaire', threshold: 50_000, icon: Award },
] as const

type ProgressionState =
  | { status: 'loading' }
  | { status: 'unauthenticated' }
  | { status: 'error' }
  | { status: 'ready'; netGains: number; peakNetGains: number }

function formatXof(amount: number) {
  return new Intl.NumberFormat('fr-FR').format(amount)
}

export default function AccountHomeDashboard({
  view = 'home',
  profileName,
  profileImage,
  balance,
  animationTrigger,
  bonusBalance,
  bonusError,
  onDeposit,
  onWithdraw,
  onLogout,
}: AccountHomeDashboardProps) {
  const [progression, setProgression] = useState<ProgressionState>({ status: 'loading' })
  const [retryCount, setRetryCount] = useState(0)
  const animationKey = `${animationTrigger}:${balance}`
  const [balanceAnimation, setBalanceAnimation] = useState({ key: '', progress: 0 })
  const animationProgress = balanceAnimation.key === animationKey ? balanceAnimation.progress : 0
  const visibleCoinCount = Math.floor(animationProgress * 10)
  const animatedBalance = Math.round(balance * (1 - Math.pow(1 - animationProgress, 3)))

  useEffect(() => {
    const controller = new AbortController()

    async function loadProgression() {
      try {
        const response = await fetch(`${getAuthApiBaseUrl()}/api/auth/progression`, {
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
        })
        if (response.status === 401) {
          setProgression({ status: 'unauthenticated' })
          return
        }
        if (!response.ok) throw new Error('Progression request failed.')

        const data: unknown = await response.json()
        if (typeof data !== 'object' || data === null
          || !('netGains' in data) || typeof data.netGains !== 'number'
          || !Number.isSafeInteger(data.netGains)
          || !('peakNetGains' in data) || typeof data.peakNetGains !== 'number'
          || !Number.isSafeInteger(data.peakNetGains) || data.peakNetGains < 0) {
          throw new Error('Invalid progression response.')
        }
        setProgression({ status: 'ready', netGains: data.netGains, peakNetGains: data.peakNetGains })
      } catch {
        if (!controller.signal.aborted) setProgression({ status: 'error' })
      }
    }

    void loadProgression()
    return () => controller.abort()
  }, [retryCount])

  const levelNetGains = progression.status === 'ready' ? progression.peakNetGains : 0
  const currentLevelIndex = progression.status !== 'ready'
    ? -1
    : levels.reduce((current, level, index) => levelNetGains >= level.threshold ? index : current, -1)
  const currentLevel = currentLevelIndex < 0 ? null : levels[currentLevelIndex] ?? null
  const nextLevel = levels[currentLevelIndex + 1]
  const progressStart = currentLevel?.threshold ?? 0
  const progressPercent = !nextLevel
    ? 100
    : Math.min(100, Math.max(0, ((levelNetGains - progressStart) / (nextLevel.threshold - progressStart)) * 100))
  const Icon = currentLevel?.icon ?? Medal
  const retryProgression = () => {
    setProgression({ status: 'loading' })
    setRetryCount((count) => count + 1)
  }

  useEffect(() => {
    let frame = 0
    let startTime: number | null = null
    let filledCoinCount = 0
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const animateBalance = (now: number) => {
      startTime ??= now
      const progress = reduceMotion ? 1 : Math.min(1, (now - startTime) / 1900)
      const nextFilledCoinCount = Math.floor(progress * 10)
      if (!reduceMotion) {
        if (filledCoinCount === 0 && nextFilledCoinCount > 0) {
          playCoinShowerSound()
        }
        filledCoinCount = nextFilledCoinCount
      } else {
        filledCoinCount = nextFilledCoinCount
      }
      setBalanceAnimation({ key: animationKey, progress })
      if (progress < 1) frame = window.requestAnimationFrame(animateBalance)
    }

    frame = window.requestAnimationFrame(animateBalance)
    return () => window.cancelAnimationFrame(frame)
  }, [animationKey])

  return (
    <main className="account-home-dashboard-page">
      <div className="account-home-dashboard-content">
        <header className="account-home-dashboard-header">
          <div className="account-home-profile">
            <span className="account-home-avatar" aria-hidden="true">
              {profileImage ? <img src={profileImage} alt="" /> : <User size={22} />}
            </span>
            <div className="account-home-profile-copy">
              <p className="account-home-eyebrow">{view === 'trophies' ? 'RÉCOMPENSES' : 'MON COMPTE'}</p>
              <h1>{view === 'trophies' ? 'Mes trophées' : profileName}</h1>
            </div>
          </div>
        </header>

        {view === 'home' && (
          <>
        <section className="account-home-balance-panel" aria-label="Solde du compte">
          <div className="account-home-panel-label">
            <span>Solde disponible</span>
            <span className="account-home-live-indicator"><i /> Mode démo</span>
          </div>
          <div className="account-home-balance-hero">
            <svg className="account-home-balance-coins" viewBox="0 0 130 180" aria-hidden="true">
              {Array.from({ length: 10 }, (_, index) => {
                const y = 144 - index * 16
                return (
                  <g
                    key={y}
                    transform={`translate(0 ${y})`}
                    className={index < visibleCoinCount ? 'is-filled' : ''}
                  >
                    <g className="account-home-coin-drop">
                      <path className="account-home-coin-side" d="M15 0v20c0 7 22 12 50 12s50-5 50-12V0z" />
                      <path d="M40 12v20M65 14v19M90 12v20" />
                      <ellipse className="account-home-coin-top" cx="65" cy="0" rx="50" ry="12" />
                    </g>
                  </g>
                )
              })}
            </svg>
            <p className="account-home-balance-value">
              {formatXof(animatedBalance)}<span> XOF</span>
            </p>
          </div>
          <div className="account-home-bonus-line">
            <span>Bonus disponible</span>
            <strong>{bonusBalance} pts</strong>
          </div>
          {bonusError && <p className="account-home-bonus-error" role="alert">{bonusError}</p>}
        </section>

        <div className="account-home-actions">
          <button className="account-home-action-primary account-home-action-deposit" type="button" onClick={onDeposit}>
            <span>Dépôt</span>
            <Plus size={20} aria-hidden="true" />
          </button>
          <button className="account-home-action-secondary account-home-action-withdraw" type="button" onClick={onWithdraw}>
            <span>Retrait</span>
            <ArrowRight size={20} aria-hidden="true" />
          </button>
        </div>
        <button className="account-home-logout-button account-home-action-secondary" type="button" onClick={onLogout}>
          <LogOut size={18} aria-hidden="true" />
          <span>Déconnexion</span>
        </button>

        <section className="account-home-progress-panel" aria-labelledby="account-progress-title">
          <div className="account-home-section-heading">
            <div>
              <p className="account-home-eyebrow">PROGRESSION À VIE</p>
              <h2 id="account-progress-title">Tes niveaux</h2>
            </div>
            <span className={`account-home-current-badge account-level-${currentLevel?.id ?? 'start'}`}>
              <Icon size={18} aria-hidden="true" />
              {currentLevel?.name ?? 'Départ'}
            </span>
          </div>

          <p className="account-home-total-label">Bénéfice net cumulé</p>
          {progression.status === 'ready' ? (
            <p className="account-home-total-value">
              {progression.netGains < 0 ? '-' : ''}{formatXof(Math.abs(progression.netGains))}<span> XOF</span>
            </p>
          ) : progression.status === 'loading' ? (
            <p className="account-home-total-placeholder" role="status">Chargement de ta progression…</p>
          ) : progression.status === 'unauthenticated' ? (
            <p className="account-home-total-placeholder" role="status">Connecte-toi pour activer le suivi de tes gains.</p>
          ) : (
            <div className="account-home-total-error" role="alert">
              <span>Progression temporairement indisponible.</span>
              <button type="button" onClick={retryProgression}>
                <RefreshCw size={14} aria-hidden="true" /> Réessayer
              </button>
            </div>
          )}
          {progression.status === 'ready' && (
            <p className="account-home-record-note">
              Record de bénéfice net validé : {formatXof(progression.peakNetGains)} XOF.
            </p>
          )}

          <div className="account-home-level-progress">
            <div className="account-home-progress-track" role="progressbar"
              aria-label={`Progression vers le niveau ${nextLevel?.name ?? 'maximum'}`}
              aria-valuemin={0} aria-valuemax={100} aria-valuenow={progression.status === 'ready' ? Math.round(progressPercent) : 0}>
              <span style={{ width: `${progression.status === 'ready' ? progressPercent : 0}%` }} />
            </div>
            <div className="account-home-progress-caption">
              <span>{currentLevel?.name ?? 'Départ'}</span>
              {nextLevel ? (
                progression.status === 'ready' ? (
                  <span>Encore {formatXof(Math.max(0, nextLevel.threshold - levelNetGains))} XOF pour {nextLevel.name}</span>
                ) : <span>Prochain niveau : {nextLevel.name}</span>
              ) : <span>Niveau maximum atteint</span>}
            </div>
          </div>
        </section>
          </>
        )}

        {view === 'trophies' && (
        <section className="account-home-trophies-panel" aria-labelledby="account-trophies-title">
          <div className="account-home-section-heading account-home-trophies-heading">
            <h2 className="sr-only" id="account-trophies-title">Mes trophées</h2>
            <span className="account-home-trophy-count">
              {progression.status === 'ready'
                ? `${levels.filter((level) => levelNetGains >= level.threshold).length}/${levels.length}`
                : `—/${levels.length}`}
            </span>
          </div>
          <div className="account-home-trophy-list">
            {levels.map((level, index) => {
              const LevelIcon = level.icon
              const unlocked = progression.status === 'ready'
                && levelNetGains >= level.threshold
              const current = progression.status === 'ready' && index === currentLevelIndex
              return (
                <article
                  key={level.id}
                  className={`account-home-trophy-card${unlocked ? ' is-unlocked' : ''}${current ? ' is-current' : ''}`}
                >
                  <span className={`account-home-trophy-icon account-level-${level.id}`}>
                    <LevelIcon size={21} aria-hidden="true" />
                  </span>
                  <span className="account-home-trophy-copy">
                    <strong>{level.name}</strong>
                    <small>{formatXof(level.threshold)} XOF nets</small>
                  </span>
                  <span className="account-home-trophy-status">
                    {unlocked ? 'Obtenu' : progression.status === 'loading' ? '…' : 'Verrouillé'}
                  </span>
                </article>
              )
            })}
          </div>
          <p className="account-home-trophy-note">Les mises et récompenses des parties terminées sont prises en compte. Dépôts et retraits exclus.</p>
        </section>
        )}
      </div>
    </main>
  )
}
