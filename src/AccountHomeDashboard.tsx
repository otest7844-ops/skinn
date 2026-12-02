import { useEffect, useState } from 'react'
import { Award, Gem, Medal, RefreshCw, Settings, Trophy } from 'lucide-react'
import { getAuthApiBaseUrl } from './multiplayer-url'
import SafariMascot from './SafariMascot'

type AccountHomeDashboardProps = {
  balance: string
  bonusBalance: string
  onDeposit: () => void
  onWithdraw: () => void
  onOpenSettings: () => void
}

const levels = [
  { name: 'Bronze', threshold: 0, icon: Medal },
  { name: 'Argent', threshold: 50_000, icon: Award },
  { name: 'Or', threshold: 250_000, icon: Trophy },
  { name: 'Diamant', threshold: 1_000_000, icon: Gem },
] as const

type ProgressionState =
  | { status: 'loading' }
  | { status: 'unauthenticated' }
  | { status: 'error' }
  | { status: 'ready'; netGains: number }

function formatXof(amount: number) {
  return new Intl.NumberFormat('fr-FR').format(amount)
}

export default function AccountHomeDashboard({
  balance,
  bonusBalance,
  onDeposit,
  onWithdraw,
  onOpenSettings,
}: AccountHomeDashboardProps) {
  const [progression, setProgression] = useState<ProgressionState>({ status: 'loading' })
  const [retryCount, setRetryCount] = useState(0)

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
          || !Number.isSafeInteger(data.netGains)) {
          throw new Error('Invalid progression response.')
        }
        setProgression({ status: 'ready', netGains: data.netGains })
      } catch {
        if (!controller.signal.aborted) setProgression({ status: 'error' })
      }
    }

    void loadProgression()
    return () => controller.abort()
  }, [retryCount])

  const netGains = progression.status === 'ready' ? progression.netGains : null
  const levelNetGains = netGains ?? 0
  const currentLevelIndex = netGains === null
    ? 0
    : levels.reduce((current, level, index) => levelNetGains >= level.threshold ? index : current, 0)
  const currentLevel = levels[currentLevelIndex]
  const nextLevel = levels[currentLevelIndex + 1]
  const progressPercent = !nextLevel
    ? 100
    : Math.min(100, Math.max(0, ((levelNetGains - currentLevel.threshold) / (nextLevel.threshold - currentLevel.threshold)) * 100))
  const Icon = currentLevel.icon
  const retryProgression = () => {
    setProgression({ status: 'loading' })
    setRetryCount((count) => count + 1)
  }

  return (
    <main className="account-home-dashboard-page">
      <div className="account-home-dashboard-content">
        <header className="account-home-dashboard-header">
          <div>
            <p className="account-home-eyebrow">CHICAGO ARCADE</p>
            <h1>Mon compte</h1>
          </div>
          <SafariMascot className="account-home-mascot" />
          <button
            type="button"
            className="account-home-settings-button"
            aria-label="Paramètres du compte"
            onClick={onOpenSettings}
          >
            <Settings size={19} aria-hidden="true" />
          </button>
        </header>

        <section className="account-home-balance-panel" aria-label="Solde du compte">
          <div className="account-home-panel-label">
            <span>Solde disponible</span>
            <span className="account-home-live-indicator"><i /> Mode démo</span>
          </div>
          <p className="account-home-balance-value">{balance}<span> XOF</span></p>
          <div className="account-home-bonus-line">
            <span>Bonus disponible</span>
            <strong>{bonusBalance} XOF</strong>
          </div>
          <div className="account-home-actions">
            <button className="account-home-action-primary" type="button" onClick={onDeposit}>Dépôt</button>
            <button className="account-home-action-secondary" type="button" onClick={onWithdraw}>Retrait</button>
          </div>
        </section>

        <section className="account-home-progress-panel" aria-labelledby="account-progress-title">
          <div className="account-home-section-heading">
            <div>
              <p className="account-home-eyebrow">PROGRESSION À VIE</p>
              <h2 id="account-progress-title">Tes niveaux</h2>
            </div>
            <span className={`account-home-current-badge account-level-${currentLevel.name.toLowerCase()}`}>
              <Icon size={18} aria-hidden="true" />
              {currentLevel.name}
            </span>
          </div>

          <p className="account-home-total-label">Bénéfice net cumulé</p>
          {progression.status === 'ready' ? (
            <p className="account-home-total-value">
              {levelNetGains < 0 ? '-' : ''}{formatXof(Math.abs(levelNetGains))}<span> XOF</span>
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

          <div className="account-home-level-progress">
            <div className="account-home-progress-track" role="progressbar"
              aria-label={`Progression vers le niveau ${nextLevel?.name ?? 'maximum'}`}
              aria-valuemin={0} aria-valuemax={100} aria-valuenow={progression.status === 'ready' ? Math.round(progressPercent) : 0}>
              <span style={{ width: `${progression.status === 'ready' ? progressPercent : 0}%` }} />
            </div>
            <div className="account-home-progress-caption">
              <span>{currentLevel.name}</span>
              {nextLevel ? (
                progression.status === 'ready' ? (
                  <span>Encore {formatXof(Math.max(0, nextLevel.threshold - levelNetGains))} XOF pour {nextLevel.name}</span>
                ) : <span>Prochain niveau : {nextLevel.name}</span>
              ) : <span>Niveau maximum atteint</span>}
            </div>
          </div>
        </section>

        <section className="account-home-trophies-panel" aria-labelledby="account-trophies-title">
          <div className="account-home-section-heading account-home-trophies-heading">
            <div>
              <p className="account-home-eyebrow">RÉCOMPENSES</p>
              <h2 id="account-trophies-title">Mes trophées</h2>
            </div>
            <span className="account-home-trophy-count">
              {progression.status === 'ready'
                ? `${levels.filter((level, index) => index === 0 || levelNetGains >= level.threshold).length}/${levels.length}`
                : `—/${levels.length}`}
            </span>
          </div>
          <div className="account-home-trophy-list">
            {levels.map((level, index) => {
              const LevelIcon = level.icon
              const unlocked = progression.status === 'ready'
                && (index === 0 || levelNetGains >= level.threshold)
              const current = progression.status === 'ready' && index === currentLevelIndex
              return (
                <article
                  key={level.name}
                  className={`account-home-trophy-card${unlocked ? ' is-unlocked' : ''}${current ? ' is-current' : ''}`}
                >
                  <span className={`account-home-trophy-icon account-level-${level.name.toLowerCase()}`}>
                    <LevelIcon size={21} aria-hidden="true" />
                  </span>
                  <span className="account-home-trophy-copy">
                    <strong>{level.name}</strong>
                    <small>{level.threshold === 0 ? 'Niveau de départ' : `${formatXof(level.threshold)} XOF nets`}</small>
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
      </div>
    </main>
  )
}
