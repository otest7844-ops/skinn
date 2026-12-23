import { useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import { Gamepad2, Users } from 'lucide-react'
import { deferMultiplayerSocketConnect, getMultiplayerSocketOptions, getMultiplayerUrl } from './multiplayer-url'
import { getDemoWalletId } from './demo-wallet'
import { getResponsiveImageProps, hideBrokenImage } from './responsive-image'
import { useLocalization } from './useLocalization'
import { isArcadeGameId } from './arcade-game-ids'

const ONLINE_GAME_IDS = new Set([
  'tic-tac-toe',
  'football-19',
  'head-football',
  'striker-3d',
  'tap-tape-arena',
  'memo-5x5',
  'click-color',
  'word-search',
  'dictation-duel',
  'quiz-arena',
  'logo-quiz',
])

export type PublicRoom = {
  code: string
  game: string
  phase: 'waiting' | 'countdown'
  host: string
  players: number
  stake: number
}

const TITLES: Record<string, string> = {
  'tic-tac-toe': 'Quantum Duel',
  'tap-tape-arena': 'Tape-Tape Arena',
  'memo-5x5': 'Mémo 5×5',
  'click-color': 'Clique Couleur',
  'word-search': 'Chasse aux mots',
  'quiz-arena': 'Quiz Arène',
  'logo-quiz': 'Quiz des logos',
  'forest-bridge': 'Pont de la forêt 3D',
  'chess-3d': 'Échecs 3D',
  embuscade: 'Embuscade',
  'chemin-de-couleurs': 'Chemin de couleurs 3D',
  'duel-de-cartes': 'Duel de cartes 3D',
  'mirror-run': 'Mirror Run',
  'cube-2x2-chrono': 'Cube 2×2 Chrono',
  'kiko-quest': 'Kiko Quest',
  'snake-ia': 'Snake contre l’IA',
}

const IMAGES: Record<string, string> = {
  'tic-tac-toe': '/images/game-tic-tac-toe-neon.webp',
  'tap-tape-arena': '/images/tape-tape-arena.jpg',
  'memo-5x5': '/images/memo-5x5.jpg',
  'click-color': '/images/game-card-colors.jpg',
  'word-search': '/images/game-word-search-glow.webp',
  'quiz-arena': '/images/game-quiz-neon.webp',
  'logo-quiz': '/images/logo-quiz-cover.svg',
  'forest-bridge': '/images/forest-bridge.jpg',
  'chess-3d': '/images/game-chess-neon.webp',
  embuscade: '/images/game-embuscade-sniper.webp',
  'chemin-de-couleurs': '/images/chemin-de-couleurs.jpg',
  'duel-de-cartes': '/images/duel-de-cartes.jpg',
  'mirror-run': '/images/mirror-run.svg',
  'cube-2x2-chrono': '/images/game-cube-2x2-color.webp',
  'kiko-quest': '/images/forest-bridge.jpg',
  'snake-ia': '/images/game-snake-apple.webp',
}

export default function PublicRooms({
  onJoin,
  onWalletBalance,
}: {
  onJoin: (room: PublicRoom) => void
  onWalletBalance: (balance: number) => void
}) {
  const { t, formatAmount, gameTitle } = useLocalization()
  const [arenaRooms, setArenaRooms] = useState<PublicRoom[]>([])
  const [connected, setConnected] = useState(false)
  const rooms = arenaRooms

  useEffect(() => {
    const socket = io(getMultiplayerUrl(), {
      reconnection: true,
      reconnectionAttempts: 8,
      timeout: 8000,
      withCredentials: true,
      ...getMultiplayerSocketOptions(),
    })
    const cancelSocketConnect = deferMultiplayerSocketConnect(socket)
    socket.on('connect', () => {
      setConnected(true)
      socket.emit('arena:public-rooms:request')
      socket.emit('arena:demo-wallet:request', { walletId: getDemoWalletId() })
    })
    socket.on('disconnect', () => setConnected(false))
    socket.on('arena:public-rooms', (next: PublicRoom[]) => {
      setArenaRooms(next.filter((room) => isArcadeGameId(room.game) || ONLINE_GAME_IDS.has(room.game)))
    })
    socket.on('arena:demo-wallet', (wallet: { balance: number }) => {
      if (Number.isFinite(wallet?.balance)) onWalletBalance(wallet.balance)
    })
    return () => {
      cancelSocketConnect()
      socket.removeAllListeners()
      socket.disconnect()
    }
  }, [onWalletBalance])

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-sm font-black">
          <Users size={15} className="text-pink-400" />
          {t('rooms.open')}
        </h2>
        <span className="text-[10px] font-semibold text-slate-400">
          {connected ? `${rooms.length} ${t('rooms.available')}` : t('rooms.connecting')}
        </span>
      </div>
      {rooms.length === 0 ? (
        <p className="rounded-2xl border border-pink-400/20 bg-pink-500/5 p-3 text-center text-xs text-slate-400">
          {t('rooms.none')}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {rooms.map((room) => {
            const title = TITLES[room.game] ?? room.game.split('-').map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`).join(' ')
            const image = IMAGES[room.game]
            return <article key={room.code} className="flex items-center gap-3 rounded-2xl border border-pink-400/30 bg-pink-500/10 p-3">
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-pink-400/40 bg-pink-500/15">
                {image && <img
                    {...getResponsiveImageProps(image, '48px', [64, 128, 192])}
                    alt=""
                    className="h-full w-full object-cover"
                    width={48}
                    height={48}
                    loading="lazy"
                    decoding="async"
                    onError={hideBrokenImage}
                  />}
                <Gamepad2 size={13} className="absolute bottom-1 right-1 rounded bg-pink-500 p-0.5 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <strong className="block truncate text-xs">{gameTitle(room.game, title)}</strong>
                <span className="block truncate text-[10px] text-slate-400">
                  {room.host} · Code {room.code} · {room.stake === 0 ? 'Gratuit' : `${t('rooms.demoStake')} ${formatAmount(room.stake)}`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onJoin(room)}
                className="shrink-0 rounded-xl bg-pink-500 px-3 py-2 text-[10px] font-black text-white hover:bg-pink-600"
              >
                {t('rooms.join')}
              </button>
            </article>
          })}
        </div>
      )}
      <p className="text-[9px] text-slate-500">{t('rooms.demoOnly')}</p>
    </section>
  )
}
