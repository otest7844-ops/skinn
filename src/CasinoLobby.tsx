import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  Brain,
  Bell,
  ChevronDown,
  Gamepad2,
  Heart,
  History,
  Home,
  Menu,
  Pause,
  Plus,
  Play,
  Puzzle,
  Search,
  Sparkles,
  Star,
  Store,
  Swords,
  Trophy,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import ChicagoWordmark from './ChicagoWordmark'
import AppearanceThemeToggle from './AppearanceThemeToggle'
import type { Currency, MessageKey } from './localization'
import { getGameShelfId } from './game-categories'
import { useLocalization } from './useLocalization'
import { hideBrokenImage } from './responsive-image'

type LobbyGame = {
  id: string
  title: string
  image: string
  type: string
}

type LobbyPage = 'popular' | 'games' | 'performance' | 'invite' | 'bonus' | 'account'
type GameCategory = 'popular' | 'arcade' | 'duel' | 'puzzle' | 'quiz' | 'multiplayer' | 'favorites'

type Props<G extends LobbyGame> = {
  games: G[]
  onlineCounts: Record<string, number>
  onlineCountsStatus: 'loading' | 'ready' | 'unavailable'
  onLaunch: (game: G) => void
  onPrepareLaunch?: (game: G) => void
  onNavigate: (page: LobbyPage) => void
  gameTitle: (id: string, fallback: string) => string
  balance: number
  onTopUp: () => void
  onOpenMenu: () => void
}

type CasinoHeaderProps = {
  page: string
  onNavigate: (page: LobbyPage) => void
  onTopUp: () => void
  onNotifications: () => void
  notificationsCount: number
  balance: number
  showMobileNav?: boolean
  showNavigation?: boolean
  onBack?: () => void
}

const currencyOptions: Array<{ value: Currency; label: MessageKey }> = [
  { value: 'XOF', label: 'currency.fcfa' },
  { value: 'USD', label: 'currency.dollar' },
  { value: 'NGN', label: 'currency.naira' },
  { value: 'EUR', label: 'currency.euro' },
  { value: 'GBP', label: 'currency.pound' },
]

const casinoNavigationItems: Array<{ page: LobbyPage; label: string; icon: typeof Home }> = [
  { page: 'popular', label: 'Accueil', icon: Home },
  { page: 'performance', label: 'Classement', icon: Trophy },
  { page: 'invite', label: 'Inviter', icon: Plus },
  { page: 'bonus', label: 'Bonus', icon: Sparkles },
]

function isCurrency(value: string): value is Currency {
  return currencyOptions.some((option) => option.value === value)
}

function CasinoNavigation({
  page,
  onNavigate,
  className,
  ariaLabel,
}: {
  page: string
  onNavigate: (page: LobbyPage) => void
  className: string
  ariaLabel: string
}) {
  return (
    <nav className={className} aria-label={ariaLabel}>
      {casinoNavigationItems.map(({ page: targetPage, label, icon: Icon }) => {
        const isCurrent = page === targetPage
        return (
          <button
            type="button"
            key={targetPage}
            className={isCurrent ? 'is-current' : ''}
            aria-current={isCurrent ? 'page' : undefined}
            onClick={() => onNavigate(targetPage)}
          >
            <Icon size={16} aria-hidden="true" />
            <span>{label}</span>
          </button>
        )
      })}
    </nav>
  )
}

const homeCategories: Array<{ id: Exclude<GameCategory, 'favorites'>; label: string; icon: typeof Gamepad2 }> = [
  { id: 'popular', label: 'Populaires', icon: Home },
  { id: 'arcade', label: 'Arcade', icon: Gamepad2 },
  { id: 'duel', label: 'Duels', icon: Swords },
  { id: 'quiz', label: 'Quiz', icon: Brain },
  { id: 'puzzle', label: 'Réflexion', icon: Puzzle },
  { id: 'multiplayer', label: 'Multijoueur', icon: Users },
]

const favoriteStorageKey = 'chicago-arcade-favorite-games'

const ambienceVideos = [
  {
    title: 'La veillée sous les étoiles',
    src: '/videos/optimized/la-veilee-sous-les-etoiles-web.mp4',
    poster: '/images/ambiance-etoiles.webp',
  },
  {
    title: 'Pluie sur la ville',
    src: '/videos/optimized/pluie-sur-la-ville-web.mp4',
    poster: '/images/ambiance-pluie.webp',
  },
  {
    title: 'DJ en boîte de nuit',
    src: '/videos/optimized/dj-en-boite-de-nuit-web.mp4',
    poster: '/images/ambiance-dj.webp',
  },
  {
    title: 'Le désert',
    src: '/videos/optimized/le-desert-web.mp4',
    poster: '/images/ambiance-desert.webp',
  },
  {
    title: 'Froid et neige',
    src: '/videos/optimized/froid-et-neige-web.mp4',
    poster: '/images/ambiance-neige.webp',
  },
  {
    title: 'La nuit',
    src: '/videos/optimized/la-nuit-web.mp4',
    poster: '/images/ambiance-nuit.webp',
  },
]

function splitIntoFiveColumnRows<T>(items: T[]): T[][] {
  return Array.from({ length: Math.ceil(items.length / 5) }, (_, rowIndex) =>
    items.slice(rowIndex * 5, rowIndex * 5 + 5),
  )
}

function readFavoriteGames(): string[] {
  try {
    const stored = window.localStorage.getItem(favoriteStorageKey)
    if (!stored) return []
    const value: unknown = JSON.parse(stored)
    if (!Array.isArray(value) || !value.every((id) => typeof id === 'string')) {
      throw new Error('Stored favorite games must be an array of game IDs.')
    }
    return value
  } catch (error) {
    console.error('Unable to read Chicago Arcade favorites:', error)
    return []
  }
}

export function CasinoHeader({
  page,
  onNavigate,
  onTopUp,
  onNotifications,
  notificationsCount,
  balance,
  showMobileNav = true,
  showNavigation = true,
  onBack,
}: CasinoHeaderProps) {
  const { currency, setCurrency, formatAccountAmount, t } = useLocalization()
  const [isScrolled, setIsScrolled] = useState(false)

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 32)
    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  return (
    <>
      <header className={`casino-header${page === 'performance' || page === 'invite' ? ' casino-header--compact' : ''}${isScrolled ? ' casino-header--scrolled' : ''}${onBack ? ' casino-header--game' : ''}`}>
        {onBack && (
          <button type="button" className="casino-icon-button casino-game-back" onClick={onBack} aria-label="Retour aux jeux" title="Retour aux jeux">
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
        )}
        <div className="casino-header-main">
          <button
            type="button"
            className="casino-brand"
            onClick={() => onNavigate('popular')}
            aria-label="Chicago, accueil"
          >
            <ChicagoWordmark className="casino-brand-mark" />
            <span className="casino-brand-caption">ARCADE CLUB</span>
          </button>

          {showNavigation && (
            <CasinoNavigation
              className="casino-header-nav"
              ariaLabel="Navigation principale"
              page={page}
              onNavigate={onNavigate}
            />
          )}

          <div className="casino-header-actions">
            <AppearanceThemeToggle className="casino-icon-button casino-theme-toggle" />
            <button
              type="button"
              className="casino-icon-button casino-account-shortcut"
              onClick={() => onNavigate('account')}
              aria-label={t('account.title')}
              title={t('account.title')}
            >
              <UserRound size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="casino-icon-button casino-notifications-button"
              onClick={onNotifications}
              aria-label={notificationsCount > 0 ? `Notifications, ${notificationsCount} non lues` : 'Notifications'}
            >
              <Bell size={18} aria-hidden="true" />
              {notificationsCount > 0 && <span className="casino-notification-count">{notificationsCount}</span>}
            </button>
            <button
              type="button"
              className="casino-icon-button casino-store-button"
              onClick={onTopUp}
              aria-label={t('wallet.depositFunds')}
              title={t('wallet.depositFunds')}
            >
              <Store size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="casino-wallet-summary">
          <div className="casino-wallet-copy">
            <span>{t('wallet.moneyAndWinnings')}</span>
            <strong>{formatAccountAmount(balance)}</strong>
          </div>
          <label className="casino-currency-picker">
            <span className="sr-only">{t('wallet.currency')}</span>
            <select
              value={currency}
              onChange={(event) => {
                const nextCurrency = event.currentTarget.value
                if (isCurrency(nextCurrency)) setCurrency(nextCurrency)
              }}
              aria-describedby="casino-currency-note"
            >
              {currencyOptions.map(({ value, label }) => (
                <option key={value} value={value} title={t(label)}>{value}</option>
              ))}
            </select>
            <ChevronDown size={14} aria-hidden="true" />
            <span id="casino-currency-note" className="sr-only">{t('wallet.currencyNote')}</span>
          </label>
          <button
            type="button"
            className={`casino-icon-button casino-summary-account${page === 'account' ? ' is-current' : ''}`}
            onClick={() => onNavigate('account')}
            aria-label={t('account.title')}
            title={t('account.title')}
          >
            <UserRound size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="casino-header-deposit-row">
          <button type="button" className="casino-top-up" onClick={onTopUp}>
            <Plus size={16} strokeWidth={2.8} aria-hidden="true" />
            <span>{t('wallet.depositFunds')}</span>
          </button>
        </div>
      </header>
      {showMobileNav && showNavigation && (
        <CasinoNavigation
          className="casino-mobile-bottom-nav"
          ariaLabel="Navigation mobile"
          page={page}
          onNavigate={onNavigate}
        />
      )}
    </>
  )
}

export default function CasinoLobby<G extends LobbyGame>({
  games,
  onlineCounts,
  onlineCountsStatus,
  onLaunch,
  onPrepareLaunch,
  onNavigate,
  gameTitle,
  balance,
  onTopUp,
  onOpenMenu,
}: Props<G>) {
  const { formatAccountAmount } = useLocalization()
  const [category, setCategory] = useState<GameCategory>('popular')
  const [favorites, setFavorites] = useState<string[]>(readFavoriteGames)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [ambienceAutoScrollPaused, setAmbienceAutoScrollPaused] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const searchInputRef = useRef<HTMLInputElement>(null)
  const ambienceTrackRef = useRef<HTMLUListElement>(null)
  const favoriteIds = useMemo(() => new Set(favorites), [favorites])

  useEffect(() => {
    const track = ambienceTrackRef.current
    if (!track || ambienceAutoScrollPaused) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let lastInteractionAt = 0
    const pauseAfterInteraction = () => {
      lastInteractionAt = Date.now()
    }

    const advanceTrack = () => {
      if (
        document.hidden
        || track.matches(':hover')
        || track.contains(document.activeElement)
        || Date.now() - lastInteractionAt < 8000
      ) return

      const firstCard = track.firstElementChild
      if (!(firstCard instanceof HTMLElement)) return

      const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0
      const step = firstCard.getBoundingClientRect().width + gap
      const maxScrollLeft = track.scrollWidth - track.clientWidth
      if (maxScrollLeft <= 0) return

      const nextScrollLeft = track.scrollLeft + step >= maxScrollLeft - 1
        ? 0
        : track.scrollLeft + step
      track.scrollTo({
        left: nextScrollLeft,
        behavior: reducedMotion.matches ? 'instant' : 'smooth',
      })
    }

    const intervalId = window.setInterval(advanceTrack, 6000)
    track.addEventListener('pointerdown', pauseAfterInteraction)
    track.addEventListener('pointermove', pauseAfterInteraction)
    track.addEventListener('wheel', pauseAfterInteraction, { passive: true })
    track.addEventListener('keydown', pauseAfterInteraction)

    return () => {
      window.clearInterval(intervalId)
      track.removeEventListener('pointerdown', pauseAfterInteraction)
      track.removeEventListener('pointermove', pauseAfterInteraction)
      track.removeEventListener('wheel', pauseAfterInteraction)
      track.removeEventListener('keydown', pauseAfterInteraction)
    }
  }, [ambienceAutoScrollPaused])

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const pauseForReducedMotion = () => {
      if (reducedMotion.matches) setAmbienceAutoScrollPaused(true)
    }

    reducedMotion.addEventListener('change', pauseForReducedMotion)
    return () => reducedMotion.removeEventListener('change', pauseForReducedMotion)
  }, [])

  useEffect(() => {
    const track = ambienceTrackRef.current
    if (!track) return

    const videos = Array.from(track.querySelectorAll<HTMLVideoElement>('video'))
    if (videos.length === 0) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const visibilityRatios = videos.map(() => 0)
    let activeIndex = -1
    let isInViewport = false

    const pauseVideos = () => {
      videos.forEach((video) => video.pause())
    }

    const playMostVisibleVideo = () => {
      if (!isInViewport || document.hidden || reducedMotion.matches) return
      let nextIndex = -1
      visibilityRatios.forEach((ratio, index) => {
        if (nextIndex === -1 || ratio > visibilityRatios[nextIndex]) nextIndex = index
      })
      if (nextIndex === -1 || visibilityRatios[nextIndex] < 0.5 || nextIndex === activeIndex) return

      activeIndex = nextIndex
      videos.forEach((video, videoIndex) => {
        if (videoIndex !== nextIndex) video.pause()
      })
      const video = videos[nextIndex]
      void video.play().catch((error: unknown) => {
        if (activeIndex === nextIndex) activeIndex = -1
        if (error instanceof DOMException && ['AbortError', 'NotAllowedError'].includes(error.name)) return
        console.error(`Unable to play Chicago Arcade ambience video ${nextIndex + 1}:`, error)
      })
    }

    const cardObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const index = videos.findIndex((video) => video === entry.target)
        if (index >= 0) visibilityRatios[index] = entry.isIntersecting ? entry.intersectionRatio : 0
      })
      playMostVisibleVideo()
    }, { root: track, threshold: [0.5, 0.75, 1] })
    videos.forEach((video) => cardObserver.observe(video))

    const handleVisibilityChange = () => {
      if (document.hidden) {
        activeIndex = -1
        pauseVideos()
      } else {
        playMostVisibleVideo()
      }
    }

    const handleMotionChange = () => {
      if (reducedMotion.matches) {
        activeIndex = -1
        pauseVideos()
      } else {
        playMostVisibleVideo()
      }
    }

    const trackObserver = new IntersectionObserver(([entry]) => {
      isInViewport = entry.isIntersecting
      if (isInViewport) {
        playMostVisibleVideo()
      } else {
        activeIndex = -1
        pauseVideos()
      }
    }, { threshold: 0.2 })

    trackObserver.observe(track)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    reducedMotion.addEventListener('change', handleMotionChange)

    return () => {
      trackObserver.disconnect()
      cardObserver.disconnect()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      reducedMotion.removeEventListener('change', handleMotionChange)
      pauseVideos()
    }
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem(favoriteStorageKey, JSON.stringify(favorites))
    } catch (error) {
      console.error('Unable to save Chicago Arcade favorites:', error)
    }
  }, [favorites])

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus()
  }, [searchOpen])

  const filteredGames = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase()
    return games.filter((game) => {
      const matchesCategory = category === 'popular'
        || (category === 'favorites' && favoriteIds.has(game.id))
        || (category === 'arcade' && getGameShelfId(game.id) === 'arcade')
        || (category === 'duel' && getGameShelfId(game.id) === 'duel')
        || (category === 'puzzle' && getGameShelfId(game.id) === 'puzzle')
        || (category === 'quiz' && (game.id === 'quiz-arena' || game.id === 'logo-quiz'))
      const title = gameTitle(game.id, game.title).toLocaleLowerCase()
      return matchesCategory && (!query || title.includes(query))
    })
  }, [category, favoriteIds, gameTitle, games, searchTerm])

  const featuredOrder = ['kiko-quest', 'click-color', 'logo-quiz', 'quiz-arena', 'tap-tape-arena', 'quantum-duel', 'memo-5x5']
  const featuredGames = [
    ...featuredOrder.flatMap((id) => {
      const game = filteredGames.find((candidate) => candidate.id === id)
      return game ? [game] : []
    }),
    ...filteredGames.filter((game) => !featuredOrder.includes(game.id)),
  ].slice(0, Math.min(10, filteredGames.length))
  const featuredGameIds = new Set(featuredGames.map((game) => game.id))
  const remainingGames = filteredGames.filter((game) => !featuredGameIds.has(game.id))
  const featuredGameRows = splitIntoFiveColumnRows(featuredGames)
  const remainingGameRows = splitIntoFiveColumnRows(remainingGames)

  function toggleFavorite(gameId: string) {
    setFavorites((current) => current.includes(gameId)
      ? current.filter((id) => id !== gameId)
      : [...current, gameId])
  }

  function launchGame(game: G) {
    onPrepareLaunch?.(game)
    onLaunch(game)
  }

  function selectCategory(nextCategory: Exclude<GameCategory, 'favorites'>) {
    if (nextCategory === 'multiplayer') {
      onNavigate('games')
      return
    }
    setCategory(nextCategory)
  }

  return (
    <main className="casino-lobby casino-lobby--waves">
      <header className="casino-home-header">
        <div className="casino-home-wallet">
          <span>{formatAccountAmount(balance)}</span>
          <button type="button" onClick={onTopUp} aria-label="Ajouter des fonds">
            <Plus size={19} strokeWidth={2.8} aria-hidden="true" />
          </button>
        </div>
        <button
          type="button"
          className="casino-home-brand"
          onClick={() => setCategory('popular')}
          aria-label="Chicago Arcade, accueil"
        >
          <ChicagoWordmark className="casino-home-brand-mark" />
          <span>CHICAGO ARCADE</span>
        </button>
        <button
          type="button"
          className="casino-home-search-toggle"
          onClick={() => {
            if (searchOpen) setSearchTerm('')
            setSearchOpen((open) => !open)
          }}
          aria-label={searchOpen ? 'Fermer la recherche' : 'Rechercher un jeu'}
          aria-expanded={searchOpen}
          aria-controls="casino-home-search"
        >
          {searchOpen ? <X size={23} aria-hidden="true" /> : <Search size={23} aria-hidden="true" />}
        </button>
      </header>

      <nav className="casino-home-category-nav" aria-label="Catégories de jeux">
        {homeCategories.map(({ id, label, icon: Icon }) => (
          <button
            type="button"
            key={id}
            className={category === id ? 'is-selected' : ''}
            aria-pressed={category === id}
            onClick={() => selectCategory(id)}
          >
            <Icon size={27} strokeWidth={2} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="casino-content">
        {searchOpen && (
          <form
            id="casino-home-search"
            className="casino-home-search"
            role="search"
            onSubmit={(event) => event.preventDefault()}
          >
            <Search size={19} aria-hidden="true" />
            <label className="sr-only" htmlFor="casino-home-search-input">Rechercher parmi les jeux</label>
            <input
              ref={searchInputRef}
              id="casino-home-search-input"
              type="search"
              value={searchTerm}
              placeholder="Rechercher un jeu"
              onChange={(event) => setSearchTerm(event.currentTarget.value)}
            />
            {searchTerm && (
              <button type="button" onClick={() => setSearchTerm('')} aria-label="Effacer la recherche">
                <X size={18} aria-hidden="true" />
              </button>
            )}
          </form>
        )}

        <section className="casino-home-section casino-home-ambience-section" aria-labelledby="casino-ambience-title">
          <div className="casino-home-section-heading">
            <h1 id="casino-ambience-title">Ambiances vidéo</h1>
            <button
              type="button"
              onClick={() => setAmbienceAutoScrollPaused((paused) => !paused)}
              aria-label={ambienceAutoScrollPaused
                ? 'Reprendre le défilement automatique des vidéos'
                : 'Mettre en pause le défilement automatique des vidéos'}
              aria-pressed={ambienceAutoScrollPaused}
            >
              {ambienceAutoScrollPaused
                ? <Play size={15} aria-hidden="true" />
                : <Pause size={15} aria-hidden="true" />}
              {ambienceAutoScrollPaused ? 'Reprendre' : 'Pause'}
            </button>
          </div>
          <ul ref={ambienceTrackRef} className="casino-home-ambience-track" aria-label="Ambiances vidéo" tabIndex={0}>
            {ambienceVideos.map(({ title, src, poster }, index) => (
              <li key={src}>
                <figure className="casino-home-ambience-card">
                  <div className="casino-home-ambience-visual">
                    <img
                      className="casino-home-ambience-poster"
                      src={poster}
                      alt=""
                      loading="eager"
                      fetchPriority={index === 0 ? 'high' : 'auto'}
                      decoding="async"
                    />
                    <video
                      loop
                      muted
                      playsInline
                      preload="none"
                      aria-label={title}
                      onTimeUpdate={(event) => {
                        const video = event.currentTarget
                        const nearLoopBoundary = video.currentTime < 0.6
                          || (Number.isFinite(video.duration) && video.duration - video.currentTime < 0.6)
                        if (nearLoopBoundary) delete video.dataset.frameReady
                        else video.dataset.frameReady = 'true'
                      }}
                    >
                      <source src={src} type="video/mp4" />
                      Votre navigateur ne prend pas en charge la lecture vidéo.
                    </video>
                  </div>
                  <figcaption>{title}</figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </section>

        <section className="casino-home-section casino-home-bonus-section" aria-labelledby="casino-bonus-title">
          <div className="casino-home-section-heading">
            <h2 id="casino-bonus-title">Bonus</h2>
          </div>
          <div className="casino-home-bonus-slots" aria-hidden="true">
            {Array.from({ length: 5 }, (_, index) => (
              <span className="casino-home-bonus-slot" key={index} />
            ))}
          </div>
        </section>

        <section className="casino-home-section" aria-labelledby="casino-featured-title">
          <div className="casino-home-section-heading">
            <h2 id="casino-featured-title">À la une</h2>
          </div>
          {featuredGames.length > 0 ? (
            <div className="casino-home-game-rows">
              {featuredGameRows.map((row, rowIndex) => row.length > 0 && (
                <ul
                  key={rowIndex}
                  className="casino-home-featured-track"
                  aria-label={`Jeux à la une, rangée ${rowIndex + 1}`}
                  tabIndex={0}
                >
                  {row.map((game, gameIndex) => {
                    const title = gameTitle(game.id, game.title)
                    const isFavorite = favoriteIds.has(game.id)
                    const onlineCount = onlineCounts[game.id]
                    return (
                      <li key={game.id}>
                        <div className="casino-home-featured-card">
                          <button
                            type="button"
                            className="casino-home-featured-launch"
                            onClick={() => launchGame(game)}
                            onPointerEnter={() => onPrepareLaunch?.(game)}
                            onPointerDown={() => onPrepareLaunch?.(game)}
                            onFocus={() => onPrepareLaunch?.(game)}
                            aria-label={`Jouer à ${title}${onlineCountsStatus === 'ready' && onlineCount > 0 ? `, ${onlineCount} en ligne` : ''}`}
                          >
                            <img
                              src={game.image}
                              alt=""
                              width="200"
                              height="200"
                              loading="eager"
                              fetchPriority={rowIndex === 0 && gameIndex === 0 ? 'high' : 'auto'}
                              decoding="async"
                              onError={hideBrokenImage}
                            />
                            <span className="casino-home-game-title">{title}</span>
                            {onlineCountsStatus === 'ready' && onlineCount > 0 && (
                              <span className="casino-home-online-count">{onlineCount} en ligne</span>
                            )}
                          </button>
                          <button
                            type="button"
                            className={`casino-home-favorite${isFavorite ? ' is-favorite' : ''}`}
                            onClick={() => toggleFavorite(game.id)}
                            aria-label={isFavorite ? `Retirer ${title} des favoris` : `Ajouter ${title} aux favoris`}
                            aria-pressed={isFavorite}
                          >
                            <Star size={16} fill={isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              ))}
            </div>
          ) : (
            <p className="casino-home-empty" role="status">
              {category === 'favorites' ? 'Ajoutez des jeux à vos favoris avec l’étoile.' : 'Aucun jeu ne correspond à votre recherche.'}
            </p>
          )}
        </section>

        {remainingGames.length > 0 && (
          <section
            className="casino-home-section casino-home-zone-section"
            id="chicago-zone"
            aria-label="Autres jeux disponibles"
          >
            <div className="casino-home-game-rows">
              {remainingGameRows.map((row, rowIndex) => row.length > 0 && (
                <ul
                  key={rowIndex}
                  className="casino-home-zone-track"
                  aria-label={`Autres jeux disponibles, rangée ${rowIndex + 1}`}
                  tabIndex={0}
                >
                  {row.map((game) => {
                    const title = gameTitle(game.id, game.title)
                    const isFavorite = favoriteIds.has(game.id)
                    return (
                      <li key={game.id}>
                        <div className="casino-home-zone-card">
                          <button
                            type="button"
                            className="casino-home-zone-launch"
                            onClick={() => launchGame(game)}
                            onPointerEnter={() => onPrepareLaunch?.(game)}
                            onPointerDown={() => onPrepareLaunch?.(game)}
                            onFocus={() => onPrepareLaunch?.(game)}
                            aria-label={`Jouer à ${title}`}
                          >
                            <img src={game.image} alt="" width="120" height="120" loading="eager" decoding="async" onError={hideBrokenImage} />
                            <span className="casino-home-game-title">{title}</span>
                          </button>
                          <button
                            type="button"
                            className={`casino-home-zone-favorite${isFavorite ? ' is-favorite' : ''}`}
                            onClick={() => toggleFavorite(game.id)}
                            aria-label={isFavorite ? `Retirer ${title} des favoris` : `Ajouter ${title} aux favoris`}
                            aria-pressed={isFavorite}
                          >
                            <Star size={14} fill={isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              ))}
            </div>
          </section>
        )}
      </div>

      <nav className="casino-home-bottom-nav" aria-label="Navigation principale">
        <button
          type="button"
          className={category !== 'favorites' ? 'is-current' : ''}
          aria-current={category !== 'favorites' ? 'page' : undefined}
          onClick={() => setCategory('popular')}
        >
          <Home size={22} aria-hidden="true" />
          <span>Populaire</span>
        </button>
        <button
          type="button"
          className={category === 'favorites' ? 'is-current' : ''}
          aria-current={category === 'favorites' ? 'page' : undefined}
          onClick={() => setCategory('favorites')}
        >
          <Heart size={22} aria-hidden="true" />
          <span>Favoris</span>
        </button>
        <button
          type="button"
          className="casino-home-play-button"
          onClick={() => document.getElementById('chicago-zone')?.scrollIntoView({
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
            block: 'start',
          })}
        >
          <span><Play size={24} fill="currentColor" aria-hidden="true" /></span>
          <span>Jouer</span>
        </button>
        <button type="button" onClick={() => onNavigate('performance')}>
          <History size={22} aria-hidden="true" />
          <span>Historique</span>
        </button>
        <button type="button" onClick={onOpenMenu}>
          <Menu size={22} aria-hidden="true" />
          <span>Menu</span>
        </button>
      </nav>
    </main>
  )
}
