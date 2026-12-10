import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent } from 'react'
import { ArrowLeft, Check, Clipboard, Hourglass, LoaderCircle, Users, Wifi, WifiOff } from 'lucide-react'
import { io } from 'socket.io-client'
import type { Socket } from 'socket.io-client'
import './ArcadeOnline.css'
import { getMultiplayerUrl } from './multiplayer-url'
import { getDemoWalletId } from './demo-wallet'
import { useLocalization } from './useLocalization'
import ArcadeMatchResult from './ArcadeMatchResult'
import ArcadeCountdownOverlay from './ArcadeCountdownOverlay'
import { useArcadeFeedbackAudio } from './ArcadeFeedbackAudio'
import { getSafeMatchmakingAvatar } from './matchmaking-profile'
import type { ArcadeGameId } from './arcade-game-ids'
import { applyGameWallpaper } from './game-wallpaper'

export type { ArcadeGameId } from './arcade-game-ids'

type Player = { slot: number; you: boolean; name: string; avatar?: string; connected: boolean; ready: boolean }
type Room = {
  code: string
  game: ArcadeGameId
  phase: 'waiting' | 'countdown' | 'running' | 'paused' | 'finished'
  round: number
  seed: number | null
  countdownEndsAt: number | null
  countdownRemainingMs: number | null
  players: Player[]
  gameState: unknown
  yourSlot: number
  isPublic?: boolean
  stake?: number
  payout?: number
  winnerSlot?: number | null
  ghasaqMode?: 'coop' | 'duel'
}
type Ack = { ok: boolean; error?: string; code?: string; token?: string; queued?: boolean; matched?: boolean }
type MatchmakingProfile = { name: string; avatar?: string }
type View = 'home' | 'join' | 'matchmaking' | 'lobby' | 'game' | 'solo' | 'local'
type MatchmakingStatus = 'idle' | 'searching' | 'joining'
type ScoreState = { score?: unknown; scores?: unknown; players?: unknown }

const socketUrl = getMultiplayerUrl()
const DEFAULT_DEMO_STAKE = 500
const gameDetails: Record<ArcadeGameId, { title: string; label: string }> = {
  'ping-pong': { title: 'Ping Pong', label: 'PING-PONG' },
  'basketball-stars': { title: 'Basketball Stars', label: 'BASKETBALL' },
  'ball-rush': { title: 'Ball Rush 3D', label: 'BALL RUSH 3D' },
  'forest-bridge': { title: 'Pont de la forêt 3D', label: 'PONT DE LA FORÊT 3D' },
  'damned-maze': { title: 'Le Labyrinthe des Damnés', label: 'LE LABYRINTHE DES DAMNÉS' },
  'princess-race': { title: 'La Course vers la Princesse', label: 'COURSE VERS LA PRINCESSE' },
  'grotte-aux-couteaux': { title: 'Grotte aux Couteaux', label: 'GROTTE AUX COUTEAUX' },
  'colonnes-du-canyon': { title: 'Colonnes du Canyon', label: 'COLONNES DU CANYON' },
  'arena-helice': { title: 'Arène Hélice', label: 'ARÈNE HÉLICE' },
  'duel-de-troncs': { title: 'Duel de Troncs', label: 'DUEL DE TRONCS' },
  'chess-3d': { title: 'Échecs 3D', label: 'ÉCHECS 3D' },
  embuscade: { title: 'Embuscade', label: 'EMBUSCADE' },
  'moto-taxi-afrique': { title: 'Moto Taxi Afrique', label: 'MOTO TAXI AFRIQUE' },
  'chemin-de-couleurs': { title: 'Chemin de couleurs 3D', label: 'CHEMIN DE COULEURS' },
  'duel-de-cartes': { title: 'Duel de cartes 3D', label: 'DUEL DE CARTES' },
  ghasaq: { title: 'Ghasaq — FPS de survie', label: 'GHASAQ' },
  'counter-siege': { title: 'Counter Siege', label: 'COUNTER SIEGE' },
  dashbot: { title: 'DashBot', label: 'DASHBOT' },
  'piaf-plume': { title: 'Piaf Plume', label: 'PIAF PLUME' },
  'lave-montante': { title: 'Lave Montante', label: 'LAVE MONTANTE' },
  'mirror-run': { title: 'Mirror Run', label: 'MIRROR RUN' },
  'cube-2x2-chrono': { title: 'Cube 2×2 Chrono', label: 'CUBE 2×2 CHRONO' },
  'dino-duel': { title: 'Dino Duel', label: 'DINO DUEL' },
  'kiko-quest': { title: 'Kiko Quest', label: 'KIKO QUEST' },
  'snake-ia': { title: 'Snake contre l’IA', label: 'SNAKE' },
}

const gameHeroImages: Record<ArcadeGameId, string> = {
  'ping-pong': '/images/game-ping-pong.jpg',
  'basketball-stars': '/images/game-basketball-stars.jpg',
  'ball-rush': '/images/game-ball-rush.jpg',
  'forest-bridge': '/images/forest-bridge.jpg',
  'damned-maze': '/images/damned-maze.jpg',
  'princess-race': '/images/princess-race.jpg',
  'grotte-aux-couteaux': '/images/game-stone.jpg',
  'colonnes-du-canyon': '/images/game-western.svg',
  'arena-helice': '/images/arena-helice.gif',
  'duel-de-troncs': '/images/duel-de-troncs.jpg',
  'chess-3d': '/images/game-chess-neon.webp',
  embuscade: '/images/game-embuscade-sniper.webp',
  'moto-taxi-afrique': '/images/moto-taxi-afrique.jpg',
  'chemin-de-couleurs': '/images/chemin-de-couleurs.jpg',
  'duel-de-cartes': '/images/duel-de-cartes.jpg',
  ghasaq: '/images/ghasaq.jpg',
  'counter-siege': '/images/cannon-duel.jpg',
  dashbot: '/games/dashbot/assets/we.png',
  'piaf-plume': '/images/piaf-plume.svg',
  'lave-montante': '/images/lave-montante.svg',
  'mirror-run': '/images/mirror-run.svg',
  'cube-2x2-chrono': '/images/game-cube-2x2-color.webp',
  'dino-duel': '/images/game-dino-neon.webp',
  'kiko-quest': '/images/game-dragon.svg',
  'snake-ia': '/images/game-snake-neon.webp',
}

function getBridgeName(game: ArcadeGameId) {
  return game === 'basketball-stars' ? 'basketball' : game
}

function usesInjectedBridge(game: ArcadeGameId) {
  return game === 'chess-3d' || game === 'embuscade'
    || game === 'moto-taxi-afrique' || game === 'chemin-de-couleurs'
    || game === 'duel-de-cartes' || game === 'ghasaq' || game === 'snake-ia'
    || game === 'counter-siege' || game === 'dashbot'
}

function getGameFile(game: ArcadeGameId) {
  if (game === 'ghasaq' || game === 'counter-siege' || game === 'dashbot') return `${game}/index.html`
  return game
}

function isMinimalRoomGame(game: ArcadeGameId) {
  return game === 'counter-siege' || game === 'dashbot'
}

function isSuppliedRunGame(game: ArcadeGameId) {
  return game === 'piaf-plume' || game === 'lave-montante' || game === 'mirror-run'
    || game === 'cube-2x2-chrono' || game === 'dino-duel' || game === 'kiko-quest'
}

function isFreeOnlyGame(game: ArcadeGameId) {
  return game === 'ghasaq' || isMinimalRoomGame(game)
    || game === 'piaf-plume' || game === 'lave-montante' || game === 'mirror-run'
    || game === 'cube-2x2-chrono' || game === 'dino-duel' || game === 'kiko-quest' || game === 'snake-ia'
}

function getInjectedBridgeFile(game: ArcadeGameId) {
  return isMinimalRoomGame(game)
    ? `/games/${game}/online.js`
    : `/games/${getBridgeName(game)}-online.js`
}

const helixKeyboardSlots: Record<string, 0 | 1> = {
  KeyW: 0, KeyS: 0, KeyA: 0, KeyD: 0, Space: 0, ShiftLeft: 0,
  ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1,
  Enter: 1, ShiftRight: 1, Numpad0: 1, NumpadEnter: 1,
}

const trunkKeyboardActions: Record<string, { slot: 0 | 1; action: 'left' | 'right' | 'jump' }> = {
  KeyA: { slot: 0, action: 'left' },
  KeyD: { slot: 0, action: 'right' },
  KeyW: { slot: 0, action: 'jump' },
  Space: { slot: 0, action: 'jump' },
  ArrowLeft: { slot: 1, action: 'left' },
  ArrowRight: { slot: 1, action: 'right' },
  ArrowUp: { slot: 1, action: 'jump' },
}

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

function clearMatchmakingTimers(
  matchmakingRef: { current: boolean },
  pollRef: { current: number | null },
  timeoutRef: { current: number | null },
) {
  matchmakingRef.current = false
  if (pollRef.current !== null) window.clearInterval(pollRef.current)
  if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current)
  pollRef.current = null
  timeoutRef.current = null
}

function getGhasaqStartConfig(state: unknown): object | null {
  if (!state || typeof state !== 'object' || !('startConfig' in state)) return null
  const config = state.startConfig
  return config && typeof config === 'object' ? config : null
}

function getScores(state: unknown, game: ArcadeGameId): [number, number] | null {
  if (!state || typeof state !== 'object') return null
  const result = state as ScoreState
  if (game === 'ball-rush' && Array.isArray(result.players) && result.players.length === 2) {
    const scores = result.players.map((player) => player && typeof player === 'object'
      ? (player as { score?: unknown }).score
      : null)
    if (scores.every((score): score is number => typeof score === 'number' && Number.isFinite(score))) {
      return [scores[0], scores[1]]
    }
    return null
  }
  const scores = Array.isArray(result.scores) ? result.scores : result.score
  if (Array.isArray(scores) && scores.length === 2
    && scores.every((score): score is number => typeof score === 'number' && Number.isFinite(score))) {
    return [scores[0], scores[1]]
  }
  return null
}

export default function ArcadeOnline({
  game,
  onClose,
  publicJoin = null,
  onWalletBalance,
  profileName,
  profileImage,
}: {
  game: ArcadeGameId
  onClose: () => void
  publicJoin?: { game: string; code: string; stake: number } | null
  onWalletBalance?: (balance: number) => void
  profileName?: string | null
  profileImage?: string | null
}) {
  const { t } = useLocalization()
  const { prepare: prepareAudio, play: playAudio } = useArcadeFeedbackAudio(game)
  const [view, setView] = useState<View>('home')
  const [room, setRoom] = useState<Room | null>(null)
  const nickname = profileName?.trim() || 'Joueur'
  const [codeInput, setCodeInput] = useState('')
  const [feedback, setFeedback] = useState('')
  const [connected, setConnected] = useState(false)
  const [matchmakingStatus, setMatchmakingStatus] = useState<MatchmakingStatus>('idle')
  const [matchmakingOpponent, setMatchmakingOpponent] = useState<MatchmakingProfile | null>(null)
  const [matchmakingProfiles, setMatchmakingProfiles] = useState<MatchmakingProfile[]>([])
  const [copied, setCopied] = useState(false)
  const [clock, setClock] = useState(0)
  const socketRef = useRef<Socket | null>(null)
  const matchmakingRef = useRef(false)
  const pendingRoomSearchRef = useRef(false)
  const matchmakingPollRef = useRef<number | null>(null)
  const matchmakingTimeoutRef = useRef<number | null>(null)
  const matchmakingStakeRef = useRef(0)
  const lastCountdownSoundRef = useRef('')
  const lastResultSoundRef = useRef('')
  const matchmakingRevealRef = useRef(false)
  const pendingMatchRoomRef = useRef<Room | null>(null)
  const pendingMatchOpponentRef = useRef<MatchmakingProfile | null>(null)
  const matchmakingRevealTimerRef = useRef<number | null>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const frameBridgeReadyRef = useRef(false)
  const roomRef = useRef<Room | null>(null)
  const enabledRoundRef = useRef('')
  const finishRequestedRef = useRef(false)
  const attemptedPublicJoinRef = useRef('')
  const helixHeldKeysRef = useRef(new Set<string>())
  const trunkHeldKeysRef = useRef(new Set<string>())
  const helixTouchPointersRef = useRef(new Map<number, 'left' | 'right' | 'up' | 'down' | 'jump'>())
  const nicknameRef = useRef(nickname)
  const walletBalanceCallbackRef = useRef(onWalletBalance)

  const applyRoomState = useCallback((next: Room) => {
    clearMatchmakingTimers(matchmakingRef, matchmakingPollRef, matchmakingTimeoutRef)
    setMatchmakingStatus('idle')
    const localRoom = next.countdownRemainingMs === null
      ? next
      : { ...next, countdownEndsAt: Date.now() + next.countdownRemainingMs }
    roomRef.current = localRoom
    setRoom(localRoom)
    if (localRoom.phase === 'countdown') setClock(Date.now())
    if (next.phase !== 'running') finishRequestedRef.current = false
    setView(next.phase === 'running' || next.phase === 'paused'
      || next.phase === 'finished' && (game === 'princess-race' || game === 'damned-maze'
        || game === 'grotte-aux-couteaux' || game === 'colonnes-du-canyon'
        || game === 'moto-taxi-afrique' || game === 'chemin-de-couleurs'
        || game === 'duel-de-cartes' || game === 'ghasaq' || isMinimalRoomGame(game)
        || isSuppliedRunGame(game)) ? 'game' : 'lobby')
    if (next.phase === 'running' || next.phase === 'paused') {
      frameRef.current?.contentWindow?.postMessage({
        type: `${getBridgeName(game)}:${next.phase === 'paused' ? 'pause' : 'resume'}`,
      }, window.location.origin)
    }
  }, [game])

  const scheduleMatchmakingReveal = useCallback(() => {
    if (matchmakingRevealTimerRef.current !== null) return
    matchmakingRevealTimerRef.current = window.setTimeout(() => {
      matchmakingRevealTimerRef.current = null
      matchmakingRevealRef.current = false
      const opponent = pendingMatchOpponentRef.current
      pendingMatchOpponentRef.current = null
      if (opponent) setMatchmakingOpponent(opponent)
      const pendingRoom = pendingMatchRoomRef.current
      pendingMatchRoomRef.current = null
      if (pendingRoom) applyRoomState(pendingRoom)
    }, 500)
  }, [applyRoomState])

  const clearMatchmakingReveal = useCallback(() => {
    if (matchmakingRevealTimerRef.current !== null) {
      window.clearTimeout(matchmakingRevealTimerRef.current)
      matchmakingRevealTimerRef.current = null
    }
    matchmakingRevealRef.current = false
    pendingMatchRoomRef.current = null
    pendingMatchOpponentRef.current = null
  }, [])

  useEffect(() => {
    nicknameRef.current = nickname
    walletBalanceCallbackRef.current = onWalletBalance
  }, [nickname, onWalletBalance])

  useEffect(() => {
    if (game !== 'arena-helice') return

    function sendKeyboard(code?: string, pressed?: boolean) {
      frameRef.current?.contentWindow?.postMessage({
        type: 'arena-helice:keyboard',
        ...(code ? { code, pressed } : { reset: true }),
      }, window.location.origin)
    }

    function onKeyDown(event: KeyboardEvent) {
      const current = roomRef.current
      const slot = helixKeyboardSlots[event.code]
      if (slot === undefined || !current || current.game !== game || current.phase !== 'running') return
      event.preventDefault()
      if (slot !== current.yourSlot || event.repeat || helixHeldKeysRef.current.has(event.code)) return
      helixHeldKeysRef.current.add(event.code)
      sendKeyboard(event.code, true)
    }

    function onKeyUp(event: KeyboardEvent) {
      if (!helixHeldKeysRef.current.delete(event.code)) return
      event.preventDefault()
      sendKeyboard(event.code, false)
    }

    function releaseKeys() {
      if (helixHeldKeysRef.current.size === 0) return
      helixHeldKeysRef.current.clear()
      sendKeyboard()
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', releaseKeys)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', releaseKeys)
      releaseKeys()
    }
  }, [game, view])

  useEffect(() => {
    if (game !== 'duel-de-troncs') return

    function sendKeyboard(code?: string, pressed?: boolean) {
      frameRef.current?.contentWindow?.postMessage({
        type: 'duel-de-troncs:keyboard',
        ...(code ? { code, pressed } : { reset: true }),
      }, window.location.origin)
    }

    function onKeyDown(event: KeyboardEvent) {
      const current = roomRef.current
      const control = trunkKeyboardActions[event.code]
      if (!control || current?.game !== game || current.phase !== 'running') return
      event.preventDefault()
      if (control.slot !== current.yourSlot || event.repeat || trunkHeldKeysRef.current.has(event.code)) return
      trunkHeldKeysRef.current.add(event.code)
      sendKeyboard(event.code, true)
    }

    function onKeyUp(event: KeyboardEvent) {
      if (!trunkHeldKeysRef.current.delete(event.code)) return
      event.preventDefault()
      sendKeyboard(event.code, false)
    }

    function releaseKeys() {
      if (trunkHeldKeysRef.current.size === 0) return
      trunkHeldKeysRef.current.clear()
      sendKeyboard()
    }

    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keyup', onKeyUp, true)
    window.addEventListener('blur', releaseKeys)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keyup', onKeyUp, true)
      window.removeEventListener('blur', releaseKeys)
      releaseKeys()
    }
  }, [game])

  useEffect(() => {
    const socket = io(socketUrl, {
      reconnection: true,
      reconnectionAttempts: 8,
      timeout: 8000,
      withCredentials: true,
      transports: ['websocket', 'polling'],
    })
    socketRef.current = socket
    socket.on('connect', () => {
      setConnected(true)
      setFeedback('')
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
          name: nicknameRef.current,
          walletId: getDemoWalletId(),
          avatar: getSafeMatchmakingAvatar(profileImage),
        }, (result: Ack) => {
          if (!result?.ok) setFeedback(result.error ?? 'Impossible de rejoindre ce salon.')
        })
        return
      }
      const saved = window.sessionStorage.getItem(`arcade-online-${game}`)
      if (!saved) {
        if (roomRef.current) {
          roomRef.current = null
          setRoom(null)
          setView('home')
          enabledRoundRef.current = ''
        }
        return
      }
      try {
        socket.emit('arena:room:reconnect', JSON.parse(saved), (result: Ack) => {
          if (!result?.ok) {
            window.sessionStorage.removeItem(`arcade-online-${game}`)
            roomRef.current = null
            setRoom(null)
            setView('home')
            enabledRoundRef.current = ''
            setFeedback(result?.error ?? 'La salle précédente n’est plus disponible.')
          }
        })
      } catch (error) {
        window.sessionStorage.removeItem(`arcade-online-${game}`)
        console.warn('Stored arcade room data could not be read:', error)
        setFeedback('Les informations de reconnexion sont invalides.')
      }
    })
    socket.on('disconnect', () => {
      setConnected(false)
      const wasSearching = matchmakingRef.current || matchmakingRevealRef.current
      clearMatchmakingTimers(matchmakingRef, matchmakingPollRef, matchmakingTimeoutRef)
      clearMatchmakingReveal()
      setMatchmakingStatus('idle')
      setMatchmakingOpponent(null)
      setMatchmakingProfiles([])
      if (wasSearching) setFeedback('Connexion interrompue. Relancez la recherche.')
    })
    socket.on('connect_error', (error: Error) => {
      setConnected(false)
      clearMatchmakingTimers(matchmakingRef, matchmakingPollRef, matchmakingTimeoutRef)
      clearMatchmakingReveal()
      setMatchmakingStatus('idle')
      setMatchmakingOpponent(null)
      setMatchmakingProfiles([])
      setFeedback(`Serveur multijoueur inaccessible : ${error.message}`)
    })
    socket.on('arena:matchmaking:profiles', (payload: {
      game?: unknown
      stake?: unknown
      profiles?: unknown
    }) => {
      if (payload?.game !== game || payload.stake !== matchmakingStakeRef.current
        || !Array.isArray(payload.profiles)) return
      const profiles = payload.profiles
        .filter((profile): profile is { name: string } => Boolean(profile && typeof profile === 'object'
          && 'name' in profile && typeof profile.name === 'string'))
        .map((profile) => ({ name: profile.name.trim().slice(0, 18) }))
        .filter((profile) => profile.name.length > 0)
      setMatchmakingProfiles(profiles)
    })
    socket.on('arena:matchmaking:found', (payload: { opponent?: { name?: unknown; avatar?: unknown } }) => {
      const foundOpponent = payload?.opponent
      const name = foundOpponent?.name
      if (typeof name !== 'string' || name.trim().length === 0) return
      clearMatchmakingTimers(matchmakingRef, matchmakingPollRef, matchmakingTimeoutRef)
      matchmakingRevealRef.current = true
      const opponent = {
        name: name.trim().slice(0, 18),
        avatar: getSafeMatchmakingAvatar(foundOpponent?.avatar),
      }
      pendingMatchOpponentRef.current = opponent
      setMatchmakingOpponent(opponent)
      playAudio('match')
      setMatchmakingStatus('joining')
      setFeedback('')
      scheduleMatchmakingReveal()
    })
    socket.on('arena:matchmaking:error', ({ message }: { message?: string }) => {
      if (!matchmakingRef.current) return
      clearMatchmakingTimers(matchmakingRef, matchmakingPollRef, matchmakingTimeoutRef)
      setMatchmakingStatus('idle')
      setMatchmakingProfiles([])
      setFeedback(message ?? 'La recherche de partie a échoué.')
    })
    socket.on('arena:state', (next: Room) => {
      if (next.game !== game) return
      if (matchmakingRevealRef.current) {
        pendingMatchRoomRef.current = next
        scheduleMatchmakingReveal()
        return
      }
      applyRoomState(next)
    })
    socket.on('arena:room:joined', ({ code, token }: { code: string; token: string }) => {
      window.sessionStorage.setItem(`arcade-online-${game}`, JSON.stringify({ code, token }))
    })
    socket.on('arena:demo-wallet', ({ balance }: { balance: number }) => {
      if (Number.isFinite(balance)) walletBalanceCallbackRef.current?.(balance)
    })
    socket.on('arena:remote-input', ({ slot, input }: { slot: number; input: unknown }) => {
      const current = roomRef.current
      if (current?.game !== game) return
      if (isMinimalRoomGame(game)) {
        if (slot === current.yourSlot) return
      } else if (game === 'arena-helice' || game === 'moto-taxi-afrique') {
        if (slot === current.yourSlot) return
      } else if (slot !== 1 && game !== 'ghasaq') return
      frameRef.current?.contentWindow?.postMessage({ type: `${getBridgeName(game)}:remote-input`, input }, window.location.origin)
    })
    socket.on('arena:expired', ({ message }: { message?: string }) => {
      window.sessionStorage.removeItem(`arcade-online-${game}`)
      roomRef.current = null
      setRoom(null)
      setView('home')
      setFeedback(message ?? 'Le salon a expiré.')
    })
    socket.on('arena:closed', ({ reason }: { reason?: string } = {}) => {
      window.sessionStorage.removeItem(`arcade-online-${game}`)
      roomRef.current = null
      setRoom(null)
      setView('home')
      setFeedback(reason ?? 'La salle a été fermée.')
    })
    return () => {
      clearMatchmakingTimers(matchmakingRef, matchmakingPollRef, matchmakingTimeoutRef)
      clearMatchmakingReveal()
      socket.removeAllListeners()
      socket.disconnect()
      socketRef.current = null
      roomRef.current = null
    }
  }, [applyRoomState, clearMatchmakingReveal, game, playAudio, profileImage, publicJoin, publicJoin?.code, publicJoin?.game, publicJoin?.stake, scheduleMatchmakingReveal])

  useEffect(() => {
    if (room?.phase !== 'countdown') return
    const timer = window.setInterval(() => setClock(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [room?.phase])

  useEffect(() => {
    const current = room
    if (!current || !['running', 'finished'].includes(current.phase) || !frameRef.current?.contentWindow) return
    if (usesInjectedBridge(game) && !frameBridgeReadyRef.current) return
    const roundKey = `${current.code}-${current.round}`
    if (current.phase === 'running' && enabledRoundRef.current !== roundKey) {
      enabledRoundRef.current = roundKey
      frameRef.current.contentWindow.postMessage({
        type: `${getBridgeName(game)}:enable`,
        slot: current.yourSlot,
        round: current.round,
        mode: current.ghasaqMode,
        phase: current.phase,
        seed: current.seed,
        startConfig: getGhasaqStartConfig(current.gameState),
        names: current.players.map((player) => player.name),
      }, window.location.origin)
    }
    if (current.gameState) {
      frameRef.current.contentWindow.postMessage({
        type: `${getBridgeName(game)}:state`,
        state: current.gameState,
        slot: current.yourSlot,
        phase: current.phase,
        result: {
          code: current.code,
          round: current.round,
          yourSlot: current.yourSlot,
          winnerSlot: current.winnerSlot,
          stake: current.stake,
          payout: current.payout,
          players: current.players,
        },
      }, window.location.origin)
    }
  }, [game, room])

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.source !== frameRef.current?.contentWindow || event.origin !== window.location.origin) return
      const message = event.data as { type?: unknown; state?: unknown; input?: unknown; message?: unknown } | null
      if (!message || typeof message.type !== 'string') return
      if (game === 'chess-3d' && message.type === 'chess-3d:bridge-error') {
        setFeedback(typeof message.message === 'string' ? message.message : 'Le pont multijoueur des échecs est indisponible.')
        return
      }
      const current = roomRef.current
      const socket = socketRef.current
      if (!current || !socket) return
      if (game === 'damned-maze' && current.phase === 'finished' && message.type === 'damned-maze:lobby') {
        setView('lobby')
        return
      }
      if (game === 'damned-maze' && current.phase === 'finished' && message.type === 'damned-maze:rematch') {
        socket.emit('arena:room:rematch', {}, (result: Ack) => {
          if (!result?.ok) setFeedback(result?.error ?? 'Impossible de relancer la partie.')
        })
        return
      }
      if ((game === 'grotte-aux-couteaux' || game === 'colonnes-du-canyon'
        || game === 'arena-helice' || game === 'duel-de-troncs'
        || game === 'moto-taxi-afrique' || game === 'chemin-de-couleurs'
        || game === 'duel-de-cartes')
        && current.phase === 'finished' && message.type === `${getBridgeName(game)}:rematch`) {
        socket.emit('arena:room:rematch', {}, (result: Ack) => {
          if (!result?.ok) setFeedback(result?.error ?? 'Impossible de relancer la partie.')
        })
        return
      }
      if (!socket.connected || current.phase !== 'running'
        && !(game === 'princess-race' && current.phase === 'finished')
        && !((game === 'grotte-aux-couteaux' || game === 'colonnes-du-canyon'
          || game === 'moto-taxi-afrique' || game === 'chemin-de-couleurs'
          || game === 'duel-de-cartes' || isMinimalRoomGame(game)) && current.phase === 'finished')) return
      if (message.type === `${getBridgeName(game)}:input`) {
        if (game === 'dashbot'
          && message.input && (message.input as { type?: unknown }).type === 'rematch_request') {
          socket.emit('arena:room:rematch', {}, (result: Ack) => {
            if (!result?.ok) setFeedback(result.error ?? 'Impossible de relancer la partie.')
          })
          return
        }
        socket.emit('arena:input', { input: message.input }, (result: Ack) => {
          if (!result?.ok) {
            if (game === 'chess-3d') {
              frameRef.current?.contentWindow?.postMessage({
                type: 'chess-3d:input-rejected',
              }, window.location.origin)
            }
            if (game === 'princess-race') {
              frameRef.current?.contentWindow?.postMessage({
                type: 'princess-race:rejected',
                error: result?.error ?? 'Action refusée par le serveur.',
              }, window.location.origin)
            } else if (game === 'grotte-aux-couteaux' || game === 'colonnes-du-canyon'
              || game === 'arena-helice' || game === 'duel-de-troncs') {
              setFeedback(result?.error ?? 'Le serveur a refusé cette commande.')
            } else if (game === 'ghasaq' && message.input && (message.input as { type?: unknown }).type !== 'snapshot') {
              setFeedback(result?.error ?? 'Le serveur a refusé cette commande.')
            } else if (game === 'cube-2x2-chrono') {
              setFeedback(result?.error ?? 'Le serveur a refusé la synchronisation du cube.')
            }
          }
        })
      } else if (game === 'princess-race' && message.type === 'princess-race:rematch') {
        socket.emit('arena:room:rematch', {}, (result: Ack) => {
          if (!result?.ok) setFeedback(result.error ?? 'Impossible de relancer la partie.')
        })
      } else if (message.type === `${getBridgeName(game)}:state` && game === 'counter-siege') {
        socket.emit('arena:input', { input: message.state }, (result: Ack) => {
          if (!result?.ok) setFeedback(result.error ?? 'La synchronisation du joueur a été refusée.')
        })
      } else if (message.type === `${getBridgeName(game)}:state`) {
        socket.emit('arena:state', { state: message.state }, (result: Ack) => {
          if (!result?.ok && game === 'embuscade' && result.error) setFeedback(result.error)
        })
        const state = message.state as { status?: unknown; state?: unknown } | null
        const hasFinished = game === 'basketball-stars'
          ? state?.status === 'finished'
          : game === 'ping-pong'
            ? state?.state === 'over'
            : game === 'snake-ia'
              ? (message.state as { finished?: unknown } | null)?.finished === true
              : false
        if (hasFinished && !finishRequestedRef.current) {
          finishRequestedRef.current = true
          socket.emit('arena:room:finish')
        }
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [game])

  async function perform(event: string, payload: object = {}) {
    const socket = socketRef.current
    if (!socket?.connected) {
      setFeedback('Le serveur multijoueur n’est pas connecté.')
      return null
    }
    prepareAudio()
    try {
      setFeedback('')
      return await emitAck(socket, event, payload)
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'La demande a échoué.')
      return null
    }
  }

  function startRoomSearch() {
    const socket = socketRef.current
    if (!socket) {
      setFeedback('Le serveur multijoueur n’est pas disponible. Réessayez.')
      return
    }
    if (matchmakingRef.current) return
    if (!socket.connected) {
      if (!pendingRoomSearchRef.current) {
        pendingRoomSearchRef.current = true
        socket.once('connect', () => {
          if (!pendingRoomSearchRef.current) return
          pendingRoomSearchRef.current = false
          startRoomSearch()
        })
      }
      setFeedback('Connexion au serveur… La recherche démarrera dès que la connexion sera rétablie.')
      socket.connect()
      return
    }

    prepareAudio()
    playAudio('search')
    clearMatchmakingTimers(matchmakingRef, matchmakingPollRef, matchmakingTimeoutRef)
    clearMatchmakingReveal()
    const requestedStake = isFreeOnlyGame(game) ? 0 : DEFAULT_DEMO_STAKE
    matchmakingStakeRef.current = requestedStake
    matchmakingRef.current = true
    setMatchmakingStatus('searching')
    setMatchmakingOpponent(null)
    setMatchmakingProfiles([])
    setFeedback('')
    setView('matchmaking')

    socket.timeout(8000).emit('arena:matchmaking:join', {
      game,
      stake: requestedStake,
      name: nicknameRef.current,
      walletId: getDemoWalletId(),
      avatar: getSafeMatchmakingAvatar(profileImage),
    }, (timeoutError: Error | null, result: Ack) => {
      if (timeoutError) {
        clearMatchmakingTimers(matchmakingRef, matchmakingPollRef, matchmakingTimeoutRef)
        setMatchmakingStatus('idle')
        setMatchmakingOpponent(null)
        setMatchmakingProfiles([])
        setFeedback('Le serveur multijoueur ne répond pas à la demande. Redémarrez-le puis relancez la recherche.')
        return
      }
      if (result?.ok) return
      clearMatchmakingTimers(matchmakingRef, matchmakingPollRef, matchmakingTimeoutRef)
      setMatchmakingStatus('idle')
      setMatchmakingOpponent(null)
      setMatchmakingProfiles([])
      setFeedback(result?.error ?? 'Impossible de rejoindre la file de matchmaking.')
    })
  }

  function cancelRoomSearch() {
    const socket = socketRef.current
    if (!socket?.connected) {
      clearMatchmakingTimers(matchmakingRef, matchmakingPollRef, matchmakingTimeoutRef)
      clearMatchmakingReveal()
      setMatchmakingStatus('idle')
      setMatchmakingOpponent(null)
      setMatchmakingProfiles([])
      setFeedback('')
      setView('home')
      return
    }
    socket.emit('arena:matchmaking:cancel', {}, (result: Ack) => {
      if (result?.matched) {
        setMatchmakingStatus('joining')
        setFeedback('')
        return
      }
      if (!result?.ok) {
        setFeedback(result?.error ?? 'Impossible d’annuler la recherche.')
        return
      }
      clearMatchmakingTimers(matchmakingRef, matchmakingPollRef, matchmakingTimeoutRef)
      clearMatchmakingReveal()
      setMatchmakingStatus('idle')
      setMatchmakingOpponent(null)
      setMatchmakingProfiles([])
      setFeedback('')
      setView('home')
    })
  }

  function sendFrameKey(key: string, code: string, pressed: boolean) {
    const frame = frameRef.current?.contentWindow
    if (!frame) return
    frame.dispatchEvent(new KeyboardEvent(pressed ? 'keydown' : 'keyup', {
      key,
      code,
      bubbles: true,
      cancelable: true,
    }))
  }

  function holdFrameKey(key: string, code: string, event: PointerEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    sendFrameKey(key, code, true)
  }

  function releaseFrameKey(key: string, code: string) {
    sendFrameKey(key, code, false)
  }

  function sendHelixTouchInput() {
    let x = 0
    let z = 0
    let jump = false
    for (const action of helixTouchPointersRef.current.values()) {
      if (action === 'left') x -= 1
      else if (action === 'right') x += 1
      else if (action === 'up') z -= 1
      else if (action === 'down') z += 1
      else jump = true
    }
    const magnitude = Math.hypot(x, z)
    if (magnitude > 1) {
      x /= magnitude
      z /= magnitude
    }
    void perform('arena:input', { input: { x, z, jump } })
  }

  function startHelixTouch(action: 'left' | 'right' | 'up' | 'down' | 'jump', event: PointerEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    helixTouchPointersRef.current.set(event.pointerId, action)
    sendHelixTouchInput()
  }

  function stopHelixTouch(event: PointerEvent<HTMLButtonElement>) {
    if (!helixTouchPointersRef.current.delete(event.pointerId)) return
    sendHelixTouchInput()
  }

  async function joinRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = await perform('arena:room:join', {
      game,
      code: codeInput,
      name: nickname,
      walletId: getDemoWalletId(),
      stake: isFreeOnlyGame(game) ? 0 : DEFAULT_DEMO_STAKE,
      avatar: getSafeMatchmakingAvatar(profileImage),
    })
    if (result) setView('lobby')
  }

  async function toggleReady() {
    if (!room) return
    await perform('arena:room:ready', {
      ready: !room.players.find((player) => player.you)?.ready,
    })
  }

  async function requestRematch() {
    await perform('arena:room:rematch')
  }

  async function leaveRoom() {
    await perform('arena:room:leave')
    window.sessionStorage.removeItem(`arcade-online-${game}`)
    roomRef.current = null
    setRoom(null)
    setView('home')
    enabledRoundRef.current = ''
  }

  async function copyCode() {
    if (!room) return
    try {
      await navigator.clipboard.writeText(room.code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch (error) {
      console.error('Unable to copy the arcade room code:', error)
      setFeedback('Impossible de copier le code. Sélectionnez-le pour le copier manuellement.')
    }
  }

  const ownPlayer = room?.players.find((player) => player.you)
  const currentOpponent = room?.players.find((player) => !player.you)
  const finishedRoom = room?.phase === 'finished' ? room : null
  const opponentPlayer = finishedRoom?.players.find((player) => !player.you)
  const finalScores = finishedRoom ? getScores(finishedRoom.gameState, game) : null
  const gameStateWinner = finishedRoom?.gameState && typeof finishedRoom.gameState === 'object'
    ? (finishedRoom.gameState as { winner?: unknown }).winner
    : null
  const reportedWinnerSlot = finishedRoom?.winnerSlot === 0 || finishedRoom?.winnerSlot === 1
    ? finishedRoom.winnerSlot
    : gameStateWinner === 0 || gameStateWinner === 1 ? gameStateWinner : null
  const mazeState = finishedRoom && game === 'damned-maze'
    ? finishedRoom.gameState as { winner?: number | null; level?: number; result?: string }
    : null
  const mazeOutcome = mazeState
    ? mazeState.winner === null || mazeState.winner === undefined
      ? 'Égalité'
      : mazeState.winner === finishedRoom?.yourSlot ? 'Victoire' : 'Défaite'
    : null
  const resultTitle = finalScores && finishedRoom
    ? reportedWinnerSlot !== null
      ? reportedWinnerSlot === finishedRoom.yourSlot ? 'Victoire' : 'Défaite'
      : finalScores[finishedRoom.yourSlot] === finalScores[1 - finishedRoom.yourSlot]
        ? 'Égalité'
        : finalScores[finishedRoom.yourSlot] > finalScores[1 - finishedRoom.yourSlot] ? 'Victoire' : 'Défaite'
    : null
  const matchOutcome = finishedRoom && !(game === 'ghasaq' && room?.ghasaqMode !== 'duel')
    ? reportedWinnerSlot !== null
      ? reportedWinnerSlot === finishedRoom.yourSlot ? 'win' : 'loss'
      : finalScores
        ? finalScores[finishedRoom.yourSlot] === finalScores[1 - finishedRoom.yourSlot]
          ? null
          : finalScores[finishedRoom.yourSlot] > finalScores[1 - finishedRoom.yourSlot] ? 'win' : 'loss'
        : null
    : null
  const seconds = room?.countdownEndsAt
    ? clock ? Math.max(1, Math.ceil((room.countdownEndsAt - clock) / 1000)) : game === 'forest-bridge' ? 1 : 10
    : null
  useEffect(() => {
    if (room?.phase !== 'countdown' || seconds === null) {
      lastCountdownSoundRef.current = ''
      return
    }
    const soundKey = `${room.code}:${room.round}:${seconds}`
    if (seconds <= 3 && lastCountdownSoundRef.current !== soundKey) {
      lastCountdownSoundRef.current = soundKey
      playAudio('countdown')
    }
  }, [playAudio, room?.code, room?.phase, room?.round, seconds])

  useEffect(() => {
    if (!finishedRoom || !matchOutcome) {
      lastResultSoundRef.current = ''
      return
    }
    const soundKey = `${finishedRoom.code}:${finishedRoom.round}:${matchOutcome}`
    if (lastResultSoundRef.current === soundKey) return
    lastResultSoundRef.current = soundKey
    playAudio(matchOutcome)
  }, [finishedRoom, matchOutcome, playAudio])

  const details = gameDetails[game]
  const showGameHero = !room && (view === 'home' || view === 'join')
  const caveTouchKeys = view === 'local'
    ? [
        { label: 'J1 ↑', key: 'w', code: 'KeyW' },
        { label: 'J1 ↓', key: 's', code: 'KeyS' },
        { label: 'J2 ↑', key: 'i', code: 'KeyI' },
        { label: 'J2 ↓', key: 'k', code: 'KeyK' },
      ]
    : [
        {
          label: '↑',
          key: room?.yourSlot === 1 ? 'ArrowUp' : view === 'solo' ? 'ArrowUp' : 'w',
          code: room?.yourSlot === 1 || view === 'solo' ? 'ArrowUp' : 'KeyW',
        },
        {
          label: '↓',
          key: room?.yourSlot === 1 || view === 'solo' ? 'ArrowDown' : 's',
          code: room?.yourSlot === 1 || view === 'solo' ? 'ArrowDown' : 'KeyS',
        },
      ]
  return (
    <section className={`arcade-online-screen arcade-online-screen--pixel arcade-online-screen--casino arcade-online-screen--casino-shell${game === 'princess-race' ? ' arcade-online-screen--princess' : ''}${game === 'colonnes-du-canyon' ? ' arcade-online-screen--canyon' : ''}`} aria-label={`Salon ${details.title}`}>
      {view === 'solo' || view === 'local' || view === 'game' && (room?.phase === 'running' || room?.phase === 'paused' || room?.phase === 'finished' && (game === 'princess-race' || game === 'damned-maze' || game === 'grotte-aux-couteaux' || game === 'colonnes-du-canyon' || game === 'arena-helice' || game === 'duel-de-troncs' || game === 'moto-taxi-afrique' || game === 'chemin-de-couleurs' || game === 'duel-de-cartes' || game === 'ghasaq' || isMinimalRoomGame(game) || isSuppliedRunGame(game))) ? (
        <>
          <iframe
            ref={frameRef}
            className="arcade-game-frame"
            src={`/games/${getGameFile(game)}${game === 'ghasaq' || isMinimalRoomGame(game) ? '' : '.html'}${game === 'colonnes-du-canyon' ? '?v=canyon-fullscreen-20261111' : game === 'grotte-aux-couteaux' ? '?v=mobile-portrait-2' : game === 'snake-ia' ? '?v=snake-walls-fullscreen-1' : ''}`}
            title={details.title}
            allowFullScreen={game === 'snake-ia'}
            onLoad={(event) => {
              applyGameWallpaper(event.currentTarget)
              const frame = frameRef.current?.contentWindow
              if (usesInjectedBridge(game) && frame) {
                frameBridgeReadyRef.current = false
                const script = frame.document.createElement('script')
                script.src = getInjectedBridgeFile(game)
                script.onload = () => {
                  frameBridgeReadyRef.current = true
                  const current = roomRef.current
                  if (game === 'snake-ia' && view === 'local') {
                    frame.postMessage({ type: 'snake-ia:local' }, window.location.origin)
                    return
                  }
                  if (game === 'snake-ia' && view === 'solo') {
                    frame.postMessage({ type: 'snake-ia:solo' }, window.location.origin)
                    return
                  }
                  if (isMinimalRoomGame(game) && view === 'solo') {
                    frame.postMessage({ type: `${getBridgeName(game)}:solo` }, window.location.origin)
                    return
                  }
                  if (!current || !['running', 'paused', 'finished'].includes(current.phase)) return
                  enabledRoundRef.current = `${current.code}-${current.round}`
                  frame.postMessage({
                    type: `${getBridgeName(game)}:enable`,
                    slot: current.yourSlot,
                    round: current.round,
                    mode: current.ghasaqMode,
                    phase: current.phase,
                    seed: current.seed,
                    startConfig: getGhasaqStartConfig(current.gameState),
                    names: current.players.map((player) => player.name),
                  }, window.location.origin)
                  if (current.gameState) {
                    frame.postMessage({
                      type: `${getBridgeName(game)}:state`,
                      state: current.gameState,
                      slot: current.yourSlot,
                      phase: current.phase,
                      names: current.players.map((player) => player.name),
                    }, window.location.origin)
                  }
                  if (current.phase === 'paused') {
                    frame.postMessage({ type: `${getBridgeName(game)}:pause` }, window.location.origin)
                  }
                }
                script.onerror = () => setFeedback(`Le pont multijoueur de ${details.title} n’a pas pu être chargé.`)
                frame.document.head.append(script)
                return
              }
              frameBridgeReadyRef.current = true
              if (view === 'local' && game === 'damned-maze') {
                frameRef.current?.contentWindow?.postMessage({ type: 'damned-maze:local' }, window.location.origin)
                return
              }
              if (view === 'local' && (game === 'dino-duel' || game === 'kiko-quest')) {
                frameRef.current?.contentWindow?.postMessage({ type: `${game}:local` }, window.location.origin)
                return
              }
              if (view === 'local' && game === 'cube-2x2-chrono') {
                frameRef.current?.contentWindow?.postMessage({ type: 'cube-2x2-chrono:local' }, window.location.origin)
                return
              }
              if (view === 'solo' && game === 'cube-2x2-chrono') {
                frameRef.current?.contentWindow?.postMessage({ type: 'cube-2x2-chrono:solo' }, window.location.origin)
                return
              }
              if (game === 'princess-race' && view === 'local') {
                frameRef.current?.contentWindow?.postMessage({ type: 'princess-race:local' }, window.location.origin)
                return
              }
              if (view === 'local' && (game === 'grotte-aux-couteaux' || game === 'colonnes-du-canyon')) {
                frameRef.current?.contentWindow?.postMessage({ type: `${getBridgeName(game)}:local` }, window.location.origin)
                return
              }
              if (view === 'local' && (game === 'arena-helice' || game === 'duel-de-troncs')) {
                frameRef.current?.contentWindow?.postMessage({ type: `${getBridgeName(game)}:local` }, window.location.origin)
                return
              }
              const current = roomRef.current
              if (game === 'grotte-aux-couteaux' && view === 'solo') {
                frameRef.current?.contentWindow?.postMessage({ type: 'grotte-aux-couteaux:solo' }, window.location.origin)
                return
              }
              if (game === 'colonnes-du-canyon' && view === 'solo') {
                frameRef.current?.contentWindow?.postMessage({ type: 'colonnes-du-canyon:solo' }, window.location.origin)
                return
              }
              if ((game === 'arena-helice' || game === 'duel-de-troncs') && view === 'solo') {
                frameRef.current?.contentWindow?.postMessage({ type: `${getBridgeName(game)}:solo` }, window.location.origin)
                return
              }
              if (game === 'princess-race' && view === 'solo') {
                frameRef.current?.contentWindow?.postMessage({ type: 'princess-race:solo' }, window.location.origin)
                return
              }
              if ((game === 'dino-duel' || game === 'kiko-quest') && view === 'solo') {
                frameRef.current?.contentWindow?.postMessage({ type: `${game}:solo` }, window.location.origin)
                return
              }
              if (!current || !['running', 'paused', 'finished'].includes(current.phase)) return
              enabledRoundRef.current = ''
              frameRef.current?.contentWindow?.postMessage({
                type: `${getBridgeName(game)}:enable`,
                slot: current.yourSlot,
                round: current.round,
                phase: current.phase,
                seed: current.seed,
                names: current.players.map((player) => player.name),
              }, window.location.origin)
              enabledRoundRef.current = `${current.code}-${current.round}`
              if (current.gameState) {
                frameRef.current?.contentWindow?.postMessage({
                  type: `${getBridgeName(game)}:state`,
                  state: current.gameState,
                  slot: current.yourSlot,
                  phase: current.phase,
                  names: current.players.map((player) => player.name),
                  result: {
                    code: current.code,
                    round: current.round,
                    yourSlot: current.yourSlot,
                    winnerSlot: current.winnerSlot,
                    stake: current.stake,
                    payout: current.payout,
                    players: current.players,
                  },
                }, window.location.origin)
              }
              if (current.phase === 'paused') {
                frameRef.current?.contentWindow?.postMessage({ type: `${getBridgeName(game)}:pause` }, window.location.origin)
              }
            }}
          />
          <header className="arcade-game-topbar">
            <button type="button" className="arcade-back-button" aria-label={view === 'solo' || view === 'local' ? 'Retour' : 'Quitter'} onClick={view === 'solo' || view === 'local' ? () => setView('home') : leaveRoom}><ArrowLeft size={17} /><span>{view === 'solo' || view === 'local' ? 'Retour' : 'Quitter'}</span></button>
            <div className="arcade-match-label"><i /> {details.label}{room && view !== 'solo' && view !== 'local' ? ` · ${room.ghasaqMode === 'duel' && game === 'ghasaq' ? 'DUEL' : game === 'ghasaq' ? 'COOP' : `SALLE ${room.code}`}` : view === 'local' ? ' · LOCAL' : ' · SOLO'}</div>
            <span className="arcade-connection" title={connected ? 'Connecté' : 'Hors ligne'}>
              {connected ? <Wifi size={16} /> : <WifiOff size={16} />}
            </span>
          </header>
          <p className="game-safety-note">Pièces virtuelles, sans argent réel · 18+</p>
          {game === 'ghasaq' && room?.phase === 'finished' && (
            <div className="arcade-princess-result" role="status">
              <strong>{room.ghasaqMode === 'duel'
                ? room.winnerSlot === room.yourSlot ? 'Victoire — vous avez éliminé votre adversaire !' : 'Défaite — votre adversaire a gagné le duel.'
                : 'Mission coopérative terminée'}</strong>
              <span>{room.ghasaqMode === 'duel' ? 'Le duel est terminé.' : 'La partie partagée est terminée.'}</span>
              <button type="button" className="arcade-primary-button" disabled={!connected || ownPlayer?.ready} onClick={requestRematch}>
                {ownPlayer?.ready ? 'Revanche demandée' : 'Rejouer'}
              </button>
            </div>
          )}
          {isSuppliedRunGame(game) && room?.phase === 'finished' && (
            <div className="arcade-princess-result" role="status">
              <strong>{room.winnerSlot === null
                ? game === 'cube-2x2-chrono' ? 'Égalité — aucun joueur n’a terminé avant l’autre.'
                  : 'Égalité — les deux parcours ont le même score.'
                : game === 'cube-2x2-chrono'
                  ? room.winnerSlot === room.yourSlot ? 'Victoire — vous avez résolu le cube en premier !' : 'Défaite — votre adversaire a résolu le cube en premier.'
                  : room.winnerSlot === room.yourSlot ? 'Victoire — votre parcours est le meilleur !' : 'Défaite — votre adversaire a fait le meilleur parcours.'}</strong>
              <span>{getScores(room.gameState, game)?.join(' : ') ?? '0 : 0'} {game === 'cube-2x2-chrono' ? 'coups · partie terminée' : 'points · parcours terminé'}</span>
              {game === 'kiko-quest' && <span>Le premier joueur à atteindre le drapeau gagne.</span>}
              <button type="button" className="arcade-primary-button" disabled={!connected || ownPlayer?.ready} onClick={requestRematch}>
                {ownPlayer?.ready ? 'Revanche demandée' : 'Rejouer'}
              </button>
            </div>
          )}
          {room && view !== 'solo' && <div className="arcade-score-strip">
            {room.players.map((player) => (
              <span key={player.slot} className={player.you ? 'is-you' : ''}>
                <i className={player.connected ? 'is-connected' : ''} />{player.you ? 'Vous' : player.name}
                {(game === 'chess-3d' || game === 'embuscade' || isSuppliedRunGame(game)) && (() => {
                  const scores = getScores(room.gameState, game)
                  return scores ? ` · ${scores[player.slot]}${game === 'chess-3d' ? ' prises' : game === 'cube-2x2-chrono' ? ' coups' : ' pts'}` : ''
                })()}
              </span>
            ))}
          </div>}
          {game === 'grotte-aux-couteaux' && (view === 'solo' || view === 'local' || room?.phase === 'running') && (
            <div className="arcade-action-pad arcade-arena-controls" aria-label="Commandes tactiles Grotte aux Couteaux">
              {caveTouchKeys.map(({ label, key, code }) => (
                <button
                  type="button"
                  key={label}
                  aria-label={view === 'local' ? `${label.includes('J1') ? 'Joueur 1' : 'Joueur 2'}, ${label.endsWith('↑') ? 'monter' : 'descendre'}` : label === '↑' ? 'Monter' : 'Descendre'}
                  onPointerDown={(event) => holdFrameKey(key, code, event)}
                  onPointerUp={() => releaseFrameKey(key, code)}
                  onPointerCancel={() => releaseFrameKey(key, code)}
                  onLostPointerCapture={() => releaseFrameKey(key, code)}
                >{label}</button>
              ))}
            </div>
          )}
          {game === 'ball-rush' && (view === 'solo' || view === 'local' || room?.phase === 'running') && (
            <div className="arcade-action-pad" aria-label="Commandes tactiles Ball Rush">
              {[
                { label: 'Gauche', key: 'ArrowLeft', code: 'ArrowLeft' },
                { label: 'Droite', key: 'ArrowRight', code: 'ArrowRight' },
                { label: 'Sauter', key: 'ArrowUp', code: 'ArrowUp' },
                { label: 'Glisser', key: 'ArrowDown', code: 'ArrowDown' },
                { label: 'Hoverboard', key: ' ', code: 'Space' },
              ].map(({ label, key, code }) => (
                <button
                  type="button"
                  key={label}
                  onPointerDown={(event) => {
                    event.preventDefault()
                    event.currentTarget.setPointerCapture(event.pointerId)
                    sendFrameKey(key, code, true)
                  }}
                  onPointerUp={() => sendFrameKey(key, code, false)}
                  onPointerCancel={() => sendFrameKey(key, code, false)}
                  onLostPointerCapture={() => sendFrameKey(key, code, false)}
                >{label}</button>
              ))}
            </div>
          )}
          {game === 'arena-helice' && room?.phase === 'running' && (
            <div className="arcade-action-pad arcade-arena-controls" aria-label={`Commandes tactiles du joueur ${room.yourSlot + 1}`}>
              <span>J{room.yourSlot + 1}</span>
              {([
                ['left', '←', 'Gauche'],
                ['down', '↓', 'Bas'],
                ['up', '↑', 'Haut'],
                ['right', '→', 'Droite'],
                ['jump', 'SAUT', 'Sauter'],
              ] as const).map(([action, label, description]) => (
                <button
                  type="button"
                  key={action}
                  aria-label={description}
                  onPointerDown={(event) => startHelixTouch(action, event)}
                  onPointerUp={stopHelixTouch}
                  onPointerCancel={stopHelixTouch}
                  onLostPointerCapture={stopHelixTouch}
                >{label}</button>
              ))}
            </div>
          )}
          {game === 'duel-de-troncs' && room?.phase === 'running' && (
            <div className="arcade-action-pad arcade-arena-controls" aria-label={`Commandes tactiles du joueur ${room.yourSlot + 1}`}>
              <span>J{room.yourSlot + 1}</span>
              {([
                ['left', '←', 'Aller à gauche'],
                ['jump', 'SAUT', 'Sauter'],
                ['right', '→', 'Aller à droite'],
              ] as const).map(([action, label, description]) => (
                <button
                  type="button"
                  key={action}
                  aria-label={description}
                  onPointerDown={(event) => {
                    event.preventDefault()
                    void perform('arena:input', { input: { action } })
                  }}
                >{label}</button>
              ))}
            </div>
          )}
              {(game === 'princess-race' || game === 'grotte-aux-couteaux' || game === 'colonnes-du-canyon' || game === 'arena-helice' || game === 'duel-de-troncs' || game === 'moto-taxi-afrique' || game === 'chemin-de-couleurs' || game === 'duel-de-cartes')
                && room?.phase === 'finished' && (
                <div className="arcade-princess-result" role="status">
                  <strong>{game === 'moto-taxi-afrique'
                    ? room.winnerSlot === room.yourSlot ? 'Victoire — vous avez livré le premier !' : 'Défaite — votre adversaire a terminé la course en premier.'
                    : game === 'chemin-de-couleurs'
                      ? room.winnerSlot === null ? 'Égalité — vous avez atteint le même niveau.' : room.winnerSlot === room.yourSlot ? 'Victoire — vous avez mémorisé le plus long chemin !' : 'Défaite — votre adversaire a mémorisé le plus long chemin.'
                      : game === 'duel-de-cartes'
                        ? room.winnerSlot === null ? 'Égalité parfaite !' : room.winnerSlot === room.yourSlot ? 'Victoire — votre main était la plus forte !' : 'Défaite — votre adversaire remporte le duel.'
                    : game === 'princess-race'
                    ? room.winnerSlot === room.yourSlot ? 'Victoire — la princesse est sauvée !' : 'Défaite — votre adversaire a gagné.'
                    : game === 'colonnes-du-canyon'
                      ? room.winnerSlot === room.yourSlot ? 'Victoire — vous avez atteint le gâteau en premier !' : 'Défaite — votre adversaire a atteint le gâteau.'
                      : game === 'arena-helice'
                        ? room.winnerSlot === room.yourSlot ? 'Victoire — vous avez dominé l’Arène Hélice !' : 'Défaite — l’adversaire a survécu à l’hélice.'
                        : game === 'duel-de-troncs'
                          ? room.winnerSlot === room.yourSlot ? 'Victoire — vous avez grimpé plus haut !' : 'Défaite — l’adversaire a gagné le duel.'
                      : room.winnerSlot === room.yourSlot ? 'Victoire — vous avez survécu à la grotte !' : 'Défaite — votre adversaire a survécu.'}</strong>
                  <span>{room.stake ? `Pot de ${room.payout?.toLocaleString('fr-FR') ?? 0} crédits démo` : 'Partie terminée'}</span>
                  {room.payout && room.winnerSlot === room.yourSlot && <b>+{room.payout.toLocaleString('fr-FR')} crédits démo versés</b>}
                  <button type="button" className="arcade-primary-button" disabled={!connected || ownPlayer?.ready} onClick={requestRematch}>
                    {ownPlayer?.ready ? 'Revanche demandée' : 'Rejouer'}
                  </button>
                </div>
              )}
          {room?.phase === 'paused' && (
            <div className="arcade-disconnect-notice" role="status">
              <WifiOff size={17} /> Connexion interrompue — la manche reprendra après reconnexion.
            </div>
          )}
        </>
      ) : (
        <div className={`arcade-lobby${view === 'matchmaking' ? ' arcade-lobby--matchmaking' : ''}${showGameHero ? ' arcade-lobby--game-home' : ''}`}>
          <header className={`arcade-lobby-header${view === 'matchmaking' ? ' arcade-matchmaking-topbar' : ''}`}>
            <button
              type="button"
              className="arcade-back-button"
              onClick={room ? leaveRoom : view === 'matchmaking' ? cancelRoomSearch : onClose}
            ><ArrowLeft size={17} /> Retour</button>
            <span>{view === 'matchmaking' ? 'CHICAGO ARCADE' : `${details.label} · ${game === 'ghasaq' ? 'COOPÉRATION / DUEL' : 'DUEL EN LIGNE'}`}</span>
            <span className={`arcade-connection ${connected ? 'is-connected' : ''}`}>
              {connected ? <Wifi size={16} /> : <WifiOff size={16} />} {connected ? 'Connecté' : 'Hors ligne'}
            </span>
          </header>
          {showGameHero && (
            <section
              className="arcade-game-hero"
              aria-labelledby="arcade-game-hero-title"
              style={{ '--arcade-hero-image': `url("${gameHeroImages[game]}")` } as CSSProperties}
            >
              <div className="arcade-game-hero__backdrop" aria-hidden="true" />
              <div className="arcade-game-hero__content">
                <span className="arcade-game-hero__eyebrow">
                  {game === 'ghasaq' ? '2 JOUEURS · COOPÉRATION / DUEL' : '1 CONTRE 1 · EN LIGNE'}
                </span>
                <h1 id="arcade-game-hero-title">{details.title}</h1>
                <span className={`arcade-game-hero__connection${connected ? ' is-connected' : ''}`} role="status" aria-live="polite">
                  {connected ? <Wifi size={15} aria-hidden="true" /> : <WifiOff size={15} aria-hidden="true" />}
                  {connected ? 'Connecté' : 'Connexion au serveur…'}
                </span>
              </div>
              <div className="arcade-game-hero__artwork" aria-hidden="true">
                <img src={gameHeroImages[game]} alt="" loading="eager" fetchPriority="high" />
              </div>
            </section>
          )}
          <main
            className={view === 'matchmaking' ? 'arcade-matchmaking-page' : 'arcade-lobby-card'}
            style={{
              '--lobby-bg': '#07080d',
              '--lobby-primary': '#9564cb',
              '--lobby-secondary': '#d6b8ff',
              '--lobby-panel': '#111018',
            } as CSSProperties}
          >
            {view === 'matchmaking' ? (
              <>
                <div className="arcade-matchmaking-ticker">
                  <span aria-hidden="true">●</span>
                  {t('lobby.matchmakingTicker')} · {details.title}
                </div>
                <section className="arcade-matchmaking-masthead" aria-labelledby="arcade-matchmaking-title">
                  <span>{t('lobby.matchmakingEyebrow')}</span>
                  <h1 id="arcade-matchmaking-title">{details.label}</h1>
                  <p>{t('lobby.matchmakingStage')}</p>
                </section>
                <section className="arcade-matchmaking-profile" aria-label={t('lobby.matchmakingProfiles')}>
                  <div className="arcade-matchmaking-profile-main">
                    <div className="arcade-matchmaking-avatar-frame">
                      <img src={profileImage || '/images/extracted/avatar-light.png'} alt="" />
                    </div>
                    <div className="arcade-matchmaking-profile-copy">
                      <span>{t('lobby.matchmakingYourProfile')}</span>
                      <strong title={nickname}>{nickname}</strong>
                      <small>{details.label} · 1V1</small>
                    </div>
                  </div>
                  <div
                    className={`arcade-matchmaking-opponent${matchmakingStatus !== 'idle' && !matchmakingOpponent ? ' is-searching' : ''}${matchmakingOpponent ? ' is-found' : ''}`}
                    role="group"
                    aria-label={t('lobby.matchmakingOpponent')}
                  >
                    <strong>{t('lobby.matchmakingOpponent')}</strong>
                    <div className="arcade-matchmaking-reel-window" aria-live="off">
                      <div className={`arcade-matchmaking-reel-card${matchmakingOpponent ? ' is-found' : ''}`}>
                        <span className="arcade-matchmaking-opponent-avatar" aria-hidden="true">
                          {matchmakingOpponent
                            ? matchmakingOpponent.avatar
                              ? <img src={matchmakingOpponent.avatar} alt="" />
                              : matchmakingOpponent.name.slice(0, 1).toUpperCase()
                            : <Hourglass className="arcade-matchmaking-hourglass" />}
                        </span>
                        <span className="arcade-matchmaking-opponent-copy">
                          <strong className="arcade-matchmaking-opponent-name">
                            {matchmakingOpponent?.name ?? t('lobby.matchmakingScanning')}
                          </strong>
                          <small>{details.label} · 1V1</small>
                        </span>
                      </div>
                    </div>
                    <small>
                      {matchmakingOpponent
                        ? t('lobby.matchmakingPlayerFound')
                        : matchmakingProfiles.length > 0
                          ? t('lobby.matchmakingCandidates')
                          : t('lobby.matchmakingWaiting')}
                    </small>
                  </div>
                </section>
                <div className="arcade-matchmaking-status-line" role="status" aria-live="polite" aria-atomic="true">
                  <span className={`arcade-matchmaking-status-dot${matchmakingStatus === 'idle' ? '' : ' is-active'}`} aria-hidden="true" />
                  <span>
                    <strong>{t(matchmakingStatus === 'joining'
                      ? 'lobby.matchmakingJoining'
                      : matchmakingStatus === 'searching'
                        ? 'lobby.matchmakingWaiting'
                        : 'lobby.matchmakingStopped')}</strong>
                  </span>
                </div>
                {matchmakingOpponent && matchmakingStatus === 'joining' && (
                  <p className="arcade-matchmaking-found">{t('lobby.matchmakingPlayerFound')}: {matchmakingOpponent.name}</p>
                )}
                {feedback && <p className="arcade-feedback" role="alert">{feedback}</p>}
                <div className="arcade-matchmaking-actions">
                  {matchmakingStatus === 'idle' ? (
                    <button type="button" className="arcade-primary-button" onClick={startRoomSearch}>
                      {t('lobby.matchmakingRetry')}
                    </button>
                  ) : matchmakingStatus === 'searching' ? (
                    <button type="button" className="arcade-secondary-button" onClick={cancelRoomSearch}>
                    {t('lobby.matchmakingCancelShort')}
                    </button>
                  ) : null}
                </div>
              </>
            ) : <>
            <span className="arcade-lobby-eyebrow"><Users size={15} /> {game === 'ghasaq' ? '2 JOUEURS · EN LIGNE' : '1 CONTRE 1 · EN LIGNE'}</span>
            {!room && (
              <div className="arcade-lobby-game-art" aria-hidden="true">
                <span>{game === 'snake-ia' ? '🐍' : game === 'dino-duel' ? '🦖' : game === 'ping-pong' ? '🏓' : game === 'kiko-quest' ? '🗝️' : game === 'lave-montante' ? '🌋' : game === 'cube-2x2-chrono' ? '🧊' : '🎮'}</span>
                <span>{game === 'snake-ia' ? '🍎' : game === 'dino-duel' ? '🌵' : game === 'ping-pong' ? '🏆' : game === 'kiko-quest' ? '🏁' : game === 'lave-montante' ? '🏃' : game === 'cube-2x2-chrono' ? '⏱️' : '⭐'}</span>
                <span>⚔</span>
              </div>
            )}
            {room && (
              <h1>{game === 'ghasaq'
                ? room.ghasaqMode === 'duel' ? 'Salon de duel' : 'Salon coopératif'
                : 'Salon de duel'}</h1>
            )}
            {!room ? (
              <>
                {game !== 'duel-de-cartes' && (
                  <button type="button" className="arcade-mode-card arcade-mode-card--solo" onClick={() => setView('solo')}>
                    <span className="arcade-mode-icon" aria-hidden="true">▶</span>
                    <span><strong>Jouer en solo</strong><small>Affrontez le jeu</small></span>
                  </button>
                )}
                {matchmakingStatus === 'idle' ? (
                  <div className="arcade-lobby-actions">
                    <button type="button" className="arcade-secondary-button" onClick={startRoomSearch}>
                      {t('lobby.searchRooms')}
                    </button>
                    <button
                      type="button"
                      className="arcade-code-entry-button"
                      aria-expanded={view === 'join'}
                      onClick={() => {
                        setView((current) => current === 'join' ? 'home' : 'join')
                        setFeedback('')
                      }}
                    >
                      {t('lobby.joinWithCode')}
                    </button>
                  </div>
                ) : (
                  <div className="arcade-matchmaking-status" role="status" aria-live="polite">
                    <LoaderCircle size={23} className="arcade-matchmaking-spinner" aria-hidden="true" />
                    <span>
                      <strong>{t(matchmakingStatus === 'joining' ? 'lobby.matchmakingJoining' : 'lobby.matchmakingSearching')}</strong>
                      <small>{t('lobby.matchmakingDescription')}</small>
                    </span>
                    {matchmakingStatus === 'searching' && (
                      <button type="button" className="arcade-search-cancel" onClick={cancelRoomSearch}>
                        {t('lobby.matchmakingCancel')}
                      </button>
                    )}
                  </div>
                )}
                {view === 'join' && (
                  <form className="arcade-join-form" onSubmit={joinRoom}>
                    <label className="arcade-field">Code de la salle
                      <input value={codeInput} maxLength={6} onChange={(event) => setCodeInput(event.target.value.toUpperCase())} placeholder="ABC123" />
                    </label>
                    <button type="submit" className="arcade-primary-button" disabled={!connected || codeInput.length !== 6}>Rejoindre</button>
                  </form>
                )}
              </>
            ) : (
              <>
                <div className="arcade-room-code"><strong>{room.code}</strong><button type="button" onClick={copyCode}>{copied ? <Check size={17} /> : <Clipboard size={17} />}{copied ? 'Copié' : 'Copier'}</button></div>
                <p className="arcade-lobby-hint">
                  {game === 'ghasaq'
                    ? room.ghasaqMode === 'duel' ? 'Duel en ligne · premier joueur éliminé perd' : 'Coopération · vagues partagées contre les ennemis'
                    : isSuppliedRunGame(game)
                      ? game === 'cube-2x2-chrono'
                        ? `${room.isPublic ? 'Salon gratuit visible sur l’accueil' : 'Salon gratuit privé'} · résolvez le même mélange et suivez le cube adverse en direct.`
                        : `${room.isPublic ? 'Salon gratuit visible sur l’accueil' : 'Salon gratuit privé'} · jouez dans la même course et voyez votre adversaire.`
                    : isMinimalRoomGame(game)
                      ? 'Salon privé · partagez le code pour inviter un adversaire.'
                      : `${room.isPublic ? 'Salon public · visible sur l’accueil' : 'Salon privé'} · Mise démo ${(room.stake ?? 0).toLocaleString('fr-FR')} crédits · Pot démo ${((room.stake ?? 0) * 2).toLocaleString('fr-FR')} crédits`}
                </p>
                {room.phase === 'finished' && finalScores && resultTitle && (
                  <div className={`arcade-result-score ${resultTitle === 'Victoire' ? 'is-win' : resultTitle === 'Défaite' ? 'is-loss' : 'is-draw'}`}>
                    <strong>{resultTitle}</strong>
                    <span>{finalScores[room.yourSlot]} <i>:</i> {finalScores[1 - room.yourSlot]}</span>
                    {room.payout && room.winnerSlot === room.yourSlot
                      ? <b>🪙 +{room.payout.toLocaleString('fr-FR')} crédits démo</b>
                      : room.stake ? <b>{room.payout ? 'Gain attribué à l’adversaire' : 'Mise remboursée en crédits démo'}</b> : null}
                  </div>
                )}
                {room.phase === 'finished' && mazeOutcome && (
                  <div className={`arcade-result-score ${mazeOutcome === 'Victoire' ? 'is-win' : mazeOutcome === 'Défaite' ? 'is-loss' : 'is-draw'}`}>
                    <strong>{mazeOutcome}</strong>
                    <span>Niveau atteint : {mazeState?.level ?? 1}</span>
                    <b>{mazeState?.result === 'opponent-disconnected' ? 'Le joueur adverse ne s’est pas reconnecté à temps.' : 'La partie est terminée.'}</b>
                  </div>
                )}
                <div className="arcade-player-list">
                  {[0, 1].map((slot) => {
                    const player = room.players.find((entry) => entry.slot === slot)
                    return <div key={slot}><i className={player?.connected ? 'is-connected' : ''} /><span><b>{player?.you ? 'Vous' : player?.name ?? `Joueur ${slot + 1}`}</b><small>{player ? (player.connected ? (player.ready ? 'Prêt' : 'Connecté') : 'Reconnexion…') : 'En attente…'}</small></span></div>
                  })}
                </div>
                {seconds ? null : room.phase === 'finished' ? (
                  <button type="button" className={`arcade-primary-button ${ownPlayer?.ready ? 'is-ready' : ''}`} disabled={!room.players[1] || !connected || ownPlayer?.ready} onClick={requestRematch}>
                    {ownPlayer?.ready ? 'Revanche demandée' : 'Demander la revanche'}
                  </button>
                ) : (
                  <button type="button" className={`arcade-primary-button ${ownPlayer?.ready ? 'is-ready' : ''}`} disabled={!room.players[1] || !connected} onClick={toggleReady}>
                    {ownPlayer?.ready ? 'Annuler prêt' : 'Je suis prêt'}
                  </button>
                )}
                <p className="arcade-lobby-hint">{room.phase === 'finished' ? 'La manche est terminée. Les deux joueurs peuvent demander une revanche.' : room.players[1] ? 'Les deux joueurs doivent être prêts.' : 'Partagez le code pour inviter un adversaire.'}</p>
              </>
            )}
            {feedback && <p className="arcade-feedback" role="status">{feedback}</p>}
            {!connected && !feedback && <p className="arcade-feedback"><LoaderCircle size={15} /> Connexion au serveur…</p>}
            </>}
          </main>
        </div>
      )}
      {room?.phase === 'countdown' && seconds !== null && (
        <ArcadeCountdownOverlay
          seconds={seconds}
          label={t('lobby.startIn')}
          gameTitle={details.title}
          selfProfile={{
            label: t('lobby.matchmakingYourProfile'),
            name: ownPlayer?.name ?? nickname,
            avatar: getSafeMatchmakingAvatar(ownPlayer?.avatar ?? profileImage),
            status: t(ownPlayer?.connected ? 'lobby.online' : 'lobby.offline'),
          }}
          opponentProfile={{
            label: t('lobby.matchmakingOpponent'),
            name: currentOpponent?.name ?? t('lobby.player'),
            avatar: getSafeMatchmakingAvatar(currentOpponent?.avatar),
            status: t(currentOpponent?.connected ? 'lobby.online' : 'lobby.offline'),
          }}
        />
      )}
      {matchOutcome && finishedRoom && (
        <ArcadeMatchResult
          outcome={matchOutcome}
          gameTitle={details.title}
          selfProfile={{
            name: ownPlayer?.name ?? nickname,
            avatar: getSafeMatchmakingAvatar(ownPlayer?.avatar ?? profileImage),
            score: finalScores?.[finishedRoom.yourSlot]?.toLocaleString('fr-FR') ?? '—',
          }}
          opponentProfile={{
            name: opponentPlayer?.name ?? 'Adversaire',
            avatar: getSafeMatchmakingAvatar(opponentPlayer?.avatar),
            score: finalScores?.[1 - finishedRoom.yourSlot]?.toLocaleString('fr-FR') ?? '—',
          }}
          score={finalScores
            ? `${finalScores[finishedRoom.yourSlot]} : ${finalScores[1 - finishedRoom.yourSlot]}`
            : game === 'damned-maze' ? `Niveau ${mazeState?.level ?? 1}` : null}
          reward={finishedRoom.payout && matchOutcome === 'win'
            ? `${finishedRoom.payout.toLocaleString('fr-FR')} crédits démo`
            : null}
          rematchDisabled={!connected || Boolean(ownPlayer?.ready)}
          onRematch={() => { void requestRematch() }}
          onReturn={() => { void leaveRoom() }}
        />
      )}
    </section>
  )
}
