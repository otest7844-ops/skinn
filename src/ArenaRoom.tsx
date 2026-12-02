import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeft, Check, Clipboard, LoaderCircle, Users, Wifi, WifiOff } from 'lucide-react'
import { io } from 'socket.io-client'
import type { Socket } from 'socket.io-client'
import './ArcadeOnline.css'
import { getMultiplayerUrl } from './multiplayer-url'
import { getDemoWalletId } from './demo-wallet'
import GameControlsGuide from './GameControlsGuide'
import { HEAD_FOOTBALL_CLUBS, HEAD_FOOTBALL_PLAYERS, type HeadFootballSelection } from './head-football-data'
import { WORD_SEARCH_CATEGORIES } from '../shared/word-search.mjs'
import { useLocalization } from './useLocalization'
import type { PublicRoom } from './PublicRooms'

export type OnlineGame = 'football-19' | 'head-football' | 'striker-3d' | 'tap-tape-arena' | 'memo-5x5' | 'word-search' | 'dictation-duel' | 'quiz-arena' | 'logo-quiz'
export type LogoQuizId = 'solara' | 'orbita' | 'verdelle' | 'tidewell' | 'cindrel' | 'auralis' | 'petalune' | 'mistral' | 'coralia' | 'nivelle' | 'vespera' | 'rocana'
type Player = { slot: number; you: boolean; name: string; connected: boolean; ready: boolean }
export type HeadFootballMatch = {
  status: 'count' | 'play' | 'goal' | 'finished'
  phaseElapsed: number
  remaining: number
  scores: number[]
  winner: number | null
  players: Array<Record<string, number | boolean | HeadFootballSelection>>
  ball: Record<string, number>
}
export type ArenaRoomView = {
  code: string
  game: OnlineGame
  category?: string
  phase: 'waiting' | 'countdown' | 'running' | 'paused' | 'finished'
  round: number
  countdownEndsAt: number | null
  countdownRemainingMs: number | null
  players: Player[]
  gameState: {
    scores?: number[] | null
    teamSelections?: Array<string | null>
    resultStatus?: 'pending' | 'verified' | 'disputed' | 'unconfirmed' | 'forfeit'
    attempts?: number[]
    winner?: number | null
    selections?: Array<HeadFootballSelection | null>
    match?: HeadFootballMatch | null
    cards?: Array<{ id: number; symbol: string; faceUp: boolean; matched: boolean; isStar: boolean }>
    status?: string
    turn?: number
    moves?: number[]
    totalMoves?: number
    elapsedSeconds?: number
    opened?: number[]
    wordSearch?: {
      size: number
      category: string
      grid: string[]
      placements: Array<{ word: string; cells: number[] }>
      words: string[]
      found: Array<{ word: string; cells: number[]; slot: number; points: number }>
      scores: [number, number]
      foundCounts: [number, number]
      status: 'playing' | 'finished'
      winner: number | null
      startedAt: number
      elapsedSeconds: number
    }
    dictation?: {
      status: 'playing' | 'finished'
      phase: 'playing' | 'intermission' | 'finished'
      round: number
      scores: [number, number]
      sentence: string
      roundStartedAt: number
      roundDeadline: number
      roundRemainingMs: number
      lastResult: { round: number; winnerSlot: number | null; correct: boolean; elapsedMs: number } | null
      winner: number | null
    }
    question?: {
      prompt: string
      category: string
      options: string[]
      correctIndex?: number
      difficulty?: 'Facile' | 'Intermédiaire' | 'Difficile'
      explanation?: string
      source?: string
    } | null
    phase?: string
    round?: number
    questionCount?: number
    jokers?: number[]
    submitted?: boolean[]
    eliminated?: number[]
    result?: boolean | null
    opponentResult?: boolean | null
    correctAnswers?: number[]
    wrongAnswers?: number[]
    roundRemainingMs?: number
    revealRemainingMs?: number
    logoQuiz?: {
      status: 'playing' | 'finished'
      phase: 'question' | 'reveal' | 'finished'
      round: number
      questionCount: number
      question: { logoId: LogoQuizId; answer?: string } | null
      scores: number[]
      submitted: boolean[]
      answerResult: 'correct' | 'wrong' | 'timeout' | null
      roundRemainingMs: number
      revealRemainingMs: number
      winner: number | null
    }
  } | null
  yourSlot: number
  stake?: number
  isPublic?: boolean
  payout?: number
  winnerSlot?: number | null
}
type Ack = { ok: boolean; code?: string; error?: string }
type GameProps = { room: ArenaRoomView | null; local?: boolean; onClose: () => void; onAction: (type: string, data?: object) => void }

const socketUrl = getMultiplayerUrl()

export default function ArenaRoom({
  game,
  title,
  onClose,
  renderGame,
  publicJoin = null,
  onWalletBalance,
}: {
  game: OnlineGame
  title: string
  onClose: () => void
  renderGame: (props: GameProps) => ReactNode
  publicJoin?: { game: string; code: string; stake: number } | null
  onWalletBalance?: (balance: number) => void
}) {
  const { t, formatAmount, gameTitle } = useLocalization()
  const localizedTitle = gameTitle(game, title)
  const [view, setView] = useState<'home' | 'join' | 'lobby' | 'playing' | 'solo' | 'local'>('home')
  const [room, setRoom] = useState<ArenaRoomView | null>(null)
  const [name, setName] = useState('')
  const [codeInput, setCodeInput] = useState('')
  const [clubIndex, setClubIndex] = useState(0)
  const [playerIndex, setPlayerIndex] = useState(0)
  const [wordSearchCategory, setWordSearchCategory] = useState('*')
  const [publicRoom, setPublicRoom] = useState(true)
  const [stake, setStake] = useState('500')
  const [joinStake, setJoinStake] = useState('500')
  const [connected, setConnected] = useState(false)
  const [matchmaking, setMatchmaking] = useState(false)
  const [clock, setClock] = useState(0)
  const [feedback, setFeedback] = useState('')
  const [copied, setCopied] = useState(false)
  const [socket, setSocket] = useState<Socket | null>(null)
  const attemptedPublicJoinRef = useRef('')
  const matchmakingRef = useRef(false)
  const matchmakingPollRef = useRef<number | null>(null)
  const matchmakingTimeoutRef = useRef<number | null>(null)
  const nameRef = useRef(name)
  const stakeRef = useRef(stake)
  const walletBalanceCallbackRef = useRef(onWalletBalance)
  nameRef.current = name
  stakeRef.current = stake
  walletBalanceCallbackRef.current = onWalletBalance
  const storageKey = `arena-room-${game}`

  useEffect(() => {
    const socket = io(socketUrl, { reconnection: true, reconnectionAttempts: 8, timeout: 8000, withCredentials: true })
    socket.on('connect', () => {
      setSocket(socket)
      setConnected(true)
      const publicJoinKey = publicJoin?.game === game
        ? `${game}:${publicJoin.code}:${publicJoin.stake}`
        : ''
      if (publicJoin && publicJoin.game === game
        && publicJoinKey && attemptedPublicJoinRef.current !== publicJoinKey) {
        attemptedPublicJoinRef.current = publicJoinKey
        socket.emit('arena:room:join', {
          game,
          code: publicJoin.code,
          stake: publicJoin.stake,
          name: nameRef.current,
          walletId: getDemoWalletId(),
        }, (result: Ack) => {
          if (!result?.ok) setFeedback(result.error ?? 'Impossible de rejoindre ce salon.')
        })
        return
      }
      const saved = window.sessionStorage.getItem(storageKey)
      if (saved) {
        try {
          socket.emit('arena:room:reconnect', JSON.parse(saved), (result: Ack) => {
            if (!result?.ok) {
              window.sessionStorage.removeItem(storageKey)
              setFeedback(result.error ?? 'La salle précédente n’est plus disponible.')
            }
          })
        } catch (error) {
          window.sessionStorage.removeItem(storageKey)
          console.warn('Stored room data could not be read:', error)
          setFeedback('Les informations de reconnexion sont invalides.')
        }
      }
    })
    socket.on('disconnect', () => setConnected(false))
    socket.on('arena:public-rooms', (rooms: PublicRoom[]) => {
      if (game !== 'logo-quiz' || !matchmakingRef.current || !Array.isArray(rooms)) return
      const requestedStake = Number(stakeRef.current)
      const candidate = rooms.find((item) => item.game === game
        && item.players === 1
        && item.stake === requestedStake
        && (item.phase === 'waiting' || item.phase === 'countdown')
        && /^[A-Z0-9]{6}$/.test(item.code))
      if (!candidate) return

      matchmakingRef.current = false
      if (matchmakingPollRef.current !== null) window.clearInterval(matchmakingPollRef.current)
      if (matchmakingTimeoutRef.current !== null) window.clearTimeout(matchmakingTimeoutRef.current)
      matchmakingPollRef.current = null
      matchmakingTimeoutRef.current = null
      setMatchmaking(false)
      socket.emit('arena:room:join', {
        game,
        code: candidate.code,
        stake: requestedStake,
        name: nameRef.current,
        walletId: getDemoWalletId(),
      }, (result: Ack) => {
        if (!result?.ok) {
          setFeedback(result.error ?? 'Impossible de rejoindre cette salle.')
          setView('join')
        }
      })
    })
    socket.on('connect_error', (error: Error) => {
      setConnected(false)
      setFeedback(`Serveur multijoueur inaccessible : ${error.message}`)
    })
    socket.on('arena:state', (next: ArenaRoomView) => {
      if (next.game !== game) return
      const localRoom = next.countdownRemainingMs === null
        ? next
        : { ...next, countdownEndsAt: Date.now() + next.countdownRemainingMs }
      matchmakingRef.current = false
      if (matchmakingPollRef.current !== null) window.clearInterval(matchmakingPollRef.current)
      if (matchmakingTimeoutRef.current !== null) window.clearTimeout(matchmakingTimeoutRef.current)
      matchmakingPollRef.current = null
      matchmakingTimeoutRef.current = null
      setMatchmaking(false)
      setRoom(localRoom)
      if (localRoom.phase === 'countdown') setClock(Date.now())
      setView(localRoom.phase === 'running' || localRoom.phase === 'paused' ? 'playing' : 'lobby')
    })
    socket.on('arena:room:joined', ({ code, token }: { code: string; token: string }) => {
      window.sessionStorage.setItem(storageKey, JSON.stringify({ code, token }))
    })
    socket.on('arena:demo-wallet', ({ balance }: { balance: number }) => {
      if (Number.isFinite(balance)) walletBalanceCallbackRef.current?.(balance)
    })
    socket.on('arena:striker-3d:input', (detail: { slot: number; input: object }) => {
      window.dispatchEvent(new CustomEvent('chicago:striker-input', { detail }))
    })
    socket.on('arena:expired', ({ message }: { message?: string }) => {
      window.sessionStorage.removeItem(storageKey)
      setRoom(null)
      setView('home')
      setFeedback(message ?? 'Le salon a expiré.')
    })
    socket.on('arena:closed', ({ reason }: { reason?: string } = {}) => {
      window.sessionStorage.removeItem(storageKey)
      setRoom(null)
      setView('home')
      setFeedback(reason ?? 'La salle a été fermée.')
    })
    return () => {
      matchmakingRef.current = false
      if (matchmakingPollRef.current !== null) window.clearInterval(matchmakingPollRef.current)
      if (matchmakingTimeoutRef.current !== null) window.clearTimeout(matchmakingTimeoutRef.current)
      socket.removeAllListeners()
      socket.disconnect()
    }
  }, [game, storageKey, publicJoin, publicJoin?.code, publicJoin?.game, publicJoin?.stake])

  useEffect(() => {
    if (room?.phase !== 'countdown') return
    const timer = window.setInterval(() => setClock(Date.now()), 150)
    return () => window.clearInterval(timer)
  }, [room?.phase])

  function perform(event: string, payload: object = {}) {
    if (!socket?.connected) {
      setFeedback('Le serveur multijoueur n’est pas connecté.')
      return
    }
    socket.emit(event, payload, (result: Ack) => {
      if (!result?.ok) setFeedback(result?.error ?? 'La demande a échoué.')
      else setFeedback('')
    })
  }

  function createRoom() {
    perform('arena:room:create', {
      game,
      name,
      walletId: getDemoWalletId(),
      isPublic: publicRoom,
      stake: game === 'striker-3d' ? 0 : Number(stake),
      ...(game === 'word-search' ? { category: wordSearchCategory } : {}),
    })
  }

  function joinRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    perform('arena:room:join', {
      game,
      code: codeInput,
      name,
      walletId: getDemoWalletId(),
      stake: game === 'striker-3d' ? 0 : Number(game === 'logo-quiz' ? stake : joinStake),
    })
  }

  function startLogoQuizMatchmaking() {
    if (!socket?.connected) {
      setFeedback('Le serveur multijoueur n’est pas connecté.')
      return
    }
    if (matchmakingRef.current) return
    if (matchmakingPollRef.current !== null) window.clearInterval(matchmakingPollRef.current)
    if (matchmakingTimeoutRef.current !== null) window.clearTimeout(matchmakingTimeoutRef.current)

    matchmakingRef.current = true
    setMatchmaking(true)
    setFeedback('')
    setView('home')
    const requestRooms = () => socket.emit('arena:public-rooms:request')
    requestRooms()
    matchmakingPollRef.current = window.setInterval(requestRooms, 1500)
    matchmakingTimeoutRef.current = window.setTimeout(() => {
      matchmakingRef.current = false
      if (matchmakingPollRef.current !== null) window.clearInterval(matchmakingPollRef.current)
      matchmakingPollRef.current = null
      matchmakingTimeoutRef.current = null
      setMatchmaking(false)
      setView('join')
      setFeedback(t('lobby.matchmakingNoRoom'))
    }, 15_000)
  }

  function cancelLogoQuizMatchmaking() {
    matchmakingRef.current = false
    if (matchmakingPollRef.current !== null) window.clearInterval(matchmakingPollRef.current)
    if (matchmakingTimeoutRef.current !== null) window.clearTimeout(matchmakingTimeoutRef.current)
    matchmakingPollRef.current = null
    matchmakingTimeoutRef.current = null
    setMatchmaking(false)
    setFeedback('')
  }

  function leaveRoom() {
    perform('arena:room:leave')
    window.sessionStorage.removeItem(storageKey)
    setRoom(null)
    setView('home')
  }

  async function copyCode() {
    if (!room) return
    try {
      await navigator.clipboard.writeText(room.code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch (error) {
      console.error('Unable to copy the room code:', error)
      setFeedback('Copie impossible. Notez le code affiché.')
    }
  }

  const self = room?.players.find((player) => player.you)
  const opponent = room?.players.find((player) => !player.you)
  const winnerSlot = room?.gameState?.match?.winner ?? room?.gameState?.winner ?? room?.winnerSlot ?? null
  const countdown = room?.countdownEndsAt
    ? clock ? Math.max(1, Math.ceil((room.countdownEndsAt - clock) / 1000)) : 10
    : null
  const outcome = !room || room.phase !== 'finished'
    ? null
    : winnerSlot === null ? 'is-draw' : winnerSlot === room.yourSlot ? 'is-win' : 'is-loss'
  const exitGame = () => room ? leaveRoom() : setView('home')

  if (view === 'playing' || view === 'solo' || view === 'local') {
    return (
      <section className="arcade-online-screen" aria-label={localizedTitle}>
        <header className="arcade-game-topbar">
          <button type="button" className="arcade-back-button" onClick={exitGame}><ArrowLeft size={17} /> {t('lobby.quit')}</button>
          {!(game === 'striker-3d' && view === 'solo') && (
            <div className="arcade-match-label">{localizedTitle}{room ? ` · ${t('lobby.duelRoom').toLocaleUpperCase()} ${room.code}` : view === 'local' ? ' · LOCAL' : ' · SOLO'}</div>
          )}
          {connected ? <Wifi size={16} /> : <WifiOff size={16} />}
        </header>
        {room?.phase === 'paused' && <div className="arcade-disconnect-notice">{t('lobby.reconnecting')}</div>}
        {renderGame({
          room: view === 'solo' || view === 'local' ? null : room,
          local: view === 'local',
          onClose: exitGame,
          onAction: (type, data = {}) => {
            if (type === 'striker-3d:input') {
              socket?.emit('arena:game:action', { type, ...data })
            } else if (type === 'rematch') {
              perform('arena:room:rematch')
            } else {
              perform('arena:game:action', { type, ...data })
            }
          },
        })}
        <p className="game-safety-note">Pièces virtuelles, sans argent réel · 18+</p>
      </section>
    )
  }

  return (
    <div className="arcade-online-screen">
      <div className="arcade-lobby">
        <header className="arcade-lobby-header">
          <button type="button" className="arcade-back-button" onClick={room ? leaveRoom : onClose}><ArrowLeft size={17} /> {t('lobby.return')}</button>
          <span>{localizedTitle} · DUEL EN LIGNE</span>
          <span className={`arcade-connection ${connected ? 'is-connected' : ''}`}>{connected ? <Wifi size={16} /> : <WifiOff size={16} />} {connected ? t('lobby.online') : t('lobby.offline')}</span>
        </header>
        <main className="arcade-lobby-card">
          <span className="arcade-lobby-eyebrow"><Users size={15} /> 1 CONTRE 1 · EN LIGNE</span>
          <h1>{room ? t('lobby.duelRoom') : t('lobby.playTogether')}</h1>
          <GameControlsGuide
            game={game}
            playerSlot={room ? room.yourSlot === 1 ? 1 : 0 : null}
          />
          {!room ? <>
            <label className="arcade-field">{t('lobby.nickname')}<input value={name} maxLength={18} onChange={(event) => setName(event.target.value)} placeholder={t('lobby.player')} /></label>
            {game !== 'logo-quiz' && <button type="button" className="arcade-secondary-button" onClick={() => setView('solo')}>{t('lobby.solo')}</button>}
            {(game === 'head-football' || game === 'memo-5x5' || game === 'word-search') && <button type="button" className="arcade-secondary-button" onClick={() => setView('local')}>{t('lobby.local')}</button>}
            {game === 'word-search' && <label className="arcade-field">Catégorie de la grille
              <select value={wordSearchCategory} onChange={(event) => setWordSearchCategory(event.target.value)}>
                <option value="*">{t('lobby.mixed')}</option>
                {Object.keys(WORD_SEARCH_CATEGORIES).map((category) => <option key={category}>{category}</option>)}
              </select>
            </label>}
            {game !== 'striker-3d' && <label className="arcade-field">{t('lobby.demoStake')}<input type="number" min="1" max="1000000" step="1" value={stake} onChange={(event) => setStake(event.target.value)} /></label>}
            {matchmaking ? <div className="arcade-matchmaking-status" role="status" aria-live="polite">
              <LoaderCircle size={23} className="arcade-matchmaking-spinner" aria-hidden="true" />
              <span><strong>{t('lobby.matchmakingSearching')}</strong><small>{t('lobby.matchmakingDescription')}</small></span>
              <button type="button" className="arcade-secondary-button" onClick={cancelLogoQuizMatchmaking}>{t('lobby.matchmakingCancel')}</button>
            </div> : <>
              <label className="arcade-public-toggle"><input type="checkbox" checked={publicRoom} onChange={(event) => setPublicRoom(event.target.checked)} /> {t('lobby.public')}</label>
              <button type="button" className="arcade-primary-button" disabled={!connected} onClick={createRoom}>{t('lobby.create')}</button>
              <button type="button" className="arcade-secondary-button" disabled={!connected} onClick={() => game === 'logo-quiz' ? startLogoQuizMatchmaking() : setView('join')}>{t('lobby.joinRoom')}</button>
            </>}
            {view === 'join' && <form className="arcade-join-form" onSubmit={joinRoom}>
              <label className="arcade-field">{t('lobby.roomCode')}<input value={codeInput} maxLength={6} onChange={(event) => setCodeInput(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="ABC123" /></label>
              {game !== 'striker-3d' && game !== 'logo-quiz' && <label className="arcade-field">{t('lobby.sameStake')}<input type="number" min="0" max="1000000" step="1" value={joinStake} onChange={(event) => setJoinStake(event.target.value)} /></label>}
              <button type="submit" className="arcade-primary-button" disabled={!connected || codeInput.length !== 6}>{t('lobby.joinRoom')}</button>
            </form>}
          </> : <>
            <div className="arcade-room-code"><strong>{room.code}</strong><button type="button" onClick={() => void copyCode()}>{copied ? <Check size={17} /> : <Clipboard size={17} />}{copied ? t('lobby.copied') : t('lobby.copy')}</button></div>
            <p className="arcade-lobby-hint">
              {game === 'striker-3d'
                ? `${room.isPublic ? t('lobby.publicVisible') : t('lobby.private')} · Match gratuit, sans mise`
                : `${room.isPublic ? t('lobby.publicVisible') : t('lobby.private')} · ${t('rooms.demoStake')} ${formatAmount(room.stake ?? 0)} · ${t('wallet.demo')} ${formatAmount((room.stake ?? 0) * 2)}`}
            </p>
            {outcome && <div className={`arcade-result-score ${outcome}`}>
              <strong>{game === 'striker-3d' && room.gameState?.resultStatus === 'forfeit'
                ? (winnerSlot === room.yourSlot ? 'Victoire par abandon' : 'Défaite par abandon')
                : game === 'striker-3d' && room.gameState?.resultStatus !== 'verified'
                ? 'Résultat non confirmé'
                : outcome === 'is-win' ? t('lobby.victory') : outcome === 'is-loss' ? t('lobby.defeat') : t('lobby.draw')}</strong>
              <span>{room.gameState?.match?.scores.join(' – ') ?? room.gameState?.scores?.join(' – ') ?? ''}</span>
              <b>{room.payout && winnerSlot === room.yourSlot
                ? `🪙 +${formatAmount(room.payout)}`
                : room.stake ? room.payout ? 'Gain attribué à l’adversaire' : 'Mise remboursée en crédits démo' : ''}</b>
            </div>}
            <div className="arcade-player-list">{[0, 1].map((slot) => {
              const player = room.players.find((item) => item.slot === slot)
              const selected = room.gameState?.selections?.[slot]
              const club = selected ? HEAD_FOOTBALL_CLUBS[selected.clubIndex]?.[0] : null
              const footballer = selected ? HEAD_FOOTBALL_PLAYERS[selected.playerIndex] : null
              return <div key={slot}><i className={player?.connected ? 'is-connected' : ''} /><span><b>{player?.you ? 'Vous' : player?.name ?? `Joueur ${slot + 1}`}</b><small>{player ? player.connected ? player.ready ? 'Sélection validée · prêt' : 'Connecté' : 'Reconnexion…' : 'En attente…'}</small>{game === 'head-football' && <small>{club && footballer ? `${club} · ${footballer}` : 'Choix du club et du joueur en attente'}</small>}</span></div>
            })}</div>
            {game === 'head-football' && room.phase !== 'finished' && <div className="head-football-selection">
              <h2>{t('lobby.select')}</h2>
              <label className="arcade-field">Club
                <select value={clubIndex} disabled={Boolean(self?.ready) || room.phase !== 'waiting'} onChange={(event) => setClubIndex(Number(event.target.value))}>
                  {HEAD_FOOTBALL_CLUBS.map(([club], index) => <option key={club} value={index}>{club}</option>)}
                </select>
              </label>
              <label className="arcade-field">Footballeur
                <select value={playerIndex} disabled={Boolean(self?.ready) || room.phase !== 'waiting'} onChange={(event) => setPlayerIndex(Number(event.target.value))}>
                  {HEAD_FOOTBALL_PLAYERS.map((footballer, index) => <option key={footballer} value={index}>{footballer}</option>)}
                </select>
              </label>
              <button type="button" className="arcade-secondary-button" disabled={Boolean(self?.ready) || room.phase !== 'waiting'} onClick={() => perform('arena:head-football:selection', { clubIndex, playerIndex })}>
                {self?.ready ? t('lobby.locked') : room.gameState?.selections?.[self?.slot ?? 0] ? t('lobby.updateSelection') : t('lobby.confirmSelection')}
              </button>
            </div>}
            {room.phase === 'finished' && <p className="arcade-lobby-hint">
              Match terminé · {room.gameState?.match?.scores.join(' – ') ?? room.gameState?.scores?.join(' – ')}
            </p>}
            {countdown !== null
              ? <p className="arcade-countdown">{t('lobby.startIn')} <b>{countdown}</b></p>
              : <button type="button" className="arcade-primary-button" disabled={!opponent?.connected || !connected || Boolean(self?.ready) || (game === 'head-football' && !room.gameState?.selections?.[self?.slot ?? 0])} onClick={() => perform(room.phase === 'finished' ? 'arena:room:rematch' : 'arena:room:ready', room.phase === 'finished' ? {} : { ready: true })}>
                {self?.ready ? t('lobby.waiting') : room.phase === 'finished' ? t('lobby.rematch') : t('lobby.ready')}
              </button>}
            <p className="arcade-lobby-hint">{opponent?.connected ? t('lobby.playersReady') : t('lobby.shareCode')}</p>
          </>}
          {feedback && <p className="arcade-feedback" role="status">{feedback}</p>}
          {!connected && !feedback && <p className="arcade-feedback">{t('lobby.connecting')}</p>}
        </main>
      </div>
    </div>
  )
}
