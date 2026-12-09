import { useEffect, useState } from 'react'
import { Activity, Bell, Gamepad2, Headphones, LogOut, Search, ShieldCheck, Sparkles, UserRound, Wrench } from 'lucide-react'
import { getMultiplayerUrl } from './multiplayer-url'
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

type Props = { adminToken: string; onLogout: () => void }

const users = [
  { name: 'Amina Kouassi', id: '20008', balance: 12450 },
  { name: 'Moussa Diallo', id: '20009', balance: 9820 },
  { name: 'Sara Mensah', id: '20010', balance: 7630 },
  { name: 'Lionel Bamba', id: '20011', balance: 5280 },
  { name: 'Nova James', id: '20012', balance: 4170 },
]

const games = [
  { name: 'Dino Duel', level: 92, plays: '12.8k' },
  { name: 'Kiko Quest', level: 84, plays: '10.4k' },
  { name: 'Mémo 5×5', level: 78, plays: '9.7k' },
  { name: 'Chasse aux mots', level: 76, plays: '9.4k' },
  { name: 'Dictée Éclair', level: 74, plays: '9.1k' },
  { name: 'Quiz Arène', level: 73, plays: '9.0k' },
  { name: 'Quiz des logos', level: 72, plays: '8.9k' },
  { name: 'Tape-Tape Arena', level: 70, plays: '8.6k' },
  { name: 'Quantum Duel', level: 68, plays: '8.3k' },
  { name: 'Ping Pong', level: 67, plays: '8.1k' },
  { name: 'Piaf Plume', level: 62, plays: '7.4k' },
  { name: 'Lave Montante', level: 60, plays: '7.1k' },
  { name: 'Pont de la forêt 3D', level: 52, plays: '6.0k' },
  { name: 'Grotte aux Couteaux', level: 47, plays: '5.4k' },
  { name: 'Colonnes du Canyon', level: 45, plays: '5.2k' },
  { name: 'Duel de Troncs', level: 42, plays: '4.8k' },
  { name: 'Échecs 3D', level: 40, plays: '4.6k' },
  { name: 'Cube 2×2 Chrono', level: 38, plays: '4.4k' },
  { name: 'Embuscade', level: 36, plays: '4.1k' },
  { name: 'Moto Taxi Afrique', level: 34, plays: '3.8k' },
  { name: 'Chemin de couleurs 3D', level: 32, plays: '3.5k' },
]

export default function AdminDashboard({ adminToken, onLogout }: Props) {
  const [maintenance, setMaintenance] = useState(false)
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [activeSection, setActiveSection] = useState<'overview' | 'users' | 'support' | 'games' | 'seasonal'>('overview')
  const [adminError, setAdminError] = useState('')

  useEffect(() => {
    let active = true
    async function loadAdminState() {
      try {
        const response = await fetch(`${getMultiplayerUrl()}/api/admin/state`, {
          headers: { Authorization: `Bearer ${adminToken}` },
        })
        if (!response.ok) {
          throw new Error(response.status === 401
            ? 'La session administrateur a expiré. Déconnectez-vous puis reconnectez-vous.'
            : 'Impossible de charger les données administrateur.')
        }
        const state = await response.json() as { maintenanceEnabled?: boolean; supportTickets?: Ticket[] }
        if (!active) return
        setMaintenance(Boolean(state.maintenanceEnabled))
        setTickets(Array.isArray(state.supportTickets) ? state.supportTickets : [])
        setAdminError('')
      } catch (error) {
        if (active) setAdminError(error instanceof Error ? error.message : 'Impossible de charger les données administrateur.')
      }
    }
    void loadAdminState()
    return () => { active = false }
  }, [adminToken])

  async function toggleMaintenance() {
    const enabled = !maintenance
    try {
      const response = await fetch(`${getMultiplayerUrl()}/api/admin/maintenance`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ enabled }),
      })
      const result = await response.json().catch(() => null) as { error?: string; maintenanceEnabled?: boolean } | null
      if (!response.ok) throw new Error(result?.error ?? 'Impossible de modifier la maintenance.')
      setMaintenance(result?.maintenanceEnabled === true)
      setAdminError('')
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : 'Impossible de modifier la maintenance.')
    }
  }

  return (
    <main className="admin-dashboard">
      <aside className="admin-sidebar">
        <div className="admin-brand"><span><ShieldCheck size={20} /></span><strong>CHICAGO</strong><small>ADMIN</small></div>
        <nav>
          <button className={activeSection === 'overview' ? 'is-active' : ''} onClick={() => setActiveSection('overview')}><Activity size={18} /> Vue générale</button>
          <button className={activeSection === 'users' ? 'is-active' : ''} onClick={() => setActiveSection('users')}><UserRound size={18} /> Utilisateurs</button>
          <button className={activeSection === 'games' ? 'is-active' : ''} onClick={() => setActiveSection('games')}><Gamepad2 size={18} /> Jeux</button>
          <button className={activeSection === 'support' ? 'is-active' : ''} onClick={() => setActiveSection('support')}><Headphones size={18} /> Support {tickets.length > 0 && <b>{tickets.length}</b>}</button>
          <button className={activeSection === 'seasonal' ? 'is-active' : ''} onClick={() => setActiveSection('seasonal')}><Sparkles size={18} /> Événements</button>
        </nav>
        <button className="admin-maintenance" onClick={toggleMaintenance}>
          <Wrench size={17} /><span>Maintenance</span><i className={maintenance ? 'is-on' : ''}><b /></i>
        </button>
        <button className="admin-profile" onClick={onLogout}>
          <span>2008</span><div><strong>Administrateur</strong><small>Accès professionnel</small></div><LogOut size={17} />
        </button>
      </aside>

      <section className="admin-workspace">
        <header className="admin-header">
          <div>
            <small>TABLEAU DE CONTRÔLE</small>
            <h1>{activeSection === 'overview' ? 'Vue générale' : activeSection === 'users' ? 'Utilisateurs' : activeSection === 'games' ? 'Jeux les plus joués' : activeSection === 'seasonal' ? 'Événements saisonniers' : 'Demandes support'}</h1>
          </div>
          <div className="admin-header-actions">
            <label><Search size={16} /><input placeholder="Rechercher" /></label>
            <button aria-label="Notifications"><Bell size={18} /><b>{tickets.length}</b></button>
            <button className="admin-avatar" type="button" onClick={onLogout} aria-label="Se déconnecter"><LogOut size={16} /><span>Quitter</span></button>
          </div>
        </header>

        {adminError && <p className="admin-api-error" role="alert">{adminError}</p>}

        {activeSection === 'overview' && (
          <div className="admin-content">
            <div className="admin-stat-grid">
              <article className="admin-stat"><span>Solde total</span><strong>124 320 <small>XOF</small></strong><em>+8,4% ce mois</em></article>
              <article className="admin-stat"><span>Utilisateurs actifs</span><strong>1 284</strong><em>+124 cette semaine</em></article>
              <article className="admin-stat"><span>Temps total joué</span><strong>1 836 h</strong><em>42 min / utilisateur</em></article>
              <article className="admin-stat"><span>Transactions</span><strong>124</strong><em>5 jours restants</em></article>
            </div>
            <div className="admin-grid-main">
              <article className="admin-panel admin-chart-panel">
                <header><div><span>Temps passé sur la plateforme</span><strong>+18,6%</strong></div><select defaultValue="month"><option value="week">7 jours</option><option value="month">12 mois</option></select></header>
                <div className="admin-chart" aria-label="Graphique de performance">
                  <div className="admin-chart-y"><span>4h</span><span>3h</span><span>2h</span><span>1h</span><span>0h</span></div>
                  <svg viewBox="0 0 700 210" preserveAspectRatio="none">
                    <defs><linearGradient id="areaBlue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6c7cff" stopOpacity=".32"/><stop offset="1" stopColor="#6c7cff" stopOpacity="0"/></linearGradient></defs>
                    <path d="M0 170 C70 140 80 150 145 125 S230 85 290 112 S380 155 430 92 S520 42 570 78 S650 120 700 34 L700 210 L0 210 Z" fill="url(#areaBlue)"/>
                    <path d="M0 170 C70 140 80 150 145 125 S230 85 290 112 S380 155 430 92 S520 42 570 78 S650 120 700 34" fill="none" stroke="#6577f5" strokeWidth="4"/>
                    <path d="M0 190 C60 180 100 132 155 150 S240 180 300 142 S390 116 450 128 S540 174 590 118 S650 70 700 92" fill="none" stroke="#39b8a0" strokeWidth="3"/>
                  </svg>
                  <div className="admin-chart-x"><span>Jan</span><span>Mar</span><span>Mai</span><span>Jul</span><span>Sep</span><span>Nov</span><span>Dec</span></div>
                </div>
              </article>
              <article className="admin-panel admin-games">
                <header><div><span>Jeux les plus joués</span><strong>Activité globale</strong></div></header>
                <div className="admin-game-list">
                  {games.map((game) => (
                    <div className="admin-game-row" key={game.name}>
                      <div><strong>{game.name}</strong><small>{game.plays} parties</small></div>
                      <div className="admin-liquid"><i style={{ width: `${game.level}%` }}><span /></i></div>
                      <b>{game.level}%</b>
                    </div>
                  ))}
                </div>
              </article>
            </div>
          </div>
        )}

        {activeSection === 'users' && (
          <div className="admin-content">
            <article className="admin-panel admin-table">
              <header><div><span>Liste des utilisateurs</span><strong>Soldes et profils</strong></div></header>
              <div className="admin-table-head"><b>Utilisateur</b><b>ID</b><b>Solde</b><b>Statut</b></div>
              {users.map((user) => (
                <div className="admin-table-row" key={user.id}><span><i>{user.name.slice(0, 1)}</i><strong>{user.name}</strong></span><span>{user.id}</span><strong>{user.balance.toLocaleString('fr-FR')} XOF</strong><em>Actif</em></div>
              ))}
            </article>
          </div>
        )}

        {activeSection === 'games' && (
          <div className="admin-content"><article className="admin-panel admin-games admin-games-full"><header><span>Classement des jeux</span></header><div className="admin-game-list">{games.map((game) => <div className="admin-game-row" key={game.name}><div><strong>{game.name}</strong><small>{game.plays} parties</small></div><div className="admin-liquid"><i style={{ width: `${game.level}%` }}><span /></i></div><b>{game.level}%</b></div>)}</div></article></div>
        )}

        {activeSection === 'support' && (
          <div className="admin-content">
            <article className="admin-panel admin-support">
              <header><div><span>Boîte de demandes</span><strong>{tickets.length} demandes reçues</strong></div></header>
              {tickets.length === 0 ? (
                <div className="admin-empty"><Headphones size={42} /><strong>Aucune demande</strong><span>Les problèmes et questions des utilisateurs apparaîtront ici.</span></div>
              ) : tickets.map((ticket) => (
                <div className="admin-ticket" key={ticket.id}><span><i>{ticket.name.slice(0, 1).toUpperCase()}</i></span><div><strong>{ticket.subject}</strong><small>{ticket.name} · {ticket.id}</small><p>{ticket.message}</p></div><em>Nouveau</em></div>
              ))}
            </article>
          </div>
        )}
        {activeSection === 'seasonal' && <SeasonalEventsAdmin adminToken={adminToken} />}
      </section>
      <div className="admin-mobile-actions" aria-label="Actions administrateur">
        <button type="button" className="admin-mobile-maintenance" onClick={toggleMaintenance} aria-label="Activer ou désactiver la maintenance">
          <Wrench size={20} /><span>{maintenance ? 'Maintenance active' : 'Maintenance'}</span>
        </button>
        <button type="button" className="admin-mobile-logout" onClick={onLogout} aria-label="Se déconnecter">
          <LogOut size={21} /><span>Quitter</span>
        </button>
      </div>
    </main>
  )
}
