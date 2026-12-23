import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, Check, Clipboard, Link2, LoaderCircle, Users, Wifi, WifiOff } from 'lucide-react'
import { io } from 'socket.io-client'
import type { Socket } from 'socket.io-client'
import './MosswingOnline.css'
import './ArcadeOnline.css'
import CompactGameLobby from './CompactGameLobby'
import { deferMultiplayerSocketConnect, getMultiplayerSocketOptions, getMultiplayerUrl } from './multiplayer-url'
import { getDemoWalletId } from './demo-wallet'
import ArcadeCountdownOverlay from './ArcadeCountdownOverlay'
import { getSafeMatchmakingAvatar } from './matchmaking-profile'
import { useLocalization } from './useLocalization'
import { applyGameWallpaper } from './game-wallpaper'
import MatchmakingProfileSearch, { type MatchmakingSearchProfile } from './MatchmakingProfileSearch'
import ArenaChatPanel from './ArenaChatPanel'
import { createArenaInviteUrl } from './arena-invite'

type Player = { slot: number; you: boolean; name: string; avatar?: string; connected: boolean; ready: boolean }
type Room = {
  code: string
  phase: 'waiting' | 'countdown' | 'running' | 'paused' | 'finished'
  round: number
  countdownEndsAt: number | null
  countdownRemainingMs: number | null
  players: Player[]
  gameState: { board: number[]; turn: number; scores: number[]; winner: number | null }
  yourSlot: number
  stake?: number
  payout?: number
}
type Ack = { ok: boolean; error?: string; code?: string; token?: string; queued?: boolean; matched?: boolean }
type View = 'menu' | 'join' | 'matchmaking' | 'waiting' | 'playing' | 'result' | 'solo'

const socketUrl = getMultiplayerUrl()

function emitAck(socket: Socket, event: string, payload: object = {}) {
  return new Promise<Ack>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('Le serveur ne répond pas. Réessayez.')), 5000)
    socket.emit(event, payload, (response: Ack) => {
      window.clearTimeout(timer)
      if (!response?.ok) {
        reject(new Error(response?.error ?? 'La demande a échoué.'))
        return
      }
      resolve(response)
    })
  })
}

export default function TicTacToeOnline({
  onClose,
  publicJoin = null,
  profileName,
  profileImage,
}: {
  onClose: () => void
  publicJoin?: { game: string; code: string; stake: number } | null
  profileName?: string | null
  profileImage?: string | null
}) {
  const { t } = useLocalization()
  const [view, setView] = useState<View>('menu')
  const [room, setRoom] = useState<Room | null>(null)
  const nickname = profileName?.trim() || 'Pilote'
  const [codeInput, setCodeInput] = useState('')
  const [feedback, setFeedback] = useState('')
  const [connected, setConnected] = useState(false)
  const [chatSocket, setChatSocket] = useState<Socket | null>(null)
  const [matchmaking, setMatchmaking] = useState(false)
  const [matchmakingProfiles, setMatchmakingProfiles] = useState<string[]>([])
  const [matchmakingOpponent, setMatchmakingOpponent] = useState<MatchmakingSearchProfile | null>(null)
  const [copied, setCopied] = useState(false)
  const [shareStatus, setShareStatus] = useState<'copied' | 'shared' | null>(null)
  const [clock, setClock] = useState(0)
  const [frameSource, setFrameSource] = useState('')
  const socketRef = useRef<Socket | null>(null)
  const roomRef = useRef<Room | null>(null)
  const attemptedPublicJoinRef = useRef('')
  const nicknameRef = useRef(nickname)

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    fetch('/games/tic-tac-toe.html', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Tic-Tac-Toe est indisponible (HTTP ${response.status}).`)
        return response.text()
      })
      .then((html) => {
        if (active) setFrameSource(html)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        console.error('Unable to load Tic-Tac-Toe:', error)
        if (active) setFeedback(error instanceof Error ? error.message : 'Impossible de charger le jeu.')
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [])

  useEffect(() => {
    const socket = io(socketUrl, {
      reconnection: true,
      reconnectionAttempts: 8,
      timeout: 8000,
      withCredentials: true,
      ...getMultiplayerSocketOptions(),
    })
    const cancelSocketConnect = deferMultiplayerSocketConnect(socket)
    socketRef.current = socket
    socket.on('connect', () => {
      setConnected(true)
      setChatSocket(socket)
      setFeedback('')
      const publicJoinKey = publicJoin?.game === 'tic-tac-toe'
        ? `${publicJoin.game}:${publicJoin.code}:${publicJoin.stake}`
        : ''
      if (publicJoin && publicJoin.game === 'tic-tac-toe'
        && publicJoinKey && attemptedPublicJoinRef.current !== publicJoinKey) {
        attemptedPublicJoinRef.current = publicJoinKey
        socket.emit('arena:room:join', {
          game: 'tic-tac-toe',
          code: publicJoin.code,
          stake: publicJoin.stake,
          name: nicknameRef.current,
          walletId: getDemoWalletId(),
          avatar: getSafeMatchmakingAvatar(profileImage),
        }, (result: Ack) => {
          if (!result?.ok) setFeedback(result.error ?? 'Impossible de rejoindre ce salon.')
        })
        return
      }
      const saved = window.sessionStorage.getItem('tic-tac-toe-online-room')
      if (!saved) {
        if (roomRef.current) {
          roomRef.current = null
          setRoom(null)
          setView('menu')
        }
        return
      }
      try {
        socket.emit('arena:room:reconnect', JSON.parse(saved), (result: Ack) => {
          if (!result?.ok) {
            window.sessionStorage.removeItem('tic-tac-toe-online-room')
            roomRef.current = null
            setRoom(null)
            setView('menu')
            setFeedback(result?.error ?? 'La salle précédente n’est plus disponible.')
          }
        })
      } catch (error) {
        window.sessionStorage.removeItem('tic-tac-toe-online-room')
        console.warn('Stored Tic-Tac-Toe room data could not be read:', error)
        roomRef.current = null
        setRoom(null)
        setView('menu')
        setFeedback('Les informations de reconnexion sont invalides.')
      }
    })
    socket.on('disconnect', () => {
      setConnected(false)
      setChatSocket(null)
      setMatchmaking(false)
      setMatchmakingProfiles([])
      setMatchmakingOpponent(null)
      setFeedback('Connexion interrompue. Relancez la recherche.')
    })
    socket.on('connect_error', (error: Error) => {
      setConnected(false)
      setChatSocket(null)
      setMatchmaking(false)
      setMatchmakingProfiles([])
      setMatchmakingOpponent(null)
      setFeedback(`Serveur multijoueur inaccessible : ${error.message}`)
    })
    socket.on('arena:matchmaking:profiles', (payload: {
      game?: unknown
      stake?: unknown
      profiles?: unknown
    }) => {
      if (payload?.game !== 'tic-tac-toe' || payload.stake !== 0 || !Array.isArray(payload.profiles)) return
      setMatchmakingProfiles(payload.profiles
        .filter((profile): profile is { name: string } => Boolean(profile && typeof profile === 'object'
          && 'name' in profile && typeof profile.name === 'string'))
        .map((profile) => profile.name.trim().slice(0, 18))
        .filter((name) => name.length > 0))
    })
    socket.on('arena:state', (next: Room) => {
      const localRoom = next.countdownRemainingMs === null
        ? next
        : { ...next, countdownEndsAt: Date.now() + next.countdownRemainingMs }
      roomRef.current = localRoom
      setRoom(localRoom)
      setMatchmaking(false)
      setMatchmakingProfiles([])
      setMatchmakingOpponent(null)
      if (next.phase === 'countdown') setClock(Date.now())
      setView(next.phase === 'finished' ? 'result'
        : ['running', 'paused'].includes(next.phase) ? 'playing' : 'waiting')
    })
    socket.on('arena:expired', ({ message }: { message?: string }) => {
      window.sessionStorage.removeItem('tic-tac-toe-online-room')
      roomRef.current = null
      setRoom(null)
      setView('menu')
      setFeedback(message ?? 'Le salon a expiré.')
    })
    socket.on('arena:closed', ({ reason }: { reason?: string } = {}) => {
      window.sessionStorage.removeItem('tic-tac-toe-online-room')
      roomRef.current = null
      setRoom(null)
      setView('menu')
      setFeedback(reason ?? 'La salle a été fermée.')
    })
    socket.on('arena:room:joined', ({ code, token }: { code: string; token: string }) => {
      window.sessionStorage.setItem('tic-tac-toe-online-room', JSON.stringify({ code, token }))
    })
    socket.on('arena:matchmaking:error', ({ message }: { message?: string }) => {
      setMatchmaking(false)
      setMatchmakingProfiles([])
      setMatchmakingOpponent(null)
      setFeedback(message ?? 'La recherche de partie a échoué.')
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
    return () => {
      socket.removeAllListeners()
      cancelSocketConnect()
      socket.disconnect()
      socketRef.current = null
      setChatSocket((current) => current === socket ? null : current)
    }
  }, [profileImage, publicJoin, publicJoin?.code, publicJoin?.game, publicJoin?.stake])

  useEffect(() => {
    if (room?.phase !== 'countdown') return
    const timer = window.setInterval(() => setClock(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [room?.phase])

  async function perform(event: string, payload: object = {}) {
    const socket = socketRef.current
    if (!socket?.connected) {
      setFeedback('Le serveur multijoueur n’est pas connecté.')
      return null
    }
    try {
      setFeedback('')
      return await emitAck(socket, event, payload)
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'La demande a échoué.')
      return null
    }
  }

  async function searchOpponent() {
    setFeedback('')
    setView('matchmaking')
    setMatchmaking(true)
    setMatchmakingProfiles([])
    setMatchmakingOpponent(null)
    const result = await perform('arena:matchmaking:join', {
      game: 'tic-tac-toe',
      stake: 0,
      name: nickname,
      walletId: getDemoWalletId(),
      avatar: getSafeMatchmakingAvatar(profileImage),
    })
    setMatchmaking(result?.queued === true || result?.matched === true)
  }

  async function cancelMatchmaking(returnToMenu = false) {
    const result = await perform('arena:matchmaking:cancel')
    if (!result?.matched) {
      setMatchmaking(false)
      setMatchmakingProfiles([])
      setMatchmakingOpponent(null)
      if (result || returnToMenu) setView('menu')
    }
  }

  async function joinRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = await perform('arena:room:join', {
      game: 'tic-tac-toe',
      code: codeInput,
      name: nickname,
      walletId: getDemoWalletId(),
      stake: 0,
      avatar: getSafeMatchmakingAvatar(profileImage),
    })
    if (result?.code) setView('waiting')
  }

  async function leaveRoom() {
    await perform('arena:room:leave')
    window.sessionStorage.removeItem('tic-tac-toe-online-room')
    roomRef.current = null
    setRoom(null)
    setView('menu')
  }

  async function shareRoomLink() {
    if (!room) return
    const url = createArenaInviteUrl(window.location.href, {
      game: 'tic-tac-toe',
      code: room.code,
      stake: 0,
    })
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Quantum Duel', text: t('lobby.inviteText'), url })
        setShareStatus('shared')
      } else {
        await navigator.clipboard.writeText(url)
        setShareStatus('copied')
      }
      window.setTimeout(() => setShareStatus(null), 1800)
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      console.error('Unable to share the Tic-Tac-Toe room link:', error)
      setFeedback(t('lobby.shareError'))
    }
  }

  function playCell(cell: number) {
    const currentRoom = roomRef.current
    if (!currentRoom || currentRoom.phase !== 'running'
      || currentRoom.gameState.turn !== currentRoom.yourSlot
      || currentRoom.gameState.board[cell] !== 0) return

    const socket = socketRef.current
    if (!socket?.connected) {
      setFeedback('La connexion au serveur a été perdue.')
      return
    }

    socket.emit('arena:ttt:move', { cell }, (result: Ack) => {
      if (!result?.ok && roomRef.current?.phase === 'running') {
        setFeedback(result.error ?? 'Ce coup n’a pas été accepté.')
      }
    })
  }

  const self = room?.players.find((player) => player.you)
  const opponent = room?.players.find((player) => !player.you)
  const countdown = room?.countdownEndsAt ? Math.max(0, Math.ceil((room.countdownEndsAt - clock) / 1000)) : 3

  if (view === 'matchmaking') {
    return (
      <MatchmakingProfileSearch
        status={matchmakingOpponent ? 'joining' : matchmaking ? 'searching' : 'idle'}
        profiles={matchmakingProfiles.map((name) => ({ name }))}
        opponent={matchmakingOpponent}
        feedback={feedback}
        onStart={() => void searchOpponent()}
        onCancel={() => void cancelMatchmaking()}
        onBack={() => void cancelMatchmaking(true)}
      />
    )
  }

  return (
    <main className={`mosswing-online${['menu', 'join'].includes(view) ? ' is-lobby' : ''}`} data-theme="mosswing">
      {view === 'solo' && frameSource && (
        <iframe
          className="mosswing-frame is-visible"
          title="Quantum Duel — mode solo"
          srcDoc={frameSource}
          onLoad={(event) => applyGameWallpaper(event.currentTarget)}
        />
      )}
      {!['menu', 'join'].includes(view) && (
        <>
          <header className="mosswing-topbar">
            <button
              type="button"
              className="mosswing-back"
              onClick={() => room ? void leaveRoom() : onClose()}
              aria-label="Retour"
            >
              <ArrowLeft size={20} />
            </button>
            <div className="mosswing-wordmark"><span className="mosswing-mark">Q</span><span>QUANTUM DUEL</span></div>
            <span className={`mosswing-connection ${connected ? 'is-online' : ''}`}>
              {connected ? <Wifi size={18} /> : <WifiOff size={18} />}
              <span>{connected ? 'En ligne' : 'Hors ligne'}</span>
            </span>
          </header>
          <p className="game-safety-note">Pièces virtuelles, sans argent réel · 18+</p>
        </>
      )}

      {['menu', 'join', 'waiting'].includes(view) && (
        <section className={`mosswing-lobby${['menu', 'join'].includes(view) ? ' mosswing-lobby--compact' : ''}`} aria-label="Salon Tic-Tac-Toe">
          {['menu', 'join'].includes(view) && (
            <>
              <button type="button" className="mosswing-lobby-back" onClick={onClose} aria-label="Retour aux jeux">
                <ArrowLeft size={20} />
              </button>
            </>
          )}
          {view === 'waiting' && room ? (
            <div className="mosswing-panel mosswing-room-panel">
              <button type="button" className="mosswing-panel-back" onClick={() => void leaveRoom()}><ArrowLeft size={17} /> Retour</button>
              <span className="mosswing-eyebrow">SALLE PRIVÉE</span><h1>Prêts à jouer ?</h1>
              <div className="mosswing-room-actions">
                <button type="button" className="mosswing-room-code" onClick={() => {
                  void navigator.clipboard.writeText(room.code).then(() => setCopied(true)).catch((error: unknown) => {
                    console.error('Unable to copy the Tic-Tac-Toe room code:', error)
                    setFeedback('Copie impossible. Notez le code affiché.')
                  })
                }}><span>{room.code}</span>{copied ? <Check size={19} /> : <Clipboard size={19} />}</button>
                {room.phase === 'waiting' && room.players.length === 1 && (
                  <button type="button" className="arcade-secondary-button mosswing-room-share" onClick={() => void shareRoomLink()}>
                    <Link2 size={16} aria-hidden="true" />
                    {shareStatus === 'shared' ? t('lobby.linkShared') : shareStatus === 'copied' ? t('lobby.linkCopied') : t('lobby.shareInvite')}
                  </button>
                )}
              </div>
              <div className="mosswing-player-slots">{[0, 1].map((slot) => {
                const player = room.players.find((item) => item.slot === slot)
                return <div className={`mosswing-player-slot ${player?.connected ? 'is-connected' : ''}`} key={slot}>
                  <span className="mosswing-player-avatar">{slot === 0 ? '01' : '02'}</span>
                  <span><strong>{player?.name ?? `Joueur ${slot + 1}`}{player?.you ? ' · Vous' : ''}</strong><small>{player?.connected ? player.ready ? 'Prêt' : 'Connecté' : 'Connexion…'}</small></span>
                  <i className={player?.connected ? 'is-connected' : ''} />
                </div>
              })}</div>
              {room.phase === 'countdown' ? <p className="mosswing-countdown"><span>{countdown}</span> Le duel commence…</p> : (
                <button type="button" className="mosswing-primary mosswing-ready" disabled={!connected || !opponent?.connected || Boolean(self?.ready)} onClick={() => void perform('arena:room:ready', { ready: true })}>
                  {self?.ready ? <><Check size={19} /> Prêt</> : <><Users size={19} /> Je suis prêt</>}
                </button>
              )}
              {!opponent?.connected && <p className="mosswing-status">En attente du deuxième joueur… Partagez le code.</p>}
              {feedback && <p className="mosswing-feedback" role="status">{feedback}</p>}
            </div>
          ) : (
            <main className="arcade-lobby-card">
              <CompactGameLobby
                title="Quantum Duel"
                icons={['🔑', '🏁', '⚔️']}
                connected={connected}
                onSolo={() => setView('solo')}
                onSearch={() => { void searchOpponent() }}
                searching={matchmaking}
                onCancelSearch={() => { void cancelMatchmaking() }}
                joinOpen={view === 'join'}
                onToggleJoin={() => setView(view === 'join' ? 'menu' : 'join')}
                code={codeInput}
                onCodeChange={setCodeInput}
                onJoin={(event) => { void joinRoom(event) }}
                feedback={feedback}
              />
            </main>
          )}
        </section>
      )}

      {view === 'playing' && room && (
        <>
          {opponent && chatSocket && (
            <ArenaChatPanel
              key={`${room.code}-chat`}
              socket={chatSocket}
              roomCode={room.code}
              playerSlot={room.yourSlot}
              opponentName={opponent.name}
              connected={connected}
              opponentConnected={opponent.connected}
            />
          )}
          <div className="mosswing-duel-hud">
            <div className="mosswing-score-card is-you"><span>{self?.name ?? 'VOUS'}</span><strong>{room.gameState.scores[room.yourSlot] ?? 0}</strong><small>{room.gameState.turn === room.yourSlot ? 'À vous de jouer' : 'À l’adversaire'}</small></div>
            <span className="mosswing-vs">VS</span>
            <div className="mosswing-score-card"><span>{opponent?.name ?? 'ADVERSAIRE'}</span><strong>{room.gameState.scores[1 - room.yourSlot] ?? 0}</strong><small>{opponent?.connected ? 'Connecté' : 'Reconnexion…'}</small></div>
          </div>
          <section className="ttt-online-game" aria-label="Partie de Tic-Tac-Toe">
            <p className="ttt-online-status" role="status">
              {room.gameState.turn === room.yourSlot ? 'À vous de jouer' : 'Au tour de votre adversaire'}
            </p>
            <div className="ttt-online-board" role="group" aria-label="Grille de Tic-Tac-Toe">
              {room.gameState.board.map((mark, cell) => (
                <button
                  type="button"
                  className={`ttt-online-cell${mark === 1 ? ' is-cross' : mark === 2 ? ' is-circle' : ''}`}
                  key={cell}
                  aria-label={`Case ${cell + 1} : ${mark === 1 ? 'croix' : mark === 2 ? 'cercle' : 'vide'}`}
                  disabled={room.phase !== 'running' || room.gameState.turn !== room.yourSlot || mark !== 0}
                  onClick={() => playCell(cell)}
                >
                  {mark === 1 ? '×' : mark === 2 ? '○' : ''}
                </button>
              ))}
            </div>
          </section>
          {feedback && <p className="mosswing-feedback" role="status">{feedback}</p>}
        </>
      )}

      {view === 'result' && room && (
        <section className="mosswing-result-shade">
          <div className="mosswing-panel mosswing-result-panel">
            <span className="mosswing-eyebrow">MANCHE TERMINÉE</span>
            <h1>{room.gameState.winner === null ? 'ÉGALITÉ' : room.gameState.winner === room.yourSlot ? 'VICTOIRE' : 'DÉFAITE'}</h1>
            <p>{room.gameState.winner === null ? 'La grille est complète : égalité !' : `${room.players.find((item) => item.slot === room.gameState.winner)?.name ?? 'Un joueur'} remporte la manche.`}</p>
            <div className="mosswing-result-scores"><div><small>VOTRE SCORE</small><strong>{room.gameState.scores[room.yourSlot] ?? 0}</strong></div><div><small>ADVERSAIRE</small><strong>{room.gameState.scores[1 - room.yourSlot] ?? 0}</strong></div></div>
            <button type="button" className="mosswing-primary" disabled={!connected || !opponent?.connected || Boolean(self?.ready)} onClick={() => void perform('arena:room:rematch')}>{self?.ready ? <><LoaderCircle size={18} /> En attente…</> : 'Revanche'}</button>
            <button type="button" className="mosswing-secondary" onClick={() => void leaveRoom()}>Retour au menu</button>
          </div>
        </section>
      )}
      {room?.phase === 'countdown' && (
        <ArcadeCountdownOverlay
          seconds={countdown}
          label={t('lobby.startIn')}
          gameTitle="Quantum Duel"
          selfProfile={{
            label: t('lobby.matchmakingYourProfile'),
            name: self?.name ?? nickname,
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
    </main>
  )
}
