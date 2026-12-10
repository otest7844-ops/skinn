import { ArrowLeft } from 'lucide-react'
import RadioPlayerButton from './RadioPlayerButton'
import { applyGameWallpaper } from './game-wallpaper'
import './StandaloneGame.css'

export type StandaloneGameId =
  | 'piaf-plume'
  | 'lave-montante'
  | 'mirror-run'
  | 'click-color'
  | 'tic-tac-toe-cahier'
  | 'word-search-cahier'
  | 'chess-cahier'
  | 'memo-5x5-cahier'

type StandaloneGameProps = {
  game: StandaloneGameId
  title: string
  onClose: () => void
}

export default function StandaloneGame({ game, title, onClose }: StandaloneGameProps) {
  return (
    <main className="standalone-game">
      <iframe
        className="standalone-game-frame"
        src={`/games/${game}.html`}
        title={title}
        allow="autoplay; fullscreen"
        onLoad={(event) => applyGameWallpaper(event.currentTarget)}
      />
      <header className="standalone-game-toolbar">
        <button type="button" onClick={onClose} aria-label={`Quitter ${title}`}>
          <ArrowLeft size={18} />
          <span>Retour</span>
        </button>
        <strong>{title}</strong>
        <RadioPlayerButton className="standalone-game-radio-button" />
        <span>Solo</span>
      </header>
      <p className="game-safety-note">Pièces virtuelles, sans argent réel · 18+</p>
    </main>
  )
}
