import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useAudioSettings } from './AudioSettingsContext'
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Bell,
  ChevronDown,
  Gamepad2,
  History,
  Home,
  IdCard,
  Inbox,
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
import { playUiInteractionSound } from './ui-interaction-audio'

type LobbyGame = {
  id: string
  title: string
  image: string
  type: string
}

type LobbyPage = 'popular' | 'games' | 'performance' | 'invite' | 'bonus' | 'account' | 'profile'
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
  inboxOpen: boolean
  onOpenInbox: () => void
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

const bonusCards = [
  {
    id: 'pradabet',
    src: '/images/bonus-promotions/pradabet-double-bonus.jpg',
    width: 736,
    height: 736,
    alt: 'Affiche promotionnelle rose PradaBet avec un roi et une offre bonus.',
  },
  {
    id: 'bj88',
    src: '/images/bonus-promotions/bj88-first-deposit-bonus.jpg',
    width: 736,
    height: 736,
    alt: 'Coffre doré bj88 avec le texte First Deposit Bonus.',
  },
  {
    id: 'melbet',
    src: '/images/bonus-promotions/melbet-bonus.jpg',
    width: 736,
    height: 1104,
    alt: 'Affiche MelBet Bonus avec un cadeau doré.',
  },
  {
    id: 'cash-gift',
    src: '/images/bonus-promotions/cash-gift.gif',
    width: 819,
    height: 768,
    alt: 'Cadeau doré composé de billets de banque.',
  },
]

const favoriteStorageKey = 'chicago-arcade-favorite-games'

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
  inboxOpen,
  onOpenInbox,
}: Props<G>) {
  const { formatAccountAmount } = useLocalization()
  const { clickSoundsEnabled } = useAudioSettings()
  const [category, setCategory] = useState<GameCategory>('popular')
  const [favorites, setFavorites] = useState<string[]>(readFavoriteGames)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [bonusAutoScrollPaused, setBonusAutoScrollPaused] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [quickMenuOpen, setQuickMenuOpen] = useState(false)
  const lobbyRef = useRef<HTMLElement>(null)
  const bonusTrackRef = useRef<HTMLUListElement>(null)
  const quickMenuToggleRef = useRef<HTMLButtonElement>(null)
  const quickMenuFirstOptionRef = useRef<HTMLButtonElement>(null)
  const favoriteIds = useMemo(() => new Set(favorites), [favorites])

  useLayoutEffect(() => {
    const tracks = lobbyRef.current?.querySelectorAll<HTMLElement>(
      '.casino-home-category-nav, .casino-home-featured-track, .casino-home-bonus-track, .casino-home-zone-track',
    )
    tracks?.forEach((track) => {
      track.scrollLeft = 0
    })
  }, [])

  useEffect(() => {
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const handleMotionPreferenceChange = () => {
      setPrefersReducedMotion(motionPreference.matches)
      if (motionPreference.matches) setBonusAutoScrollPaused(true)
    }

    motionPreference.addEventListener('change', handleMotionPreferenceChange)
    return () => motionPreference.removeEventListener('change', handleMotionPreferenceChange)
  }, [])

  useEffect(() => {
    const track = bonusTrackRef.current
    if (!track || bonusAutoScrollPaused || prefersReducedMotion) return

    let pauseUntil = 0
    const pauseAfterInteraction = () => {
      pauseUntil = Date.now() + 3200
    }
    const hasHoverPointer = window.matchMedia('(hover: hover)').matches
    const advanceTrack = () => {
      if (
        document.hidden
        || Date.now() < pauseUntil
        || track.contains(document.activeElement)
        || (hasHoverPointer && track.matches(':hover'))
      ) return

      const maxScroll = track.scrollWidth - track.clientWidth
      if (maxScroll <= 1) return

      if (track.scrollLeft >= maxScroll - 2) {
        track.scrollTo({ left: 0, behavior: 'smooth' })
        return
      }

      const nextCard = Array.from(track.children).find((card): card is HTMLElement => (
        card instanceof HTMLElement && card.offsetLeft > track.scrollLeft + 8
      ))
      track.scrollTo({
        left: nextCard ? Math.min(nextCard.offsetLeft, maxScroll) : 0,
        behavior: 'smooth',
      })
    }

    track.addEventListener('pointerdown', pauseAfterInteraction)
    track.addEventListener('wheel', pauseAfterInteraction, { passive: true })
    const intervalId = window.setInterval(advanceTrack, 1600)

    return () => {
      window.clearInterval(intervalId)
      track.removeEventListener('pointerdown', pauseAfterInteraction)
      track.removeEventListener('wheel', pauseAfterInteraction)
    }
  }, [bonusAutoScrollPaused, prefersReducedMotion])

  useEffect(() => {
    if (!quickMenuOpen) return

    quickMenuFirstOptionRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (clickSoundsEnabled) playUiInteractionSound('close')
      setQuickMenuOpen(false)
      quickMenuToggleRef.current?.focus()
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [clickSoundsEnabled, quickMenuOpen])

  useEffect(() => {
    try {
      window.localStorage.setItem(favoriteStorageKey, JSON.stringify(favorites))
    } catch (error) {
      console.error('Unable to save Chicago Arcade favorites:', error)
    }
  }, [favorites])

  const filteredGames = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLocaleLowerCase()
    return games.filter((game) => {
      const matchesCategory = category === 'popular'
        || (category === 'favorites' && favoriteIds.has(game.id))
        || (category === 'arcade' && getGameShelfId(game.id) === 'arcade')
        || (category === 'duel' && getGameShelfId(game.id) === 'duel')
        || (category === 'puzzle' && getGameShelfId(game.id) === 'puzzle')
        || (category === 'quiz' && (game.id === 'quiz-arena' || game.id === 'logo-quiz'))
      const matchesSearch = normalizedQuery.length === 0
        || gameTitle(game.id, game.title).toLocaleLowerCase().includes(normalizedQuery)
      return matchesCategory && matchesSearch
    })
  }, [category, favoriteIds, gameTitle, games, searchQuery])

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
  const featuredGameRows = featuredGames.length > 0 ? [featuredGames] : []
  const remainingGameRows = remainingGames.length > 0 ? [remainingGames] : []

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

  function showHome() {
    setCategory('popular')
    setSearchQuery('')
    onNavigate('popular')
  }

  function closeQuickMenu() {
    setQuickMenuOpen(false)
    quickMenuToggleRef.current?.focus()
  }

  return (
    <main ref={lobbyRef} className="casino-lobby casino-lobby--waves">
      <header className="casino-home-header">
        <div className="casino-home-header-main">
          <div className="casino-home-wallet">
            <span>{formatAccountAmount(balance)}</span>
            <button type="button" onClick={onTopUp} aria-label="Ajouter des fonds">
              <Plus size={19} strokeWidth={2.8} aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            className="casino-home-brand"
            onClick={showHome}
            aria-label="Chicago Arcade, accueil"
          >
            <ChicagoWordmark className="casino-home-brand-mark" />
            <span>CHICAGO</span>
          </button>
          <AppearanceThemeToggle className="casino-home-theme-toggle" showAccentPicker={false} />
          <button
            type="button"
            className="casino-home-search-toggle"
            onClick={() => {
              if (searchOpen) setSearchQuery('')
              setSearchOpen(!searchOpen)
            }}
            aria-label={searchOpen ? 'Fermer la recherche' : 'Rechercher un jeu'}
            aria-expanded={searchOpen}
            aria-controls="casino-home-search"
          >
            {searchOpen ? <X size={20} aria-hidden="true" /> : <Search size={20} aria-hidden="true" />}
          </button>
        </div>
      </header>

      {searchOpen && (
        <div className="casino-home-search" id="casino-home-search">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.currentTarget.value)}
            placeholder="Rechercher un jeu"
            aria-label="Rechercher un jeu"
          />
          {searchQuery && (
            <button type="button" onClick={() => setSearchQuery('')} aria-label="Effacer la recherche">
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      <nav className="casino-home-category-nav" aria-label="Catégories de jeux">
        {homeCategories.map(({ id, label, icon: Icon }) => (
          <button
            type="button"
            key={id}
            className={category === id ? 'is-selected' : ''}
            aria-pressed={category === id}
            onClick={() => selectCategory(id)}
          >
            <span className="casino-home-category-icon" aria-hidden="true">
              <Icon size={21} strokeWidth={2} />
            </span>
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="casino-content">
        <section className="casino-home-section casino-home-bonus-section" aria-labelledby="casino-bonus-title">
          <div className="casino-home-section-heading">
            <h2 id="casino-bonus-title">Bonus</h2>
            <button
              type="button"
              className="casino-home-auto-scroll-toggle"
              onClick={() => setBonusAutoScrollPaused((paused) => !paused)}
              aria-label={prefersReducedMotion
                ? 'Défilement automatique désactivé par le réglage de réduction des animations'
                : bonusAutoScrollPaused
                  ? 'Reprendre le défilement automatique'
                  : 'Mettre en pause le défilement automatique'}
              aria-pressed={bonusAutoScrollPaused}
              aria-controls="casino-home-bonus-track"
              disabled={prefersReducedMotion}
              title={prefersReducedMotion ? 'Désactivé par la réduction des animations' : undefined}
            >
              {bonusAutoScrollPaused
                ? <Play size={16} aria-hidden="true" />
                : <Pause size={16} aria-hidden="true" />}
            </button>
            <button type="button" onClick={() => onNavigate('bonus')}>
              <span>Roue bonus</span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
          <ul
            ref={bonusTrackRef}
            id="casino-home-bonus-track"
            className="casino-home-bonus-track"
            aria-label="Cartes bonus"
            tabIndex={0}
          >
            {bonusCards.map(({ id, src, width, height, alt }, index) => (
              <li key={id}>
                <figure className="casino-home-bonus-card">
                  <div className="casino-home-bonus-visual">
                    <img
                      src={src}
                      alt={alt}
                      width={width}
                      height={height}
                      loading={index === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                    />
                  </div>
                </figure>
              </li>
            ))}
          </ul>
        </section>

        <section className="casino-home-section casino-home-featured-section" aria-labelledby="casino-featured-title">
          <div className="casino-home-section-heading">
            <h2 id="casino-featured-title">À la une</h2>
            <button type="button" onClick={() => onNavigate('games')}>
              <span>Explorer</span>
              <ChevronDown size={16} aria-hidden="true" />
            </button>
          </div>
          {featuredGames.length > 0 ? (
            <div className="casino-home-game-rows">
              {featuredGameRows.map((row, rowIndex) => row.length > 0 && (
                <ul
                  key={rowIndex}
                  className="casino-home-featured-track"
                  aria-label="Jeux à la une"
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
                              loading={rowIndex === 0 && gameIndex < 6 ? 'eager' : 'lazy'}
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
              {category === 'favorites' && !searchQuery.trim()
                ? 'Ajoutez des jeux à vos favoris avec l’étoile.'
                : 'Aucun jeu ne correspond à votre recherche.'}
            </p>
          )}
        </section>

        {remainingGames.length > 0 && (
          <section
            className="casino-home-section casino-home-zone-section"
            id="chicago-zone"
            aria-labelledby="casino-zone-title"
          >
            <div className="casino-home-section-heading">
              <h2 id="casino-zone-title">Toute la ludothèque</h2>
              <button type="button" onClick={() => onNavigate('games')}>
                <span>Tout voir</span>
                <ChevronDown size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="casino-home-game-rows">
              {remainingGameRows.map((row, rowIndex) => row.length > 0 && (
                <ul
                  key={rowIndex}
                  className="casino-home-zone-track"
                  aria-label="Autres jeux disponibles"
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
                            <img src={game.image} alt="" width="120" height="120" loading="lazy" decoding="async" onError={hideBrokenImage} />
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

      <button
        type="button"
        className={`casino-home-radial-backdrop${quickMenuOpen ? ' is-visible' : ''}`}
        onClick={closeQuickMenu}
        aria-hidden="true"
        tabIndex={-1}
        data-ui-sound="close"
      />
      <div className={`casino-home-radial-launcher${quickMenuOpen ? ' is-open' : ''}`}>
        <div
          id="casino-home-radial-actions"
          className={`casino-home-radial-actions${quickMenuOpen ? ' is-open' : ''}`}
          role="group"
          aria-label="Raccourcis"
          aria-hidden={!quickMenuOpen}
          inert={!quickMenuOpen}
        >
          <button
            ref={quickMenuFirstOptionRef}
            type="button"
            className="casino-home-radial-option casino-home-radial-option--home"
            data-label="Accueil"
            aria-label="Accueil"
            onClick={() => {
              closeQuickMenu()
              showHome()
            }}
          >
            <Home size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="casino-home-radial-option casino-home-radial-option--account"
            data-label="Compte"
            aria-label="Compte"
            onClick={() => {
              closeQuickMenu()
              onNavigate('account')
            }}
          >
            <UserRound size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="casino-home-radial-option casino-home-radial-option--history"
            data-label="Historique"
            aria-label="Historique des parties"
            onClick={() => {
              closeQuickMenu()
              onNavigate('performance')
            }}
          >
            <History size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="casino-home-radial-option casino-home-radial-option--profile"
            data-label="Profil"
            aria-label="Profil"
            onClick={() => {
              closeQuickMenu()
              onNavigate('profile')
            }}
          >
            <IdCard size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="casino-home-radial-option casino-home-radial-option--bonus"
            data-label="Bonus"
            aria-label="Bonus"
            onClick={() => {
              closeQuickMenu()
              onNavigate('bonus')
            }}
          >
            <Sparkles size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="casino-home-radial-option casino-home-radial-option--inbox"
            data-label="Boîte"
            aria-label="Ouvrir la boîte de réception"
            aria-expanded={inboxOpen}
            aria-controls={inboxOpen ? 'challenge-notifications-dialog' : undefined}
            onClick={() => {
              closeQuickMenu()
              onOpenInbox()
            }}
          >
            <Inbox size={20} aria-hidden="true" />
          </button>
        </div>
        <button
          ref={quickMenuToggleRef}
          type="button"
          className="casino-home-radial-toggle"
          onClick={() => setQuickMenuOpen((open) => !open)}
          aria-label={quickMenuOpen ? 'Fermer les options rapides' : 'Ouvrir les options rapides'}
          aria-expanded={quickMenuOpen}
          aria-controls="casino-home-radial-actions"
        >
          <ChicagoWordmark className="casino-home-radial-brand-mark" />
        </button>
      </div>
    </main>
  )
}
