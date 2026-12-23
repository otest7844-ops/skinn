import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeft, Check, Clipboard, Link2, Wifi, WifiOff } from 'lucide-react'
import { io } from 'socket.io-client'
import type { Socket } from 'socket.io-client'
import './ArcadeOnline.css'
import { deferMultiplayerSocketConnect, getMultiplayerSocketOptions, getMultiplayerUrl } from './multiplayer-url'
import { getDemoWalletId } from './demo-wallet'
import GameControlsGuide from './GameControlsGuide'
import { HEAD_FOOTBALL_CLUBS, HEAD_FOOTBALL_PLAYERS, type HeadFootballSelection } from './head-football-data'
import { useLocalization } from './useLocalization'
import CompactGameLobby from './CompactGameLobby'
import ArenaVoicePanel from './ArenaVoicePanel'
import ArenaChatPanel from './ArenaChatPanel'
import { createArenaInviteUrl } from './arena-invite'
import ArcadeMatchResult from './ArcadeMatchResult'
import ArcadeCountdownOverlay from './ArcadeCountdownOverlay'
import { useArcadeFeedbackAudio } from './ArcadeFeedbackAudio'
import { getSafeMatchmakingAvatar } from './matchmaking-profile'
import MatchmakingProfileSearch, { type MatchmakingSearchProfile } from './MatchmakingProfileSearch'

export type OnlineGame = 'football-19' | 'head-football' | 'striker-3d' | 'tap-tape-arena' | 'memo-5x5' | 'click-color' | 'word-search' | 'dictation-duel' | 'quiz-arena' | 'logo-quiz'
export type LogoQuizId = 'solara' | 'orbita' | 'verdelle' | 'tidewell' | 'cindrel' | 'auralis' | 'petalune' | 'mistral' | 'coralia' | 'nivelle' | 'vespera' | 'rocana'
type Player = { slot: number; you: boolean; name: string; avatar?: string; connected: boolean; ready: boolean }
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
    clickColor?: {
      status: 'playing' | 'finished'
      cells: Array<'g' | 'r' | null>
      expiresAt: number[]
      scores: [number, number]
      lives: [number, number]
      level: number
      winner: number | null
    }
  } | null
  yourSlot: number
  stake?: number
  isPublic?: boolean
  payout?: number
  winnerSlot?: number | null
}
type Ack = { ok: boolean; code?: string; error?: string; queued?: boolean; matched?: boolean }
type GameProps = { room: ArenaRoomView | null; local?: boolean; solo: boolean; onClose: () => void; onAction: (type: string, data?: object) => void }

const socketUrl = getMultiplayerUrl()

export default function ArenaRoom({
  game,
  title,
  onClose,
  renderGame,
  publicJoin = null,
  onWalletBalance,
  profileImage,
}: {
  game: OnlineGame
  title: string
  onClose: () => void
  renderGame: (props: GameProps) => ReactNode
  publicJoin?: { game: string; code: string; stake: number } | null
  onWalletBalance?: (balance: number) => void
  profileImage?: string | null
}) {
  const { t, formatAmount, gameTitle } = useLocalization()
  const { prepare: prepareAudio, play: playAudio } = useArcadeFeedbackAudio(game)
  const localizedTitle = gameTitle(game, title)
  const [view, setView] = useState<'home' | 'join' | 'lobby' | 'playing' | 'solo' | 'local'>('home')
  const [room, setRoom] = useState<ArenaRoomView | null>(null)
  const [name] = useState('')
  const [codeInput, setCodeInput] = useState('')
  const [clubIndex, setClubIndex] = useState(0)
  const [playerIndex, setPlayerIndex] = useState(0)
  const defaultStake = game === 'striker-3d' ? 0 : 500
  const [connected, setConnected] = useState(false)
  const [matchmaking, setMatchmaking] = useState(false)
  const [matchmakingProfiles, setMatchmakingProfiles] = useState<MatchmakingSearchProfile[]>([])
  const [matchmakingOpponent, setMatchmakingOpponent] = useState<MatchmakingSearchProfile | null>(null)
  const [clock, setClock] = useState(0)
  const [feedback, setFeedback] = useState('')
  const [copied, setCopied] = useState(false)
  const [shareStatus, setShareStatus] = useState<'copied' | 'shared' | null>(null)
  const [socket, setSocket] = useState<Socket | null>(null)
  const attemptedPublicJoinRef = useRef('')
  const matchmakingRef = useRef(false)
  const lastMatchedRoomRef = useRef('')
  const lastCountdownSoundRef = useRef('')
  const lastResultSoundRef = useRef('')
  const nameRef = useRef(name)
  const walletBalanceCallbackRef = useRef(onWalletBalance)
  nameRef.current = name
  walletBalanceCallbackRef.current = onWalletBalance
  const storageKey = `arena-room-${game}`

  useEffect(() => {
    const socket = io(socketUrl, {
      reconnection: true,
      reconnectionAttempts: 8,
      timeout: 8000,
      withCredentials: true,
      ...getMultiplayerSocketOptions(),
    })
    const cancelSocketConnect = deferMultiplayerSocketConnect(socket)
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
          avatar: getSafeMatchmakingAvatar(profileImage),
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
    socket.on('disconnect', () => {
      setConnected(false)
      if (!matchmakingRef.current) return
      matchmakingRef.current = false
      setMatchmaking(false)
      setMatchmakingProfiles([])
      setMatchmakingOpponent(null)
      setView('join')
      setFeedback('Connexion interrompue. Relancez la recherche.')
    })
    socket.on('arena:matchmaking:error', ({ message }: { message?: string }) => {
      if (!matchmakingRef.current) return
      matchmakingRef.current = false
      setMatchmaking(false)
      setMatchmakingProfiles([])
      setMatchmakingOpponent(null)
      setView('join')
      setFeedback(message ?? 'La recherche de partie a échoué.')
    })
    socket.on('connect_error', (error: Error) => {
      setConnected(false)
      const wasSearching = matchmakingRef.current
      matchmakingRef.current = false
      setMatchmaking(false)
      if (wasSearching) setView('join')
      setMatchmakingProfiles([])
      setMatchmakingOpponent(null)
      setFeedback(`Serveur multijoueur inaccessible : ${error.message}`)
    })
    socket.on('arena:matchmaking:profiles', (payload: {
      game?: unknown
      stake?: unknown
      profiles?: unknown
    }) => {
      if (payload?.game !== game || payload.stake !== defaultStake || !Array.isArray(payload.profiles)) return
      setMatchmakingProfiles(payload.profiles
        .filter((profile): profile is { name: string; avatar?: unknown } => Boolean(profile && typeof profile === 'object'
          && 'name' in profile && typeof profile.name === 'string'))
        .map((profile) => ({
          name: profile.name.trim().slice(0, 18),
          avatar: typeof profile.avatar === 'string' ? getSafeMatchmakingAvatar(profile.avatar) ?? undefined : undefined,
        }))
        .filter((profile) => profile.name.length > 0))
    })
    socket.on('arena:matchmaking:found', (payload: { opponent?: { name?: unknown; avatar?: unknown } }) => {
      const opponentName = payload?.opponent?.name
      if (typeof opponentName !== 'string' || opponentName.trim().length === 0) return
      setMatchmakingOpponent({
        name: opponentName.trim().slice(0, 18),
        avatar: typeof payload.opponent?.avatar === 'string'
          ? getSafeMatchmakingAvatar(payload.opponent.avatar) ?? undefined
          : undefined,
      })
    })
    socket.on('arena:state', (next: ArenaRoomView) => {
      if (next.game !== game) return
      const localRoom = next.countdownRemainingMs === null
        ? next
        : { ...next, countdownEndsAt: Date.now() + next.countdownRemainingMs }
      matchmakingRef.current = false
      setMatchmaking(false)
      setMatchmakingProfiles([])
      setMatchmakingOpponent(null)
      setRoom(localRoom)
      const matchSoundKey = `${localRoom.code}:${localRoom.round}`
      if (localRoom.phase === 'countdown' && localRoom.players.length === 2
        && lastMatchedRoomRef.current !== matchSoundKey) {
        lastMatchedRoomRef.current = matchSoundKey
        playAudio('match')
      }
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
      cancelSocketConnect()
      socket.removeAllListeners()
      socket.disconnect()
    }
  }, [defaultStake, game, playAudio, storageKey, profileImage, publicJoin, publicJoin?.code, publicJoin?.game, publicJoin?.stake])

  useEffect(() => {
    if (room?.phase !== 'countdown') return
    const timer = window.setInterval(() => setClock(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [room?.phase])

  function perform(event: string, payload: object = {}) {
    if (!socket?.connected) {
      setFeedback('Le serveur multijoueur n’est pas connecté.')
      return
    }
    prepareAudio()
    socket.emit(event, payload, (result: Ack) => {
      if (!result?.ok) setFeedback(result?.error ?? 'La demande a échoué.')
      else setFeedback('')
    })
  }

  function joinRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    perform('arena:room:join', {
      game,
      code: codeInput,
      name,
      walletId: getDemoWalletId(),
      avatar: getSafeMatchmakingAvatar(profileImage),
      stake: defaultStake,
    })
  }

  function startMatchmaking() {
    if (!socket?.connected) {
      setFeedback('Le serveur multijoueur n’est pas connecté.')
      return
    }
    if (matchmakingRef.current) return

    prepareAudio()
    playAudio('search')
    matchmakingRef.current = true
    setMatchmaking(true)
    setMatchmakingProfiles([])
    setMatchmakingOpponent(null)
    setFeedback('')
    setView('home')
    socket.emit('arena:matchmaking:join', {
      game,
      stake: defaultStake,
      name: nameRef.current,
      walletId: getDemoWalletId(),
      avatar: getSafeMatchmakingAvatar(profileImage),
    }, (result: Ack) => {
      if (result?.ok) return
      matchmakingRef.current = false
      setMatchmaking(false)
      setMatchmakingProfiles([])
      setMatchmakingOpponent(null)
      setView('join')
      setFeedback(result?.error ?? 'Impossible de rejoindre la file de matchmaking.')
    })
  }

  function cancelMatchmaking() {
    if (!socket?.connected) {
      matchmakingRef.current = false
      setMatchmaking(false)
      setMatchmakingProfiles([])
      setMatchmakingOpponent(null)
      setFeedback('')
      return
    }
    socket.emit('arena:matchmaking:cancel', {}, (result: Ack) => {
      if (result?.matched) {
        setFeedback('')
        return
      }
      if (!result?.ok) {
        setFeedback(result?.error ?? 'Impossible d’annuler la recherche.')
        return
      }
      matchmakingRef.current = false
      setMatchmaking(false)
      setMatchmakingProfiles([])
      setMatchmakingOpponent(null)
      setFeedback('')
    })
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

  async function shareRoomLink() {
    if (!room) return
    const url = createArenaInviteUrl(window.location.href, {
      game: room.game,
      code: room.code,
      stake: room.stake ?? defaultStake,
    })
    try {
      if (navigator.share) {
        await navigator.share({ title: localizedTitle, text: t('lobby.inviteText'), url })
        setShareStatus('shared')
      } else {
        await navigator.clipboard.writeText(url)
        setShareStatus('copied')
      }
      window.setTimeout(() => setShareStatus(null), 1800)
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      console.error('Unable to share the duel room link:', error)
      setFeedback(t('lobby.shareError'))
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
  const decisiveOutcome = outcome === 'is-win' ? 'win' : outcome === 'is-loss' ? 'loss' : null
  const confirmedOutcome = game !== 'striker-3d'
    || room?.gameState?.resultStatus === 'verified'
    || room?.gameState?.resultStatus === 'forfeit'
  const matchScores = room?.gameState?.match?.scores ?? room?.gameState?.scores
  const exitGame = () => room ? leaveRoom() : setView('home')
  useEffect(() => {
    if (room?.phase !== 'countdown' || countdown === null) {
      lastCountdownSoundRef.current = ''
      return
    }
    const soundKey = `${room.code}:${room.round}:${countdown}`
    if (countdown <= 3 && lastCountdownSoundRef.current !== soundKey) {
      lastCountdownSoundRef.current = soundKey
      playAudio('countdown')
    }
  }, [countdown, playAudio, room?.code, room?.phase, room?.round])

  useEffect(() => {
    if (!room || !decisiveOutcome || !confirmedOutcome) {
      lastResultSoundRef.current = ''
      return
    }
    const soundKey = `${room.code}:${room.round}:${decisiveOutcome}`
    if (lastResultSoundRef.current === soundKey) return
    lastResultSoundRef.current = soundKey
    playAudio(decisiveOutcome)
  }, [confirmedOutcome, decisiveOutcome, playAudio, room])

  if (matchmaking || matchmakingOpponent) {
    return (
      <MatchmakingProfileSearch
        status={matchmakingOpponent ? 'joining' : 'searching'}
        profiles={matchmakingProfiles}
        opponent={matchmakingOpponent}
        feedback={feedback}
        onStart={startMatchmaking}
        onCancel={cancelMatchmaking}
        onBack={cancelMatchmaking}
      />
    )
  }

  if (view === 'playing' || view === 'solo' || view === 'local') {
    return (
      <section className="arcade-online-screen arcade-online-screen--pixel arcade-online-screen--casino arcade-online-screen--casino-shell" aria-label={localizedTitle}>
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
          solo: view === 'solo',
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
        {view === 'playing' && room && socket && opponent && (
          <>
            <ArenaChatPanel
              key={`${room.code}-chat`}
              socket={socket}
              roomCode={room.code}
              playerSlot={room.yourSlot}
              opponentName={opponent.name}
              connected={connected}
              opponentConnected={opponent.connected}
            />
            <ArenaVoicePanel
              key={`${room.code}-voice`}
              socket={socket}
              playerSlot={room.yourSlot}
              opponentName={opponent.name}
              connected={connected}
              opponentConnected={opponent.connected}
            />
          </>
        )}
        <p className="game-safety-note">Pièces virtuelles, sans argent réel · 18+</p>
      </section>
    )
  }

  return (
    <div className="arcade-online-screen arcade-online-screen--pixel arcade-online-screen--casino arcade-online-screen--casino-shell">
      <div className={`arcade-lobby${room ? '' : ' arcade-lobby--compact'}`}>
        <header className="arcade-lobby-header">
          <button type="button" className="arcade-back-button" onClick={room ? leaveRoom : onClose}><ArrowLeft size={17} /> {t('lobby.return')}</button>
          <span>{localizedTitle} · DUEL EN LIGNE</span>
          <span className={`arcade-connection ${connected ? 'is-connected' : ''}`}>{connected ? <Wifi size={16} /> : <WifiOff size={16} />} {connected ? t('lobby.online') : t('lobby.offline')}</span>
        </header>
        <main className="arcade-lobby-card">
          {!room ? (
            <CompactGameLobby
              title={localizedTitle}
              icons={['🔑', '🏁', '⚔️']}
              connected={connected}
              onSolo={game === 'logo-quiz' ? undefined : () => setView('solo')}
              onSearch={startMatchmaking}
              searching={matchmaking}
              onCancelSearch={cancelMatchmaking}
              joinOpen={view === 'join'}
              onToggleJoin={() => setView(view === 'join' ? 'home' : 'join')}
              code={codeInput}
              onCodeChange={setCodeInput}
              onJoin={joinRoom}
              feedback={feedback}
            />
          ) : <>
            <span className="arcade-lobby-eyebrow"><Wifi size={15} /> SALON DE DUEL EN LIGNE</span>
            <h1>{t('lobby.duelRoom')}</h1>
            <GameControlsGuide game={game} playerSlot={room.yourSlot === 1 ? 1 : 0} />
            <div className="arcade-room-code">
              <strong>{room.code}</strong>
              <button type="button" onClick={() => void copyCode()}>{copied ? <Check size={17} /> : <Clipboard size={17} />}{copied ? t('lobby.copied') : t('lobby.copy')}</button>
              {room.phase === 'waiting' && room.players.length === 1 && (
                <button type="button" onClick={() => void shareRoomLink()}>
                  <Link2 size={16} aria-hidden="true" />
                  {shareStatus === 'shared' ? t('lobby.linkShared') : shareStatus === 'copied' ? t('lobby.linkCopied') : t('lobby.shareInvite')}
                </button>
              )}
            </div>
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
            {countdown === null && <button type="button" className="arcade-primary-button" disabled={!opponent?.connected || !connected || Boolean(self?.ready) || (game === 'head-football' && !room.gameState?.selections?.[self?.slot ?? 0])} onClick={() => perform(room.phase === 'finished' ? 'arena:room:rematch' : 'arena:room:ready', room.phase === 'finished' ? {} : { ready: true })}>
                {self?.ready ? t('lobby.waiting') : room.phase === 'finished' ? t('lobby.rematch') : t('lobby.ready')}
              </button>}
            <p className="arcade-lobby-hint">{opponent?.connected ? t('lobby.playersReady') : t('lobby.shareCode')}</p>
          </>}
          {room && feedback && <p className="arcade-feedback" role="status">{feedback}</p>}
          {room && !connected && !feedback && <p className="arcade-feedback">{t('lobby.connecting')}</p>}
        </main>
      </div>
      {room?.phase === 'countdown' && countdown !== null && (
        <ArcadeCountdownOverlay
          seconds={countdown}
          label={t('lobby.startIn')}
          gameTitle={localizedTitle}
          selfProfile={{
            label: t('lobby.matchmakingYourProfile'),
            name: self?.name ?? name ?? t('lobby.player'),
            avatar: getSafeMatchmakingAvatar(self?.avatar ?? profileImage),
            status: t(self?.connected ? 'lobby.online' : 'lobby.offline'),
          }}
          opponentProfile={{
            label: t('lobby.matchmakingOpponent'),
            name: opponent?.name ?? t('lobby.player'),
            avatar: getSafeMatchmakingAvatar(opponent?.avatar),
            status: t(opponent?.connected ? 'lobby.online' : 'lobby.offline'),
          }}
        />
      )}
      {decisiveOutcome && confirmedOutcome && room?.phase === 'finished' && (
        <ArcadeMatchResult
          outcome={decisiveOutcome}
          gameTitle={localizedTitle}
          selfProfile={{
            name: self?.name ?? (name || t('lobby.player')),
            avatar: getSafeMatchmakingAvatar(self?.avatar ?? profileImage),
            score: Array.isArray(matchScores) ? matchScores[self?.slot ?? 0]?.toLocaleString('fr-FR') ?? '—' : '—',
          }}
          opponentProfile={{
            name: opponent?.name ?? 'Adversaire',
            avatar: getSafeMatchmakingAvatar(opponent?.avatar),
            score: Array.isArray(matchScores) ? matchScores[opponent?.slot ?? 1]?.toLocaleString('fr-FR') ?? '—' : '—',
          }}
          score={Array.isArray(matchScores) ? matchScores.join(' : ') : null}
          reward={room.payout && decisiveOutcome === 'win' ? `${formatAmount(room.payout)} crédits démo` : null}
          rematchDisabled={!connected || !opponent?.connected || Boolean(self?.ready)}
          onRematch={() => { void perform('arena:room:rematch') }}
          onReturn={() => { void leaveRoom() }}
        />
      )}
    </div>
  )
}
