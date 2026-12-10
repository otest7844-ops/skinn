import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Cable,
  Bell,
  ChartNoAxesCombined,
  Gamepad2,
  Headphones,
  LogOut,
  ShieldCheck,
  UserRound,
  UsersRound,
  Wrench,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { getMultiplayerUrl } from './multiplayer-url'
import AdminBranches from './AdminBranches'
import SeasonalEventsAdmin from './SeasonalEventsAdmin'
import './AdminDashboard.css'

type Ticket = {
  id: string
  name: string
  subject: string
  message: string
  status: string
  createdAt: string
}

type AnalyticsUser = {
  id: string
  name: string
  createdAt: string
  active: boolean
}

type RegistrationPoint = { week: string; count: number }
type FinancePoint = {
  week: string
  registrations: number
  ssp: number
  mrr: number
  tsp: number
}

type AdminState = {
  maintenanceEnabled: boolean
  supportTickets: Ticket[]
  playActivity: Record<string, number>
  analytics: {
    totalUsers: number
    activeUsers: number
    inactiveUsers: number
    users: AnalyticsUser[]
    registrationTrend: RegistrationPoint[]
  }
  finance: {
    simulated: boolean
    currency: string
    tsp: number
    ssp: number
    mrr: number
    totalWithdrawals: number
    series: FinancePoint[]
  }
}

type PlatformGame = { id: string; title: string }
type Props = { adminToken: string; games: PlatformGame[]; onLogout: () => void }
type AdminSection = 'dashboard' | 'control'
type ControlSection = 'maintenance' | 'users' | 'support' | 'seasonal' | 'branches'

type TrendLine = {
  key: keyof Pick<FinancePoint, 'registrations' | 'ssp' | 'mrr' | 'tsp'>
  label: string
  color: string
  values: number[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isTicket(value: unknown): value is Ticket {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.name === 'string'
    && typeof value.subject === 'string'
    && typeof value.message === 'string'
    && typeof value.status === 'string'
    && typeof value.createdAt === 'string'
}

function isAnalyticsUser(value: unknown): value is AnalyticsUser {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.name === 'string'
    && typeof value.createdAt === 'string'
    && typeof value.active === 'boolean'
}

function isAdminState(value: unknown): value is AdminState {
  if (!isRecord(value) || !isRecord(value.analytics) || !isRecord(value.finance) || !isRecord(value.playActivity)) return false
  const { analytics, finance } = value
  return typeof value.maintenanceEnabled === 'boolean'
    && Array.isArray(value.supportTickets) && value.supportTickets.every(isTicket)
    && Object.values(value.playActivity).every((count) => typeof count === 'number' && Number.isFinite(count))
    && typeof analytics.totalUsers === 'number'
    && typeof analytics.activeUsers === 'number'
    && typeof analytics.inactiveUsers === 'number'
    && Array.isArray(analytics.users) && analytics.users.every(isAnalyticsUser)
    && Array.isArray(analytics.registrationTrend)
    && analytics.registrationTrend.every((point) => isRecord(point)
      && typeof point.week === 'string' && typeof point.count === 'number')
    && typeof finance.simulated === 'boolean'
    && typeof finance.currency === 'string'
    && typeof finance.tsp === 'number'
    && typeof finance.ssp === 'number'
    && typeof finance.mrr === 'number'
    && typeof finance.totalWithdrawals === 'number'
    && Array.isArray(finance.series)
    && finance.series.every((point) => isRecord(point)
      && typeof point.week === 'string'
      && typeof point.registrations === 'number'
      && typeof point.ssp === 'number'
      && typeof point.mrr === 'number'
      && typeof point.tsp === 'number')
}

function formatXof(amount: number) {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} XOF`
}

function formatWeek(week: string) {
  return new Date(`${week}T00:00:00.000Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
}

function makeTrendPath(values: number[]) {
  if (values.length < 2) return ''
  const min = Math.min(...values)
  const range = Math.max(1, Math.max(...values) - min)
  const points = values.map((value, index) => {
    const x = (index / (values.length - 1)) * 1000
    const y = 206 - ((value - min) / range) * 170
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  return `M ${points.join(' L ')}`
}

function MetricCard({
  title,
  value,
  caption,
  icon: Icon,
  tone,
  simulated = false,
}: {
  title: string
  value: string
  caption: string
  icon: LucideIcon
  tone: 'gold' | 'green' | 'red' | 'violet' | 'blue' | 'amber' | 'teal'
  simulated?: boolean
}) {
  return (
    <article className={`admin-stat admin-stat--${tone}`}>
      <div className="admin-stat-heading">
        <span>{title}</span>
        <i><Icon size={17} aria-hidden="true" /></i>
      </div>
      <strong>{value}</strong>
      <small>{simulated ? 'Simulation' : caption}</small>
    </article>
  )
}

export default function AdminDashboard({ adminToken, games, onLogout }: Props) {
  const [state, setState] = useState<AdminState | null>(null)
  const [activeSection, setActiveSection] = useState<AdminSection>('dashboard')
  const [controlSection, setControlSection] = useState<ControlSection>('maintenance')
  const [adminError, setAdminError] = useState('')
  const [maintenanceSaving, setMaintenanceSaving] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function refresh() {
      try {
        const response = await fetch(`${getMultiplayerUrl()}/api/admin/state`, {
          headers: { Authorization: `Bearer ${adminToken}` },
          cache: 'no-store',
          signal: controller.signal,
        })
        const payload: unknown = await response.json().catch(() => null)
        if (!response.ok) {
          throw new Error(response.status === 401
            ? 'La session administrateur a expiré. Reconnectez-vous.'
            : 'Impossible de charger les données administrateur.')
        }
        if (!isAdminState(payload)) throw new Error('Le serveur a renvoyé des données administrateur invalides.')
        if (!active) return
        setState(payload)
        setAdminError('')
      } catch (error) {
        if (!active || controller.signal.aborted) return
        setAdminError(error instanceof Error ? error.message : 'Impossible de charger les données administrateur.')
      }
    }

    void refresh()
    const interval = window.setInterval(() => void refresh(), 30_000)
    return () => {
      active = false
      controller.abort()
      window.clearInterval(interval)
    }
  }, [adminToken])

  const gameRows = useMemo(() => {
    const counts = state?.playActivity ?? {}
    return games
      .map((game) => ({ ...game, plays: counts[game.title] ?? counts[game.id] ?? 0 }))
      .sort((left, right) => right.plays - left.plays || left.title.localeCompare(right.title, 'fr'))
  }, [games, state?.playActivity])

  const maxPlays = Math.max(0, ...gameRows.map((game) => game.plays))
  const ticketCount = state?.supportTickets.length ?? 0
  const trendLines: TrendLine[] = state ? [
    {
      key: 'registrations',
      label: 'Inscriptions',
      color: 'var(--admin-tone-gold)',
      values: state.analytics.registrationTrend.map((point) => point.count),
    },
    { key: 'ssp', label: 'SSP · commission simulée', color: 'var(--admin-tone-violet)', values: state.finance.series.map((point) => point.ssp) },
    { key: 'mrr', label: 'MRR · flux moyen simulé', color: 'var(--admin-tone-teal)', values: state.finance.series.map((point) => point.mrr) },
    { key: 'tsp', label: 'TSP · soldes simulés', color: 'var(--admin-tone-amber)', values: state.finance.series.map((point) => point.tsp) },
  ] : []

  async function toggleMaintenance() {
    if (!state || maintenanceSaving) return
    const enabled = !state.maintenanceEnabled
    setMaintenanceSaving(true)
    setAdminError('')
    try {
      const response = await fetch(`${getMultiplayerUrl()}/api/admin/maintenance`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ enabled }),
      })
      const payload: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        const message = isRecord(payload) && typeof payload.error === 'string'
          ? payload.error
          : 'Impossible de modifier la maintenance.'
        throw new Error(message)
      }
      setState((current) => current ? { ...current, maintenanceEnabled: enabled } : current)
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : 'Impossible de modifier la maintenance.')
    } finally {
      setMaintenanceSaving(false)
    }
  }

  const pageTitle = activeSection === 'dashboard'
    ? 'Tableau de bord'
    : controlSection === 'maintenance'
      ? 'Contrôle du site'
      : controlSection === 'users'
        ? 'Utilisateurs'
        : controlSection === 'support'
          ? 'Demandes support'
          : controlSection === 'branches'
            ? 'Branches et bonus'
          : 'Événements saisonniers'

  return (
    <main className="admin-dashboard">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <span className="admin-brand-mark"><ShieldCheck size={21} aria-hidden="true" /></span>
          <div><strong>CHICAGO</strong><small>ESPACE ADMIN</small></div>
        </div>
        <nav className="admin-sidebar-nav" aria-label="Navigation administrateur">
          <button type="button" className={activeSection === 'dashboard' ? 'is-active' : ''} onClick={() => setActiveSection('dashboard')}>
            <ChartNoAxesCombined size={18} aria-hidden="true" /><span>Dashboard</span>
          </button>
          <button type="button" className={activeSection === 'control' ? 'is-active' : ''} onClick={() => setActiveSection('control')}>
            <Wrench size={18} aria-hidden="true" /><span>Contrôle</span>
            {state?.maintenanceEnabled && <i className="admin-sidebar-alert" aria-label="Maintenance active" />}
          </button>
        </nav>
        <div className="admin-sidebar-status">
          <span className={state?.maintenanceEnabled ? 'is-maintenance' : 'is-online'} />
          {state?.maintenanceEnabled ? 'Maintenance active' : 'Site opérationnel'}
        </div>
        <button type="button" className="admin-profile" onClick={onLogout}>
          <span className="admin-profile-avatar">2K</span>
          <span className="admin-profile-copy"><strong>Administrateur</strong><small>Compte 2008</small></span>
          <LogOut size={17} aria-hidden="true" />
        </button>
      </aside>

      <section className="admin-workspace">
        <header className="admin-header">
          <div>
            <span className="admin-header-kicker">CHICAGO ARCADE · ADMINISTRATION</span>
            <h1>{pageTitle}</h1>
          </div>
          <div className="admin-header-actions">
            <span className={`admin-live-status${state?.maintenanceEnabled ? ' is-maintenance' : ''}`}>
              <i />{state?.maintenanceEnabled ? 'Maintenance' : 'En ligne'}
            </span>
            <button type="button" className="admin-logout-button" onClick={onLogout}>
              <LogOut size={16} aria-hidden="true" /><span>Déconnexion</span>
            </button>
          </div>
        </header>

        {adminError && <p className="admin-api-error" role="alert">{adminError}</p>}

        {activeSection === 'dashboard' && (
          <div className="admin-content">
            <div className="admin-welcome">
              <div><span className="admin-eyebrow">VUE D’ENSEMBLE</span><h2>Activité de la plateforme</h2></div>
              <span className="admin-updated"><Activity size={14} aria-hidden="true" /> Actualisation toutes les 30 s</span>
            </div>
            {state ? (
              <>
                <section className="admin-stat-grid" aria-label="Indicateurs clés">
                  <MetricCard title="Utilisateurs" value={state.analytics.totalUsers.toLocaleString('fr-FR')} caption="Comptes inscrits" icon={UsersRound} tone="gold" />
                  <MetricCard title="Actifs" value={state.analytics.activeUsers.toLocaleString('fr-FR')} caption="Session valide" icon={ArrowUpRight} tone="green" />
                  <MetricCard title="Inactifs" value={state.analytics.inactiveUsers.toLocaleString('fr-FR')} caption="Sans session active" icon={ArrowDownRight} tone="red" />
                  <MetricCard title="Jeux disponibles" value={games.length.toLocaleString('fr-FR')} caption="Catalogue de la plateforme" icon={Gamepad2} tone="blue" />
                  <MetricCard title="TSP · soldes" value={formatXof(state.finance.tsp)} caption="Simulation : solde total" icon={Activity} tone="amber" simulated={state.finance.simulated} />
                  <MetricCard title="SSP · retraits" value={formatXof(state.finance.ssp)} caption="10 % des retraits simulés" icon={ArrowDownRight} tone="violet" simulated={state.finance.simulated} />
                  <MetricCard title="MRR · flux hebdo moyen" value={formatXof(state.finance.mrr)} caption="Moyenne simulée par semaine" icon={ChartNoAxesCombined} tone="teal" simulated={state.finance.simulated} />
                </section>

                <div className="admin-grid-main">
                  <article className="admin-panel admin-chart-panel">
                    <header className="admin-panel-heading">
                      <div><span>Évolution des indicateurs</span><small>12 dernières semaines · tendances normalisées</small></div>
                      <span className="admin-period-badge">12 SEM.</span>
                    </header>
                    <div className="admin-chart-wrap">
                      <div className="admin-chart-grid" aria-hidden="true"><i /><i /><i /><i /></div>
                      <svg className="admin-trend-chart" viewBox="0 0 1000 230" role="img" aria-label="Courbes des inscriptions, SSP, MRR et TSP sur 12 semaines">
                        {trendLines.map((line) => (
                          <path key={line.key} d={makeTrendPath(line.values)} stroke={line.color} />
                        ))}
                      </svg>
                    </div>
                    <div className="admin-chart-weeks" aria-hidden="true">
                      <span>{state.finance.series[0] ? formatWeek(state.finance.series[0].week) : '—'}</span>
                      <span>{state.finance.series[Math.floor(state.finance.series.length / 2)] ? formatWeek(state.finance.series[Math.floor(state.finance.series.length / 2)]!.week) : '—'}</span>
                      <span>{state.finance.series.at(-1) ? formatWeek(state.finance.series.at(-1)!.week) : '—'}</span>
                    </div>
                    <div className="admin-chart-legend">
                      {trendLines.map((line) => (
                        <span key={line.key}><i style={{ backgroundColor: line.color }} />{line.label}</span>
                      ))}
                    </div>
                    {state.finance.simulated && <p className="admin-simulation-note">Les courbes SSP, MRR et TSP sont simulées. Les inscriptions proviennent des comptes enregistrés.</p>}
                  </article>

                  <article className="admin-panel admin-games-panel">
                    <header className="admin-panel-heading">
                      <div><span>Jeux les plus joués</span><small>{games.length} jeux au catalogue</small></div>
                      <Gamepad2 size={18} aria-hidden="true" />
                    </header>
                    {gameRows.length ? (
                      <div className="admin-game-list">
                        {gameRows.slice(0, 7).map((game, index) => (
                          <div className="admin-game-row" key={game.id}>
                            <span className="admin-game-rank">{String(index + 1).padStart(2, '0')}</span>
                            <div className="admin-game-detail"><strong>{game.title}</strong><small>{game.plays.toLocaleString('fr-FR')} parties</small></div>
                            <div className="admin-game-bar" role="img" aria-label={`${game.title} : ${game.plays} parties`}>
                              <i style={{ width: `${maxPlays ? (game.plays / maxPlays) * 100 : 0}%` }} />
                            </div>
                          </div>
                        ))}
                        {maxPlays === 0 && <p className="admin-empty-note">Les parties apparaîtront ici au lancement des jeux.</p>}
                      </div>
                    ) : <p className="admin-empty-note">Aucun jeu dans le catalogue.</p>}
                  </article>
                </div>
              </>
            ) : (
              <div className="admin-loading" role="status">Chargement des indicateurs…</div>
            )}
          </div>
        )}

        {activeSection === 'control' && (
          <div className="admin-content">
            <nav className="admin-control-nav" aria-label="Outils de contrôle">
              <button type="button" className={controlSection === 'maintenance' ? 'is-active' : ''} onClick={() => setControlSection('maintenance')}><Wrench size={16} />Maintenance</button>
              <button type="button" className={controlSection === 'users' ? 'is-active' : ''} onClick={() => setControlSection('users')}><UserRound size={16} />Utilisateurs</button>
              <button type="button" className={controlSection === 'support' ? 'is-active' : ''} onClick={() => setControlSection('support')}><Headphones size={16} />Support{ticketCount > 0 && <b>{ticketCount}</b>}</button>
              <button type="button" className={controlSection === 'branches' ? 'is-active' : ''} onClick={() => setControlSection('branches')}><Cable size={16} />Branches</button>
              <button type="button" className={controlSection === 'seasonal' ? 'is-active' : ''} onClick={() => setControlSection('seasonal')}><Bell size={16} />Événements</button>
            </nav>

            {controlSection === 'maintenance' && (
              <article className="admin-panel admin-maintenance-panel">
                <div className="admin-maintenance-icon"><Wrench size={22} aria-hidden="true" /></div>
                <div className="admin-maintenance-copy">
                  <span className="admin-eyebrow">DISPONIBILITÉ DU SITE</span>
                  <h2>{state?.maintenanceEnabled ? 'Le site est en maintenance' : 'Le site est accessible'}</h2>
                  <p>{state?.maintenanceEnabled
                    ? 'Les joueurs voient la page « Site en réparation, veuillez patienter ». Désactivez la maintenance lorsque le site est prêt.'
                    : 'Activer la maintenance affiche une page de réparation à tous les visiteurs et joueurs.'}</p>
                  <span className={`admin-maintenance-state${state?.maintenanceEnabled ? ' is-on' : ''}`}>
                    <i />{state?.maintenanceEnabled ? 'Maintenance activée' : 'Fonctionnement normal'}
                  </span>
                </div>
                <button
                  type="button"
                  className={`admin-maintenance-toggle${state?.maintenanceEnabled ? ' is-on' : ''}`}
                  role="switch"
                  aria-checked={state?.maintenanceEnabled ?? false}
                  aria-label="Activer le mode maintenance pour tout le site"
                  disabled={!state || maintenanceSaving}
                  onClick={() => void toggleMaintenance()}
                >
                  <i />
                </button>
              </article>
            )}

            {controlSection === 'users' && (
              <article className="admin-panel admin-users-panel">
                <header className="admin-panel-heading">
                  <div><span>Comptes utilisateurs</span><small>{state?.analytics.totalUsers ?? 0} comptes · liste des 100 derniers</small></div>
                </header>
                <div className="admin-table-scroll">
                  <div className="admin-table-head"><span>Utilisateur</span><span>Identifiant</span><span>Inscription</span><span>Statut</span></div>
                  {state?.analytics.users.map((user) => (
                    <div className="admin-table-row" key={user.id}>
                      <strong><i>{user.name.slice(0, 1).toLocaleUpperCase('fr-FR')}</i>{user.name}</strong>
                      <span>{user.id}</span>
                      <span>{new Date(user.createdAt).toLocaleDateString('fr-FR')}</span>
                      <em className={user.active ? 'is-active' : 'is-inactive'}><i />{user.active ? 'Actif' : 'Inactif'}</em>
                    </div>
                  ))}
                  {state?.analytics.users.length === 0 && <p className="admin-empty-note">Aucun compte utilisateur inscrit pour le moment.</p>}
                </div>
              </article>
            )}

            {controlSection === 'support' && (
              <article className="admin-panel admin-support-panel">
                <header className="admin-panel-heading"><div><span>Demandes reçues</span><small>{ticketCount} tickets de support</small></div></header>
                {state?.supportTickets.length ? state.supportTickets.map((ticket) => (
                  <div className="admin-ticket" key={ticket.id}>
                    <span className="admin-ticket-avatar">{ticket.name.slice(0, 1).toLocaleUpperCase('fr-FR')}</span>
                    <div><strong>{ticket.subject}</strong><small>{ticket.name} · {ticket.id}</small><p>{ticket.message}</p></div>
                    <time>{new Date(ticket.createdAt).toLocaleDateString('fr-FR')}</time>
                  </div>
                )) : <p className="admin-empty-note">Aucune demande de support.</p>}
              </article>
            )}

            {controlSection === 'seasonal' && <SeasonalEventsAdmin adminToken={adminToken} />}
            {controlSection === 'branches' && <AdminBranches adminToken={adminToken} />}
          </div>
        )}
      </section>
    </main>
  )
}
