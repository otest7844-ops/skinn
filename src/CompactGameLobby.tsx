import { ArrowRight, LoaderCircle, Search, Users } from 'lucide-react'
import type { FormEvent } from 'react'

type CompactGameLobbyProps = {
  icons: [string, string, string]
  title: string
  connected: boolean
  onSolo?: () => void
  onSearch: () => void
  searching?: boolean
  onCancelSearch?: () => void
  joinOpen: boolean
  onToggleJoin: () => void
  code: string
  onCodeChange: (value: string) => void
  onJoin: (event: FormEvent<HTMLFormElement>) => void
  feedback?: string
}

export default function CompactGameLobby({
  icons,
  title,
  connected,
  onSolo,
  onSearch,
  searching = false,
  onCancelSearch,
  joinOpen,
  onToggleJoin,
  code,
  onCodeChange,
  onJoin,
  feedback,
}: CompactGameLobbyProps) {
  return (
    <div className="arcade-compact-lobby" aria-label={title}>
      <span className="arcade-lobby-eyebrow"><Users size={15} /> 1 CONTRE 1 · EN LIGNE</span>
      <div className="arcade-lobby-game-art" aria-hidden="true">
        {icons.map((icon, index) => <span key={`${icon}-${index}`}>{icon}</span>)}
      </div>
      {onSolo && (
        <button type="button" className="arcade-mode-card arcade-mode-card--solo" onClick={onSolo}>
          <span className="arcade-mode-icon" aria-hidden="true">▶</span>
          <span><strong>Jouer en solo</strong><small>Affrontez le jeu</small></span>
        </button>
      )}
      {searching ? (
        <div className="arcade-matchmaking-status" role="status" aria-live="polite">
          <LoaderCircle size={20} className="arcade-matchmaking-spinner" aria-hidden="true" />
          <span><strong>Recherche d’un adversaire…</strong></span>
          {onCancelSearch && <button type="button" className="arcade-secondary-button" onClick={onCancelSearch}>Annuler</button>}
        </div>
      ) : (
        <div className="arcade-compact-lobby-actions">
          <button type="button" className="arcade-secondary-button" disabled={!connected} onClick={onSearch}>
            <Search size={16} /> Chercher des salons
          </button>
          <button type="button" className="arcade-code-entry-button" aria-expanded={joinOpen} onClick={onToggleJoin}>
            Saisir un code de salle <ArrowRight size={15} />
          </button>
        </div>
      )}
      {joinOpen && !searching && (
        <form className="arcade-join-form" onSubmit={onJoin}>
          <label className="arcade-field">Code de la salle
            <input value={code} maxLength={6} onChange={(event) => onCodeChange(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="ABC123" />
          </label>
          <button type="submit" className="arcade-primary-button" disabled={!connected || code.length !== 6}>Rejoindre</button>
        </form>
      )}
      {!connected && !feedback && <p className="arcade-feedback" role="status">Connexion au serveur multijoueur…</p>}
      {feedback && <p className="arcade-feedback" role="alert">{feedback}</p>}
    </div>
  )
}
