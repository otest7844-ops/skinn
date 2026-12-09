import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Bell, Plus } from 'lucide-react'
import ChicagoWordmark from './ChicagoWordmark'
import { hideBrokenImage } from './responsive-image'
import { getAuthApiBaseUrl } from './multiplayer-url'

export type HomeGame = { id: string; title: string; image: string; type: string }
export type HomePage = 'popular' | 'games' | 'performance' | 'invite' | 'bonus' | 'account'

type Props<G extends HomeGame> = {
  games: G[]
  onLaunch: (game: G) => void
  onNavigate: (page: HomePage) => void
  onTopUp: () => void
  onNotifications: () => void
  notificationsCount: number
  balance: string
  avatar: string
  gameTitle: (id: string, fallback: string) => string
}

type DragState = {
  pointerId: number
  startX: number
  startPosition: number
  lastX: number
  lastTime: number
  velocity: number
  moved: boolean
}

type PublicPlayer = { name: string }

const PLAYER_AVATAR_COLORS = ['#a65bff', '#36c9d0', '#f8d33f', '#e94c78', '#6384b8'] as const

function isPublicPlayer(value: unknown): value is PublicPlayer {
  return typeof value === 'object' && value !== null
    && 'name' in value && typeof value.name === 'string'
}

function isPublicPlayersResponse(value: unknown): value is { players: PublicPlayer[] } {
  return typeof value === 'object' && value !== null
    && 'players' in value && Array.isArray(value.players)
    && value.players.every(isPublicPlayer)
}

function getPlayerAvatarSeed(value: string) {
  let seed = 2166136261
  for (const character of value) {
    seed = Math.imul(seed ^ character.charCodeAt(0), 16777619) >>> 0
  }
  return seed
}

function PixelPlayerAvatar({ seed }: { seed: string }) {
  const colors = [
    PLAYER_AVATAR_COLORS[getPlayerAvatarSeed(`${seed}:primary`) % PLAYER_AVATAR_COLORS.length],
    PLAYER_AVATAR_COLORS[getPlayerAvatarSeed(`${seed}:secondary`) % PLAYER_AVATAR_COLORS.length],
  ]
  const pixels: Array<{ x: number; y: number; fill: string }> = []

  for (let y = 0; y < 5; y += 1) {
    for (let x = 0; x < 3; x += 1) {
      const cellSeed = getPlayerAvatarSeed(`${seed}:${x}:${y}`)
      if (cellSeed % 4 === 0 && y !== 2) continue
      const fill = colors[Math.floor(cellSeed / 4) % colors.length]
      pixels.push({ x, y, fill })
      if (x !== 2) pixels.push({ x: 4 - x, y, fill })
    }
  }

  return (
    <svg viewBox="0 0 40 40" shapeRendering="crispEdges" aria-hidden="true">
      <rect width="40" height="40" fill="#12101a" />
      {pixels.map(({ x, y, fill }) => (
        <rect key={`${x}-${y}`} x={x * 8} y={y * 8} width="8" height="8" fill={fill} />
      ))}
    </svg>
  )
}

const HOME_GAME_ORDER = ['dino-duel', 'snake-ia', 'ping-pong', 'quantum-duel', 'tap-tape-arena', 'chess-3d', 'word-search', 'quiz-arena']
const CARD_POSITIONS = [
  [-3, -88, 78, -1050, 0.16, 0, 0, 0.4],
  [-2, -68, 70, -720, 0.3, 0.75, 0, 0.55],
  [-1, -48, 58, -380, 0.58, 1, 0, 0.7],
  [0, 0, 0, 0, 1, 1, 0, 1.1],
  [1, 48, -58, -380, 0.58, 1, 0, 0.7],
  [2, 68, -70, -720, 0.3, 0.75, 0, 0.55],
  [3, 88, -78, -1050, 0.16, 0, 0, 0.4],
]

function modulo(value: number, length: number) {
  return length > 0 ? ((value % length) + length) % length : 0
}

function relativePosition(position: number, index: number, length: number) {
  let distance = modulo(position - index, length)
  if (distance > length / 2) distance -= length
  return distance
}

function interpolate(start: number, end: number, amount: number) {
  return start + (end - start) * amount
}

function getSimulatedOnlineCount(gameId: string, index: number) {
  let seed = 0
  for (const character of gameId) {
    seed = (seed * 31 + character.charCodeAt(0)) >>> 0
  }
  return 18 + (seed + index * 29) % 183
}

function getCarouselCardStyle(position: number, index: number, length: number, pixelArcade: boolean) {
  const distance = relativePosition(index, position, length)
  if (distance < -3 || distance > 3) {
    const direction = distance < 0 ? -1 : 1
    return {
      transform: `translate3d(${direction * 100}cqw, 0, -1200px) rotateY(${direction * -82}deg) scale(0.35)`,
      opacity: 0,
      filter: pixelArcade ? 'brightness(0.25)' : 'brightness(0.25) blur(2px)',
      zIndex: 0,
    }
  }

  let keyframeIndex = 0
  while (keyframeIndex < CARD_POSITIONS.length - 2 && distance > CARD_POSITIONS[keyframeIndex + 1][0]) {
    keyframeIndex += 1
  }

  const first = CARD_POSITIONS[keyframeIndex]
  const second = CARD_POSITIONS[keyframeIndex + 1]
  const amount = (distance - first[0]) / (second[0] - first[0])
  const value = (column: number) => interpolate(first[column], second[column], amount)

  return {
    transform: `translate3d(${value(1)}cqw, 0, ${value(3)}px) rotateY(${value(2)}deg) scale(${value(7)})`,
    opacity: value(5),
    filter: pixelArcade ? `brightness(${value(4)})` : `brightness(${value(4)}) blur(${value(6)}px)`,
    zIndex: 100 - Math.round(Math.abs(distance) * 10),
  }
}

export default function CloudbetHome<G extends HomeGame>({
  games,
  onLaunch,
  onNavigate,
  onTopUp,
  onNotifications,
  notificationsCount,
  balance,
  avatar,
  gameTitle,
}: Props<G>) {
  const homeGames = useMemo(() => {
    const preferred = HOME_GAME_ORDER
      .map((id) => games.find((game) => game.id === id))
      .filter((game): game is G => game !== undefined)
    const preferredIds = new Set(preferred.map((game) => game.id))
    return [...preferred, ...games.filter((game) => !preferredIds.has(game.id))]
  }, [games])
  const [activeIndex, setActiveIndex] = useState(0)
  const [players, setPlayers] = useState<PublicPlayer[]>([])
  const [playersStatus, setPlayersStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [playersRetry, setPlayersRetry] = useState(0)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [isAutoPlaying, setIsAutoPlaying] = useState(
    () => typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const isAutoPlayingRef = useRef(isAutoPlaying)
  const stageRef = useRef<HTMLDivElement>(null)
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([])
  const positionRef = useRef(0)
  const targetPositionRef = useRef(0)
  const dragRef = useRef<DragState | null>(null)
  const inertiaVelocityRef = useRef(0)
  const suppressClickRef = useRef(false)
  const scrollAudioContextRef = useRef<AudioContext | null>(null)
  const lastScrollSoundIndexRef = useRef(0)
  const gameCount = homeGames.length
  const selectedIndex = modulo(activeIndex, gameCount)
  const selectedGame = homeGames[selectedIndex]

  useEffect(() => {
    const controller = new AbortController()

    async function loadPlayers() {
      setPlayersStatus('loading')
      try {
        const response = await fetch(`${getAuthApiBaseUrl()}/api/auth/public-players`, {
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
        })
        if (!response.ok) throw new Error(`Player list request failed with status ${response.status}.`)
        const data: unknown = await response.json()
        if (!isPublicPlayersResponse(data)) throw new Error('Player list response has an invalid shape.')
        setPlayers(data.players)
        setPlayersStatus('ready')
      } catch (error) {
        if (controller.signal.aborted) return
        console.error('Unable to load public player profiles.', error)
        setPlayersStatus('error')
      }
    }

    void loadPlayers()
    return () => controller.abort()
  }, [playersRetry])

  function setAutoPlaying(next: boolean) {
    isAutoPlayingRef.current = next
    setIsAutoPlaying(next)
  }

  function prepareScrollAudio() {
    const AudioContextConstructor = window.AudioContext
    if (!AudioContextConstructor) return

    try {
      const context = scrollAudioContextRef.current ?? new AudioContextConstructor()
      scrollAudioContextRef.current = context
      if (context.state === 'suspended') {
        void context.resume().catch((error: unknown) => {
          console.warn('Unable to start carousel scroll audio.', error)
        })
      }
    } catch (error) {
      console.warn('Unable to initialize carousel scroll audio.', error)
    }
  }

  function playScrollSound() {
    const context = scrollAudioContextRef.current
    if (!context || context.state === 'closed') return

    const now = context.currentTime
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(760, now)
    oscillator.frequency.exponentialRampToValueAtTime(460, now + 0.045)
    gain.gain.setValueAtTime(0.028, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055)
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start(now)
    oscillator.stop(now + 0.06)
  }

  useEffect(() => () => {
    const context = scrollAudioContextRef.current
    if (context && context.state !== 'closed') {
      void context.close().catch((error: unknown) => {
        console.warn('Unable to close carousel scroll audio.', error)
      })
    }
  }, [])

  useEffect(() => {
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updateMotionPreference = () => {
      setPrefersReducedMotion(motionPreference.matches)
      if (motionPreference.matches) setAutoPlaying(false)
    }

    motionPreference.addEventListener('change', updateMotionPreference)
    return () => motionPreference.removeEventListener('change', updateMotionPreference)
  }, [])

  useEffect(() => {
    if (gameCount === 0) return

    let frameId = 0
    let lastFrameTime = performance.now()
    let autoAdvanceTime = 0

    const draw = (time: number) => {
      const deltaTime = Math.min((time - lastFrameTime) / 1000, 0.05)
      lastFrameTime = time
      let position = positionRef.current

      if (!dragRef.current) {
        if (prefersReducedMotion) {
          inertiaVelocityRef.current = 0
          position = targetPositionRef.current
        } else if (Math.abs(inertiaVelocityRef.current) > 0.025) {
          position += inertiaVelocityRef.current * deltaTime
          inertiaVelocityRef.current *= Math.exp(-5.5 * deltaTime)
          targetPositionRef.current = position
          if (Math.abs(inertiaVelocityRef.current) < 0.18) {
            inertiaVelocityRef.current = 0
            targetPositionRef.current = Math.round(position)
          }
        }

        if (isAutoPlayingRef.current && !prefersReducedMotion) {
          autoAdvanceTime += deltaTime
          if (autoAdvanceTime >= 0.9) {
            targetPositionRef.current = Math.round(targetPositionRef.current) + 1
            autoAdvanceTime = 0
          }
        }

        if (!prefersReducedMotion) {
          position += (targetPositionRef.current - position) * (1 - Math.exp(-7 * deltaTime))
        }
      }

      positionRef.current = position
      cardRefs.current.forEach((card, index) => {
        if (!card) return
        const style = getCarouselCardStyle(position, index, gameCount, false)
        const isVisible = style.opacity > 0.02
        card.style.transform = style.transform
        card.style.filter = style.filter
        card.style.opacity = String(style.opacity)
        card.style.zIndex = String(style.zIndex)
        card.style.visibility = isVisible ? 'visible' : 'hidden'
        card.style.pointerEvents = isVisible ? 'auto' : 'none'
        card.tabIndex = isVisible ? 0 : -1
        card.setAttribute('aria-hidden', String(!isVisible))
      })

      const nextIndex = modulo(Math.round(position), gameCount)
      if (nextIndex !== lastScrollSoundIndexRef.current) {
        if (!isAutoPlayingRef.current) playScrollSound()
        lastScrollSoundIndexRef.current = nextIndex
      }
      setActiveIndex((current) => current === nextIndex ? current : nextIndex)
      frameId = window.requestAnimationFrame(draw)
    }

    frameId = window.requestAnimationFrame(draw)
    return () => window.cancelAnimationFrame(frameId)
  }, [gameCount, prefersReducedMotion])

  function moveTo(index: number) {
    if (gameCount < 1) return
    prepareScrollAudio()
    const base = Math.round(targetPositionRef.current)
    let distance = modulo(index - modulo(base, gameCount), gameCount)
    if (distance > gameCount / 2) distance -= gameCount
    targetPositionRef.current = base + distance
    setActiveIndex(modulo(index, gameCount))
    setAutoPlaying(false)
    if (prefersReducedMotion) positionRef.current = targetPositionRef.current
  }

  function moveBy(direction: -1 | 1) {
    const current = modulo(Math.round(targetPositionRef.current), gameCount)
    moveTo(modulo(current + direction, gameCount))
  }

  function handleCardClick(game: G, index: number) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    if (index === modulo(Math.round(positionRef.current), gameCount)) {
      setAutoPlaying(false)
      onLaunch(game)
    } else {
      moveTo(index)
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || gameCount < 2) return
    if (event.target instanceof HTMLElement && event.target.closest('.cb-home-player-section')) return

    prepareScrollAudio()
    setAutoPlaying(false)
    targetPositionRef.current = positionRef.current
    inertiaVelocityRef.current = 0
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startPosition: positionRef.current,
      lastX: event.clientX,
      lastTime: event.timeStamp,
      velocity: 0,
      moved: false,
    }
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return

    const distance = drag.startX - event.clientX
    const stageWidth = Math.max(1, event.currentTarget.clientWidth)
    const elapsedSeconds = Math.max((event.timeStamp - drag.lastTime) / 1000, 1 / 120)
    const pointerDelta = event.clientX - drag.lastX
    const instantaneousVelocity = -pointerDelta / (stageWidth * 0.4 * elapsedSeconds)
    drag.velocity = drag.velocity * 0.65 + instantaneousVelocity * 0.35
    drag.lastX = event.clientX
    drag.lastTime = event.timeStamp

    if (!drag.moved && Math.abs(distance) > 6) {
      drag.moved = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    if (!drag.moved) return

    positionRef.current = drag.startPosition + distance / (stageWidth * 0.4)
    targetPositionRef.current = positionRef.current
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return

    if (drag.moved) {
      suppressClickRef.current = true
      window.setTimeout(() => {
        suppressClickRef.current = false
      }, 400)
      inertiaVelocityRef.current = prefersReducedMotion
        ? 0
        : Math.max(-2.8, Math.min(2.8, drag.velocity))
      targetPositionRef.current = inertiaVelocityRef.current === 0
        ? Math.round(positionRef.current)
        : positionRef.current
    }
    dragRef.current = null
  }

  function handlePointerCancel() {
    dragRef.current = null
    inertiaVelocityRef.current = 0
    targetPositionRef.current = Math.round(positionRef.current)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target instanceof HTMLElement && event.target.closest('button')) return
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      moveBy(1)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      moveBy(-1)
    }
  }

  return (
    <main className="cb-home cb-home-redesigned">
      <header className="cb-topbar cb-home-topbar">
        <button type="button" className="cb-logo" onClick={() => onNavigate('popular')} aria-label="Accueil Chicago">
          <ChicagoWordmark className="cb-logo-mark" />
        </button>
        <span className="cb-spacer" />
        <button type="button" className="cb-icon-btn cb-bell" onClick={onNotifications} aria-label="Notifications">
          <Bell size={18} aria-hidden="true" />
          {notificationsCount > 0 && <i aria-hidden="true">{notificationsCount}</i>}
        </button>
        <button type="button" className="cb-signin" onClick={() => onNavigate('account')}>
          <img src={avatar} alt="" width={22} height={22} onError={hideBrokenImage} />
          <span>{balance}</span>
        </button>
        <button type="button" className="cb-join" onClick={onTopUp}>
          <Plus size={14} strokeWidth={3} aria-hidden="true" /> Recharger
        </button>
      </header>

      <section className="cb-home-showcase" aria-label="Jeux à découvrir">
        {selectedGame ? (
          <div
            ref={stageRef}
            className="cb-home-stage"
            role="region"
            aria-label={`Carrousel de ${homeGames.length} jeux. Utilisez les flèches gauche et droite pour naviguer.`}
            aria-roledescription="carrousel"
            tabIndex={0}
            onFocusCapture={() => setAutoPlaying(false)}
            onKeyDown={handleKeyDown}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
          >
            <div className="cb-home-halloween-decor" aria-hidden="true">
              <svg className="cb-home-pumpkin cb-home-pumpkin--left" viewBox="0 0 64 60">
                <path className="cb-home-pumpkin-stem" d="M29 15c-3-6-2-11 3-14 5 4 5 9 1 15" />
                <path className="cb-home-pumpkin-body" d="M32 15C22 7 10 13 8 25c-3 14 4 27 13 29 5 1 8-2 11-2s6 3 11 2c9-2 16-15 13-29-2-12-14-18-24-10Z" />
                <path className="cb-home-pumpkin-ridge" d="M32 15c-5 8-5 28 0 39m0-39c5 8 5 28 0 39" />
                <path className="cb-home-pumpkin-face" d="m18 27 9 4-8 5Zm28 0-9 4 8 5ZM21 41l6-3 5 4 5-4 6 3-5 6H26Z" />
              </svg>
              <svg className="cb-home-pumpkin cb-home-pumpkin--right" viewBox="0 0 64 60">
                <path className="cb-home-pumpkin-stem" d="M29 15c-3-6-2-11 3-14 5 4 5 9 1 15" />
                <path className="cb-home-pumpkin-body" d="M32 15C22 7 10 13 8 25c-3 14 4 27 13 29 5 1 8-2 11-2s6 3 11 2c9-2 16-15 13-29-2-12-14-18-24-10Z" />
                <path className="cb-home-pumpkin-ridge" d="M32 15c-5 8-5 28 0 39m0-39c5 8 5 28 0 39" />
                <path className="cb-home-pumpkin-face" d="m18 27 9 4-8 5Zm28 0-9 4 8 5ZM21 41l6-3 5 4 5-4 6 3-5 6H26Z" />
              </svg>
            </div>
            <section className="cb-home-player-section" aria-labelledby="cb-home-player-heading">
              <div className="cb-home-player-heading">
                <h2 id="cb-home-player-heading">Joueurs de la plateforme</h2>
                <button type="button" onClick={() => onNavigate('performance')}>Classement</button>
              </div>
              {playersStatus === 'loading' ? (
                <p className="cb-home-player-state" role="status">Chargement des joueurs…</p>
              ) : playersStatus === 'error' ? (
                <div className="cb-home-player-state" role="status">
                  <span>Impossible de charger les profils.</span>
                  <button type="button" onClick={() => setPlayersRetry((retry) => retry + 1)}>Réessayer</button>
                </div>
              ) : players.length === 0 ? (
                <p className="cb-home-player-state" role="status">Aucun joueur inscrit pour le moment.</p>
              ) : (
                <ul
                  className="cb-home-player-list"
                  aria-label="Tous les joueurs inscrits"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
                    event.preventDefault()
                    event.currentTarget.scrollBy({ left: event.key === 'ArrowRight' ? 160 : -160 })
                  }}
                >
                  {players.map((player, index) => (
                    <li
                      className="cb-home-player"
                      key={`${player.name}-${index}`}
                      style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
                    >
                      <span className="cb-home-player-avatar">
                        <PixelPlayerAvatar seed={`${player.name}-${index}`} />
                      </span>
                      <span className="cb-home-player-name" title={player.name}>{player.name}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div className="cb-home-gallery">
              {homeGames.map((game, index) => {
                const title = gameTitle(game.id, game.title)
                const onlineCount = getSimulatedOnlineCount(game.id, index)
                return (
                  <button
                    type="button"
                    key={game.id}
                    ref={(element) => { cardRefs.current[index] = element }}
                    className="cb-home-gallery-card"
                    aria-label={`${index === selectedIndex ? `Lancer ${title}` : `Afficher ${title}`}, ${onlineCount} joueurs en ligne (simulation)`}
                    aria-current={index === selectedIndex ? 'true' : undefined}
                    onClick={() => handleCardClick(game, index)}
                  >
                    <img src={game.image} alt="" draggable={false} loading={index < 3 ? 'eager' : 'lazy'} onError={hideBrokenImage} />
                    <span className="cb-home-gallery-online" title={`${onlineCount} joueurs en ligne (simulation)`}>
                      <span className="cb-home-gallery-online-dot" aria-hidden="true" />
                      <span>{onlineCount} en ligne</span>
                    </span>
                  </button>
                )
              })}
            </div>

          </div>
        ) : (
          <p className="cb-home-empty" role="status">Aucun jeu n’est disponible pour le moment.</p>
        )}
      </section>
    </main>
  )
}
