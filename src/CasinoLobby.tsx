import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import {
  ArrowRight,
  Bell,
  ChevronDown,
  Gamepad2,
  Gem,
  Home,
  Layers3,
  Plus,
  Sparkles,
  Store,
  Trophy,
  UserRound,
} from 'lucide-react'
import ChicagoWordmark from './ChicagoWordmark'
import AppearanceThemeToggle from './AppearanceThemeToggle'
import RadioPlayerButton from './RadioPlayerButton'
import { useRadioPlayer } from './RadioPlayerContext'
import type { Currency, MessageKey } from './localization'
import GameCategoryCarousel from './GameCategoryCarousel'
import { gameShelves, getGameShelfId, type GameShelfId } from './game-categories'
import { useLocalization } from './useLocalization'

type LobbyGame = {
  id: string
  title: string
  image: string
  type: string
}

type LobbyPage = 'popular' | 'games' | 'performance' | 'invite' | 'bonus' | 'account'
type GameCategory = 'all' | GameShelfId

type Props<G extends LobbyGame> = {
  games: G[]
  onlineCounts: Record<string, number>
  onlineCountsStatus: 'loading' | 'ready' | 'unavailable'
  onLaunch: (game: G) => void
  onNavigate: (page: LobbyPage) => void
  onViewAllCategory: (category: GameShelfId) => void
  gameTitle: (id: string, fallback: string) => string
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

const categories: Array<{ id: GameCategory; label: string; icon: typeof Gamepad2 }> = [
  { id: 'all', label: 'Tous les jeux', icon: Layers3 },
  { id: 'arcade', label: 'Arcade', icon: Gamepad2 },
  { id: 'duel', label: 'Duels', icon: Trophy },
  { id: 'puzzle', label: 'Casse-tête', icon: Gem },
]

const bonusCards = [
  { src: '/images/bonus-cards/ch-purple.webp', alt: 'Carte bonus violette au monogramme CH' },
  { src: '/images/bonus-cards/ch-gold.webp', alt: 'Carte bonus dorée au monogramme CH' },
  { src: '/images/bonus-cards/ch-green.webp', alt: 'Carte bonus verte au monogramme CH' },
  { src: '/images/bonus-cards/ch-chrome.webp', alt: 'Carte bonus chromée au monogramme CH' },
  { src: '/images/bonus-cards/ch-red.webp', alt: 'Carte bonus rouge au monogramme CH' },
] as const

export function CasinoHeader({
  page,
  onNavigate,
  onTopUp,
  onNotifications,
  notificationsCount,
  balance,
  showMobileNav = true,
  showNavigation = true,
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
      <header className={`casino-header${page === 'performance' || page === 'invite' ? ' casino-header--compact' : ''}${isScrolled ? ' casino-header--scrolled' : ''}`}>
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
            <RadioPlayerButton className="casino-icon-button casino-radio-button" />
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
  onNavigate,
  onViewAllCategory,
  gameTitle,
}: Props<G>) {
  const [category, setCategory] = useState<GameCategory>('all')
  const { status: radioStatus, currentTrackTitle, toggle: toggleRadio } = useRadioPlayer()
  const gameGridRef = useRef<HTMLDivElement>(null)
  const radioFrameRef = useRef<HTMLIFrameElement>(null)
  const pointerFrameRef = useRef<number | null>(null)
  const pointerPositionRef = useRef({ clientX: 0, clientY: 0, localX: 0, localY: 0 })
  const featuredGame = games[0]
  const filteredGames = useMemo(
    () => category === 'all' ? games : games.filter((game) => getGameShelfId(game.id) === category),
    [category, games],
  )
  const visibleShelves = useMemo(
    () => gameShelves
      .filter((shelf) => category === 'all' || shelf.id === category)
      .map((shelf) => ({
        ...shelf,
        games: filteredGames.filter((game) => getGameShelfId(game.id) === shelf.id),
      }))
      .filter((shelf) => shelf.games.length > 0),
    [category, filteredGames],
  )

  useEffect(() => () => {
    if (pointerFrameRef.current !== null) window.cancelAnimationFrame(pointerFrameRef.current)
  }, [])

  useEffect(() => {
    const frame = radioFrameRef.current
    if (!frame) return

    let soundButton: HTMLButtonElement | null = null

    const updateSoundButton = () => {
      if (!soundButton) return
      const isPlaying = radioStatus === 'playing'
      const label = isPlaying ? 'Couper le son' : 'Activer le son'
      soundButton.textContent = isPlaying ? '🔇' : '🔊'
      soundButton.setAttribute('aria-label', label)
      soundButton.setAttribute('aria-pressed', String(isPlaying))
      soundButton.title = label
      soundButton.style.width = '32px'
      soundButton.style.minWidth = '32px'
      soundButton.style.height = '32px'
      soundButton.style.boxSizing = 'border-box'
      soundButton.style.display = 'grid'
      soundButton.style.alignItems = 'center'
      soundButton.style.justifyContent = 'center'
      soundButton.style.padding = '0'
      soundButton.style.borderWidth = '2px'
      soundButton.style.borderRadius = '50%'
      soundButton.style.fontSize = '15px'
      soundButton.style.lineHeight = '1'
    }

    const handleSoundButtonClick = (event: MouseEvent) => {
      event.preventDefault()
      event.stopImmediatePropagation()
      toggleRadio()
    }

    const bindSoundButton = () => {
      soundButton?.removeEventListener('click', handleSoundButtonClick, true)
      const candidate = frame.contentDocument?.querySelector<HTMLButtonElement>('#son')
      if (!candidate || candidate.tagName !== 'BUTTON') {
        soundButton = null
        return
      }
      soundButton = candidate
      soundButton.addEventListener('click', handleSoundButtonClick, true)
      updateSoundButton()
    }

    frame.addEventListener('load', bindSoundButton)
    bindSoundButton()

    return () => {
      frame.removeEventListener('load', bindSoundButton)
      soundButton?.removeEventListener('click', handleSoundButtonClick, true)
    }
  }, [radioStatus, toggleRadio])

  useEffect(() => {
    const grid = gameGridRef.current
    if (!grid || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (!('IntersectionObserver' in window)) return

    const tracks = Array.from(grid.querySelectorAll<HTMLUListElement>('.game-category-carousel-track'))
    const items = Array.from(grid.querySelectorAll<HTMLLIElement>('.game-category-carousel-track > li'))
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        const item = entry.target as HTMLLIElement
        const index = items.indexOf(item)
        item.classList.add('is-visible')
        item.style.setProperty('--reveal-delay', `${(index % 7) * 55}ms`)
        observer.unobserve(entry.target)
      })
    }, { threshold: 0.12, rootMargin: '0px 0px -4% 0px' })

    tracks.forEach((track) => track.classList.add('is-reveal-ready'))
    items.forEach((item) => observer.observe(item))
    return () => {
      observer.disconnect()
      tracks.forEach((track) => track.classList.remove('is-reveal-ready'))
    }
  }, [filteredGames])

  function updatePointerGlow(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'mouse') return
    const lobby = event.currentTarget
    const bounds = lobby.getBoundingClientRect()
    pointerPositionRef.current = {
      clientX: event.clientX,
      clientY: event.clientY,
      localX: event.clientX - bounds.left,
      localY: event.clientY - bounds.top,
    }

    if (pointerFrameRef.current !== null) return
    pointerFrameRef.current = window.requestAnimationFrame(() => {
      const { clientX, clientY, localX, localY } = pointerPositionRef.current
      document.body.style.setProperty('--pointer-x', `${clientX}px`)
      document.body.style.setProperty('--pointer-y', `${clientY}px`)
      lobby.style.setProperty('--lobby-flow-x', `${localX}px`)
      lobby.style.setProperty('--lobby-flow-y', `${localY}px`)
      pointerFrameRef.current = null
    })
  }

  return (
    <main className="casino-lobby casino-lobby--waves" onPointerMove={updatePointerGlow}>
      <div className="casino-lobby-liquid" aria-hidden="true" />
      <div className="casino-content">
        {featuredGame ? (
          <section className="casino-hero" aria-label="Taxi radio – embouteillage au Togo">
            <iframe
              ref={radioFrameRef}
              className="casino-hero-animation"
              src="/taxi-radio.html"
              title="Taxi radio – embouteillage au Togo"
              loading="eager"
            />
            <span className="casino-radio-announcement" role="status" aria-live="polite">
              {radioStatus === 'playing' && currentTrackTitle
                ? `Radio captée : ${currentTrackTitle}`
                : radioStatus === 'blocked'
                  ? 'Touchez l’icône du son pour démarrer la radio.'
                  : radioStatus === 'error'
                    ? 'La radio ne peut pas lire ce morceau. Réessayez avec l’icône du son.'
                    : radioStatus === 'paused'
                      ? 'Radio en pause.'
                      : ''}
            </span>
          </section>
        ) : (
          <section className="casino-empty-hero" aria-labelledby="casino-empty-title">
            <Gamepad2 size={32} aria-hidden="true" />
            <h1 id="casino-empty-title">Votre prochaine partie vous attend.</h1>
            <p>Aucun jeu n’est disponible pour le moment.</p>
          </section>
        )}

        <section className="casino-bonus-carousel" aria-label="Cartes bonus">
          <div className="casino-bonus-carousel-heading">
            <span className="casino-section-kicker">AVANTAGES CHICAGO</span>
            <span>Cartes bonus</span>
          </div>
          <div
            className="casino-bonus-carousel-window"
            role="region"
            aria-label="Les cinq cartes bonus, défilement horizontal"
            tabIndex={0}
          >
            <div className="casino-bonus-carousel-track">
              {bonusCards.map((card, index) => (
                <div className="casino-bonus-card" key={card.src}>
                  <img
                    src={card.src}
                    alt={card.alt}
                    width="480"
                    height="300"
                    loading={index < 3 ? 'eager' : 'lazy'}
                    decoding="async"
                  />
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="casino-games-section" aria-labelledby="casino-games-title">
          <div className="casino-section-heading">
            <div>
              <span className="casino-section-kicker">TROUVEZ VOTRE PROCHAINE PARTIE</span>
              <h2 id="casino-games-title">La salle de jeux</h2>
            </div>
            <button type="button" className="casino-text-link" onClick={() => onNavigate('games')}>
              Tout le catalogue <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>

          <div className="casino-category-bar" role="group" aria-label="Filtrer les jeux par catégorie">
            {categories.map(({ id, label, icon: Icon }) => (
              <button
                type="button"
                key={id}
                className={`casino-category ${category === id ? 'is-selected' : ''}`}
                aria-pressed={category === id}
                onClick={() => setCategory(id)}
              >
                <Icon size={14} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>

          {filteredGames.length > 0 ? (
            <div className="casino-game-shelves" ref={gameGridRef}>
              {visibleShelves.map((shelf) => (
                <GameCategoryCarousel<G>
                  key={shelf.id}
                  title={shelf.label}
                  games={shelf.games}
                  onlineCounts={onlineCounts}
                  onlineCountsStatus={onlineCountsStatus}
                  gameTitle={gameTitle}
                  onLaunch={onLaunch}
                  onShowAll={() => onViewAllCategory(shelf.id)}
                />
              ))}
            </div>
          ) : (
            <p className="casino-empty-games" role="status">Aucun jeu dans cette catégorie pour le moment.</p>
          )}
        </section>

        <footer className="casino-footer">
          <span>CHICAGO ARCADE CLUB</span>
          <span>Une partie pour le plaisir. Jouez à votre rythme.</span>
          <button type="button" onClick={() => onNavigate('invite')}>Inviter des amis <ArrowRight size={14} aria-hidden="true" /></button>
        </footer>
      </div>
    </main>
  )
}
