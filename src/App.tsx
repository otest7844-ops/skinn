import { lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import {
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Gamepad2,
  Grid2X2,
  HelpCircle,
  Home,
  LifeBuoy,
  Link,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ScanLine,
  Settings,
  Sparkles,
  Swords,
  User,
  Wallet,
  Wrench,
  X,
} from 'lucide-react'
import type { ArcadeGameId } from './ArcadeOnline'
import type { StandaloneGameId } from './StandaloneGame'
import type { PublicRoom } from './PublicRooms'
import ChicagoWordmark from './ChicagoWordmark'
import PublicRooms from './PublicRooms'
import { getAuthApiBaseUrl, getMultiplayerUrl } from './multiplayer-url'
import { getResponsiveImageProps, hideBrokenImage } from './responsive-image'
import { useLocalization } from './useLocalization'
import './DesktopLayout.css'
import './AppDesignThemes.css'
import LoginScreen from './LoginScreen'
import AdminDashboard from './AdminDashboard'
import CloudbetHome from './CloudbetHome'
import AccountHomeDashboard from './AccountHomeDashboard'
import AppearanceThemeSettings from './AppearanceThemeSettings'
import { useAppearanceTheme } from './AppearanceThemeContext'
import SafariMascot from './SafariMascot'
import SimpleIntro from './SimpleIntro'

const ArcadeOnline = lazy(() => import('./ArcadeOnline'))
const StandaloneGame = lazy(() => import('./StandaloneGame'))
const TicTacToeOnline = lazy(() => import('./TicTacToeOnline'))
const MemoGame = lazy(() => import('./MemoGame'))
const WordSearchGame = lazy(() => import('./WordSearchGame'))
const DictationGame = lazy(() => import('./DictationGame'))
const TapTapeArena = lazy(() => import('./TapTapeArena'))
const ArenaRoom = lazy(() => import('./ArenaRoom'))
const HeadFootballGame = lazy(() => import('./HeadFootballGame'))
const StrikerArena = lazy(() => import('./StrikerArena'))
const SoccerArena = lazy(() => import('./SoccerArena'))
const QuizArena = lazy(() => import('./QuizArena'))
const LogoQuiz = lazy(() => import('./LogoQuiz'))

type ArenaGameId = 'tic-tac-toe' | ArcadeGameId
type Page = 'popular' | 'games' | 'performance' | 'invite' | 'bonus' | 'account'
type ThemeMode =
  | 'theme-neon'
  | 'theme-casino'
  | 'theme-cyber'
  | 'theme-ocean'
  | 'theme-sunset'
  | 'theme-aurora'
  | 'theme-poker'
  | 'theme-pop'
  | 'theme-gold'
  | 'theme-jade'
  | 'theme-galaxy'
  | 'theme-pixel'
  | 'theme-glacier'
  | 'theme-lava'
  | 'theme-emerald'
  | 'theme-white'

const appThemeNames = [
  'Chicago Casino', 'Rouge Poker', 'Bonbon Pop', 'Thème blanc',
] as const
const appThemeNumbers = [2, 7, 8, 'W'] as const

type DuelInvite = {
  id: string
  player: string
  game: string
  stake: number
  status: 'pending' | 'accepted' | 'refused'
}

type ChicagoAccount = {
  id: string
  name: string
  country: string
}

function GameLoadingFallback() {
  const { t } = useLocalization()
  return (
    <div
      className="grid min-h-screen place-items-center bg-black text-sm font-bold text-slate-400"
      role="status"
      aria-live="polite"
    >
      {t('game.loading')}
    </div>
  )
}

const PROFILE_PHOTO_STORAGE_KEY = 'chicago-profile-photo'

// Top 10 performers
const allTopPerformers = [
  {
    rank: 1 as const,
    name: 'Astra Void',
    amount: 2_740_000,
    image: '/images/top-performer-01.jpg',
  },
  {
    rank: 2 as const,
    name: 'Rift Echo',
    amount: 2_360_000,
    image: '/images/top-performer-02.jpg',
  },
  {
    rank: 3 as const,
    name: 'Nova Dream',
    amount: 1_940_000,
    image: '/images/top-performer-03.jpg',
  },
  { rank: 4, name: 'Ion Pulse', amount: 1_650_000, image: '/images/top-performer-04.jpg' },
  { rank: 5, name: 'Comet Rift', amount: 1_420_000, image: '/images/top-performer-05.jpg' },
  { rank: 6, name: 'Kite Nova', amount: 1_190_000, image: '/images/top-performer-06.jpg' },
  { rank: 7, name: 'Nexa G', amount: 980_000, image: '/images/top-performer-07.jpg' },
  { rank: 8, name: 'Luma Fire', amount: 810_000, image: '/images/top-performer-08.jpg' },
  { rank: 9, name: 'Pixel S', amount: 690_000, image: '/images/top-performer-09.jpg' },
  { rank: 10, name: 'Vortex Max', amount: 580_000, image: '/images/top-performer-10.jpg' },
]

// List only distinct, playable games so each game appears once in the platform.
const allGames = [
  {
    id: 'kiko-quest',
    title: 'Kiko Quest',
    image: '/images/forest-bridge.jpg',
    type: 'arcade' as const,
    arcadeGameId: 'kiko-quest' as ArcadeGameId,
  },
  {
    id: 'memo-5x5',
    title: 'Mémo 5×5',
    image: '/images/memo-5x5.jpg',
    type: 'memo' as const,
    arcadeGameId: undefined as ArcadeGameId | undefined,
    standaloneGameId: 'memo-5x5-cahier' as const,
  },
  {
    id: 'click-color',
    title: 'Clique Couleur',
    image: '/images/game-card-colors.jpg',
    type: 'arcade' as const,
    standaloneGameId: 'click-color' as const,
  },
  {
    id: 'word-search',
    title: 'Chasse aux mots',
    image: '/images/game-word-search-glow.webp',
    type: 'wordsearch' as const,
    standaloneGameId: 'word-search-cahier' as const,
  },
  {
    id: 'quiz-arena',
    title: 'Quiz Arène',
    image: '/images/game-quiz-neon.webp',
    type: 'quizarena' as const,
  },
  {
    id: 'logo-quiz',
    title: 'Quiz des logos',
    image: '/images/logo-quiz-cover.svg',
    type: 'logoquiz' as const,
  },
  {
    id: 'tap-tape-arena',
    title: 'Tape-Tape Arena',
    image: '/images/game-tap-tape-neon.webp',
    type: 'taptape' as const,
    arcadeGameId: undefined as ArcadeGameId | undefined,
  },
  {
    id: 'quantum-duel',
    title: 'Quantum Duel',
    image: '/images/game-tic-tac-toe-color.webp',
    type: 'tictactoe' as const,
  },
  {
    id: 'snake-ia',
    title: 'Snake contre l’IA',
    image: '/images/game-snake-apple.webp',
    type: 'arcade' as const,
    arcadeGameId: 'snake-ia' as ArcadeGameId,
  },
  {
    id: 'forest-bridge',
    title: 'Pont de la forêt 3D',
    image: '/images/forest-bridge.jpg',
    type: 'arcade' as const,
    arcadeGameId: 'forest-bridge' as ArcadeGameId,
  },
  {
    id: 'chess-3d',
    title: 'Échecs 3D',
    image: '/images/game-chess-white-king.webp',
    type: 'arcade' as const,
    arcadeGameId: 'chess-3d' as ArcadeGameId,
    standaloneGameId: 'chess-cahier' as const,
  },
  {
    id: 'cube-2x2-chrono',
    title: 'Cube 2×2 Chrono',
    image: '/images/game-cube-2x2-color.webp',
    type: 'arcade' as const,
    arcadeGameId: undefined as ArcadeGameId | undefined,
  },
  {
    id: 'embuscade',
    title: 'Embuscade',
    image: '/images/game-embuscade-sniper.webp',
    type: 'arcade' as const,
    arcadeGameId: 'embuscade' as ArcadeGameId,
  },
  {
    id: 'chemin-de-couleurs',
    title: 'Chemin de couleurs 3D',
    image: '/images/chemin-de-couleurs.jpg',
    type: 'arcade' as const,
    arcadeGameId: 'chemin-de-couleurs' as ArcadeGameId,
  },
]

/* SVG Ribbon Medal Component matching the screenshot badges */
function MedalRibbon({ rank }: { rank: 1 | 2 | 3 }) {
  if (rank === 1) {
    return (
      <svg className="w-6 h-8 drop-shadow-sm select-none" viewBox="0 0 28 36" fill="none">
        <path d="M8 20L4 34L14 29L24 34L20 20" fill="#D97706" />
        <path d="M9 20L6 32L14 28L22 32L19 20" fill="#F59E0B" />
        <circle cx="14" cy="14" r="11" fill="#FBBF24" stroke="#D97706" strokeWidth="1.2" />
        <circle cx="14" cy="14" r="8.5" fill="#F59E0B" />
        <text x="14" y="18" textAnchor="middle" fill="#78350F" fontSize="11" fontWeight="900" fontFamily="sans-serif">1</text>
      </svg>
    )
  }
  if (rank === 2) {
    return (
      <svg className="w-6 h-8 drop-shadow-sm select-none" viewBox="0 0 28 36" fill="none">
        <path d="M8 20L4 34L14 29L24 34L20 20" fill="#64748B" />
        <path d="M9 20L6 32L14 28L22 32L19 20" fill="#94A3B8" />
        <circle cx="14" cy="14" r="11" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1.2" />
        <circle cx="14" cy="14" r="8.5" fill="#CBD5E1" />
        <text x="14" y="18" textAnchor="middle" fill="#334155" fontSize="11" fontWeight="900" fontFamily="sans-serif">2</text>
      </svg>
    )
  }
  return (
    <svg className="w-6 h-8 drop-shadow-sm select-none" viewBox="0 0 28 36" fill="none">
      <path d="M8 20L4 34L14 29L24 34L20 20" fill="#C2410C" />
      <path d="M9 20L6 32L14 28L22 32L19 20" fill="#EA580C" />
      <circle cx="14" cy="14" r="11" fill="#FDBA74" stroke="#EA580C" strokeWidth="1.2" />
      <circle cx="14" cy="14" r="8.5" fill="#FB923C" />
      <text x="14" y="18" textAnchor="middle" fill="#7C2D12" fontSize="11" fontWeight="900" fontFamily="sans-serif">3</text>
    </svg>
  )
}

export default function App() {
  const { t, gameTitle, formatAmount, formatAccountAmount } = useLocalization()
  const { appearanceTheme, setAppearanceTheme } = useAppearanceTheme()

  const [showIntro, setShowIntro] = useState(() => {
    if (window.sessionStorage.getItem('chicago-admin-session') === 'chicago-admin-2008') return false
    return true
  })
  const [appSession, setAppSession] = useState(() => window.localStorage.getItem('chicago-app-session'))
  const [adminSession, setAdminSession] = useState(() => window.sessionStorage.getItem('chicago-admin-session'))
  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false)
  const [supportOpen, setSupportOpen] = useState(false)
  const [supportName, setSupportName] = useState('')
  const [supportSubject, setSupportSubject] = useState('')
  const [supportMessage, setSupportMessage] = useState('')

  // Theme state
  const appThemes: ThemeMode[] = [
    'theme-casino', 'theme-poker', 'theme-pop', 'theme-white',
  ]
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = window.localStorage.getItem('game_arena_theme') as ThemeMode | null
    return saved && appThemes.includes(saved) ? saved : 'theme-casino'
  })
  const [paperBackground, setPaperBackground] = useState(
    () => window.localStorage.getItem('chicago-paper-background') === 'true',
  )
  const [paperPalette, setPaperPalette] = useState<'classic' | 'green-orange'>(
    () => window.localStorage.getItem('chicago-paper-palette') === 'green-orange' ? 'green-orange' : 'classic',
  )

  const [page, setPage] = useState<Page>('popular')
  const [accountView, setAccountView] = useState<'home' | 'cards' | 'settings'>('home')
  const [account, setAccount] = useState<ChicagoAccount | null>(null)
  const [sidebarCompact, setSidebarCompact] = useState(false)
  const [profilePhoto] = useState(() => window.localStorage.getItem(PROFILE_PHOTO_STORAGE_KEY))

  // Balance and Wallet state
  const [balance, setBalance] = useState(() => {
    const saved = Number(window.localStorage.getItem('chicago-demo-balance'))
    return Number.isFinite(saved) && saved > 0 ? saved : 10_000
  })
  const [balancePulse, setBalancePulse] = useState(false)
  const [walletTransactionMode, setWalletTransactionMode] = useState<'deposit' | 'withdraw' | 'send' | null>(null)
  const [walletAmount, setWalletAmount] = useState('1500')
  const [walletNotice, setWalletNotice] = useState('')
  const walletCloseButtonRef = useRef<HTMLButtonElement>(null)
  const walletOriginRef = useRef<HTMLElement | null>(null)
  const walletHoldTimeoutRef = useRef<number | null>(null)
  const [toolMenuOpen, setToolMenuOpen] = useState(false)
  const [bonusBalance, setBonusBalance] = useState(() => {
    const saved = Number(window.localStorage.getItem('chicago-bonus-balance'))
    return Number.isFinite(saved) && saved >= 0 ? saved : 0
  })
  const [wheelRotation, setWheelRotation] = useState(0)
  const [wheelSpinning, setWheelSpinning] = useState(false)
  const [wheelPrize, setWheelPrize] = useState<number | null>(null)
  const withdrawalBalance = 0

  // Notifications state
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notificationsCount, setNotificationsCount] = useState(2)

  // Playable Games
  const [activeArcadeGame, setActiveArcadeGame] = useState<ArenaGameId | null>(null)
  const [activeStandaloneGame, setActiveStandaloneGame] = useState<{
    game: StandaloneGameId
    title: string
  } | null>(null)
  const [activeMemo, setActiveMemo] = useState(false)
  const [activeWordSearch, setActiveWordSearch] = useState(false)
  const [activeDictation, setActiveDictation] = useState(false)
  const [activeTapTape, setActiveTapTape] = useState(false)
  const [activeHeadFootball, setActiveHeadFootball] = useState(false)
  const [activeStriker3D, setActiveStriker3D] = useState(false)
  const [activeQuizArena, setActiveQuizArena] = useState(false)
  const [activeLogoQuiz, setActiveLogoQuiz] = useState(false)
  const [activeFootball19, setActiveFootball19] = useState(false)
  const [publicRoomJoin, setPublicRoomJoin] = useState<PublicRoom | null>(null)

  // Duels state
  const [incomingInvites, setIncomingInvites] = useState<DuelInvite[]>([
    { id: 'inv-1', player: 'Astra Void', game: 'Basketball Stars', stake: 500, status: 'pending' },
    { id: 'inv-2', player: 'Nova Dream', game: 'Quantum Duel', stake: 1000, status: 'pending' },
  ])
  const [sentInvites, setSentInvites] = useState<DuelInvite[]>([])
  const [invitePlayer, setInvitePlayer] = useState('')
  const [inviteStake, setInviteStake] = useState('500')
  const [selectedInviteGame, setSelectedInviteGame] = useState('Basketball Stars')

  // Toast notification
  const [toast, setToast] = useState<string | null>(null)

  function openAccount() {
    setAccountView('home')
    setPage('account')
  }

  function openWalletTransaction(mode: 'deposit' | 'withdraw' | 'send') {
    walletOriginRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setWalletAmount('1500')
    setWalletNotice('')
    setWalletTransactionMode(mode)
  }

  function closeWalletTransaction() {
    if (walletHoldTimeoutRef.current !== null) {
      window.clearTimeout(walletHoldTimeoutRef.current)
      walletHoldTimeoutRef.current = null
    }
    setWalletTransactionMode(null)
  }

  function updateWalletAmount(key: string) {
    setWalletNotice('')
    setWalletAmount((current) => {
      if (key === 'clear') return '0'
      if (key === 'backspace') return current.length > 1 ? current.slice(0, -1) : '0'
      if (current.length >= 12) return current
      return current === '0' ? key : `${current}${key}`
    })
  }

  function submitWalletDemoAction() {
    if (!walletTransactionMode) return
    const amount = Number(walletAmount)
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      setWalletNotice('Saisissez un montant valide supérieur à zéro.')
      return
    }

    if (walletTransactionMode === 'send') {
      if (amount > balance) {
        setWalletNotice('Le montant dépasse le solde disponible.')
        return
      }
      setWalletNotice('Mode démo : aucun transfert réel n’a été envoyé.')
      return
    }

    setWalletNotice(
      walletTransactionMode === 'deposit'
        ? 'Mode démo : aucun dépôt réel ni paiement n’a été effectué.'
        : 'Les retraits réels ne sont pas disponibles pour les crédits de démonstration.',
    )
  }

  function startWalletHold() {
    if (walletHoldTimeoutRef.current !== null) return
    walletHoldTimeoutRef.current = window.setTimeout(() => {
      walletHoldTimeoutRef.current = null
      submitWalletDemoAction()
    }, 800)
  }

  function endWalletHold() {
    if (walletHoldTimeoutRef.current !== null) {
      window.clearTimeout(walletHoldTimeoutRef.current)
      walletHoldTimeoutRef.current = null
    }
  }

  function showToast(msg: string) {
    setToast(msg)
    window.setTimeout(() => setToast(null), 2800)
  }

  function spinBonusWheel() {
    if (wheelSpinning) return
    const prizes = [100, 300, 500, 700, 1000, 2000, 300, 500]
    const prizeIndex = Math.floor(Math.random() * prizes.length)
    const prize = prizes[prizeIndex] ?? 100
    const segmentAngle = 360 / prizes.length
    const turns = 6 * 360
    const nextRotation = wheelRotation + turns + (360 - prizeIndex * segmentAngle - segmentAngle / 2)
    setWheelPrize(null)
    setWheelSpinning(true)
    setWheelRotation(nextRotation)
    window.setTimeout(() => {
      setWheelSpinning(false)
      setWheelPrize(prize)
      setBonusBalance((current) => current + prize)
      setBalance((current) => current + prize)
      showToast(`Bonus gagné : ${formatAmount(prize)}`)
    }, 3200)
  }

  async function submitSupportTicket(event: FormEvent) {
    event.preventDefault()
    if (!supportMessage.trim()) {
      showToast('Décrivez votre problème ou votre question.')
      return
    }
    try {
      const response = await fetch(`${getMultiplayerUrl()}/api/support/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: supportName.trim() || account?.name || 'Utilisateur',
          subject: supportSubject.trim() || 'Demande utilisateur',
          message: supportMessage.trim(),
        }),
      })
      if (!response.ok) throw new Error('Impossible d’envoyer la demande.')
      setSupportOpen(false)
      setSupportName('')
      setSupportSubject('')
      setSupportMessage('')
      showToast('Votre demande a été envoyée au support.')
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Impossible d’envoyer la demande.')
    }
  }

  async function handleLogout() {
    setToolMenuOpen(false)
    try {
      const response = await fetch(`${getAuthApiBaseUrl()}/api/auth/session`, {
        method: 'DELETE',
        credentials: 'include',
      })
      if (!response.ok) throw new Error(`Logout failed (${response.status}).`)
      setAccount(null)
      setShowIntro(false)
      showToast(t('tool.loggedOut'))
    } catch (error) {
      console.error('Unable to sign out of the Chicago account:', error)
      showToast(t('tool.logoutFailed'))
    }
  }

  async function copyAffiliateLink() {
    setToolMenuOpen(false)
    const affiliateUrl = new URL(window.location.origin)
    affiliateUrl.searchParams.set('ref', account?.id ?? 'demo')
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable.')
      await navigator.clipboard.writeText(affiliateUrl.toString())
      showToast(t('tool.affiliateCopied'))
    } catch (error) {
      console.error('Unable to copy the Chicago referral link:', error)
      showToast(t('tool.affiliateCopyFailed'))
    }
  }

  async function copyAccountId() {
    if (!account) return
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable.')
      await navigator.clipboard.writeText(account.id)
      if (walletTransactionMode) setWalletNotice(t('account.idCopied'))
      else showToast(t('account.idCopied'))
    } catch (error) {
      console.error('Unable to copy the Chicago account ID:', error)
      if (walletTransactionMode) setWalletNotice(t('account.idCopyFailed'))
      else showToast(t('account.idCopyFailed'))
    }
  }

  const updateDemoBalance = useCallback((value: number) => {
    setBalance(value)
    setBalancePulse(true)
    window.setTimeout(() => setBalancePulse(false), 700)
  }, [])

  // Update HTML body attribute on theme change
  useEffect(() => {
    document.body.setAttribute('data-theme', appearanceTheme === 'white-orange' ? 'white-orange' : theme)
    window.localStorage.setItem('game_arena_theme', theme)
  }, [appearanceTheme, theme])

  useEffect(() => {
    if (paperBackground) {
      document.body.setAttribute('data-paper-background', 'true')
    } else {
      document.body.removeAttribute('data-paper-background')
    }
    window.localStorage.setItem('chicago-paper-background', String(paperBackground))
  }, [paperBackground])

  useEffect(() => {
    if (paperPalette === 'green-orange') {
      document.body.setAttribute('data-paper-palette', paperPalette)
    } else {
      document.body.removeAttribute('data-paper-palette')
    }
    window.localStorage.setItem('chicago-paper-palette', paperPalette)
  }, [paperPalette])

  useEffect(() => {
    let observer: IntersectionObserver | null = null
    const setupTimer = window.setTimeout(() => {
      const content = document.querySelector<HTMLElement>('.desktop-page-content')
      const home = document.querySelector<HTMLElement>('.arcade-home-page')
      const revealRoot = content && getComputedStyle(content).display !== 'contents'
        ? content
        : home ?? null

      content?.scrollTo({ top: 0, behavior: 'smooth' })
      home?.scrollTo({ top: 0, behavior: 'smooth' })

      const targets = Array.from(document.querySelectorAll<HTMLElement>(
        '.desktop-page > *:not(.arcade-global-nav):not(.desktop-bottom-nav), .arcade-home-content > *, .account-reference-tabs, .cb-home > *, .cb-games-list > *, .cb-upcoming > *',
      ))

      targets.forEach((target) => target.classList.add('site-scroll-reveal'))

      if (!('IntersectionObserver' in window)) {
        targets.forEach((target) => target.classList.add('is-scroll-revealed'))
        return
      }

      observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-scroll-revealed')
            observer?.unobserve(entry.target)
          }
        })
      }, {
        root: revealRoot,
        threshold: 0.08,
        rootMargin: '0px 0px 8% 0px',
      })

      targets.forEach((target, index) => {
        target.style.setProperty('--reveal-index', String(Math.min(index, 8)))
        observer?.observe(target)
      })
    }, 80)

    return () => {
      window.clearTimeout(setupTimer)
      observer?.disconnect()
    }
  }, [page, accountView])

  useEffect(() => {
    let revealObserver: IntersectionObserver | null = null

    const setupScrollReveal = () => {
      const content = document.querySelector<HTMLElement>('.desktop-page-content')
      const revealRoot = content && getComputedStyle(content).display !== 'contents'
        ? content
        : null
      const targets = Array.from(document.querySelectorAll<HTMLElement>(
        '.desktop-page > *:not(.arcade-global-nav):not(.desktop-bottom-nav), .arcade-home-content > *, .account-reference-tabs, .cb-home > *, .cb-games-list > *, .cb-upcoming > *',
      ))

      targets.forEach((target) => target.classList.add('site-scroll-reveal'))
      if (!targets.length) return

      revealObserver?.disconnect()
      revealObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.classList.add('is-scroll-revealed')
          revealObserver?.unobserve(entry.target)
        })
      }, {
        root: revealRoot,
        threshold: 0.08,
        rootMargin: '0px 0px 8% 0px',
      })

      targets.forEach((target, index) => {
        target.style.setProperty('--reveal-index', String(Math.min(index, 8)))
        revealObserver?.observe(target)
      })
    }

    setupScrollReveal()
    const mutationObserver = new MutationObserver(() => setupScrollReveal())
    mutationObserver.observe(document.body, { childList: true, subtree: true })

    return () => {
      mutationObserver.disconnect()
      revealObserver?.disconnect()
    }
  }, [])

  useEffect(() => {
    if (!toolMenuOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setToolMenuOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [toolMenuOpen])

  useEffect(() => {
    if (!walletTransactionMode) {
      if (walletOriginRef.current?.isConnected) walletOriginRef.current.focus()
      walletOriginRef.current = null
      return
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    walletCloseButtonRef.current?.focus()
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (walletHoldTimeoutRef.current !== null) {
          window.clearTimeout(walletHoldTimeoutRef.current)
          walletHoldTimeoutRef.current = null
        }
        setWalletTransactionMode(null)
      }
    }
    window.addEventListener('keydown', closeOnEscape)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [walletTransactionMode])

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    const timeout = window.setTimeout(() => controller.abort(), 8000)
    fetch(`${getAuthApiBaseUrl()}/api/auth/me`, {
      credentials: 'include',
      cache: 'no-store',
      signal: controller.signal,
    }).then(async (response) => {
      if (response.status === 401) return null
      if (!response.ok) throw new Error(`Account session check failed (${response.status}).`)
      const result = await response.json() as { account: ChicagoAccount }
      return result.account
    }).catch((error: unknown) => {
      if (active && !controller.signal.aborted) {
        console.warn('Unable to restore the Chicago account session:', error)
      }
      return null
    }).then((restoredAccount) => {
      if (!active) return
      if (restoredAccount) {
        setAccount(restoredAccount)
      }
    }).finally(() => {
      if (!active) return
      window.clearTimeout(timeout)
    })
    return () => {
      active = false
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [])

  useEffect(() => {
    window.localStorage.setItem('chicago-demo-balance', String(balance))
  }, [balance])

  useEffect(() => {
    window.localStorage.setItem('chicago-bonus-balance', String(bonusBalance))
  }, [bonusBalance])

  useEffect(() => {
    fetch(`${getMultiplayerUrl()}/api/admin/state`)
      .then((response) => response.ok ? response.json() : null)
      .then((state) => {
        if (state) setMaintenanceEnabled(Boolean(state.maintenanceEnabled))
      })
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    const revealLoadedImage = (event: Event) => {
      if (event.target instanceof HTMLImageElement && event.target.naturalWidth > 0) {
        event.target.classList.add('is-image-loaded')
      }
    }

    document.addEventListener('load', revealLoadedImage, true)
    document.querySelectorAll('img').forEach((image) => {
      if (image.complete && image.naturalWidth > 0) image.classList.add('is-image-loaded')
    })

    return () => document.removeEventListener('load', revealLoadedImage, true)
  }, [])

  function setAppTheme(index: number) {
    if (!Number.isInteger(index) || index < 0 || index >= appThemes.length) return
    setTheme(appThemes[index])
    window.localStorage.setItem('chicago-lobby-theme', String(index))
    showToast(`Maquette ${appThemeNumbers[index]} · ${appThemeNames[index]} activée`)
  }

  const isDark = true

  function handleSendDuel(e: FormEvent) {
    e.preventDefault()
    if (!invitePlayer.trim()) {
      showToast('Veuillez entrer le pseudo du joueur.')
      return
    }
    const amount = Number(inviteStake) || 500
    setSentInvites((prev) => [
      {
        id: `sent-${Date.now()}`,
        player: invitePlayer.trim(),
        game: selectedInviteGame,
        stake: amount,
        status: 'pending',
      },
      ...prev,
    ])
    setInvitePlayer('')
    showToast(`DÃ©fi envoyÃ© Ã  ${invitePlayer.trim()} pour ${amount} XOF !`)
  }

  // Launch a game
  function handleLaunchGame(game: typeof allGames[0]) {
    setPublicRoomJoin(null)
    void fetch(`${getMultiplayerUrl()}/api/play/activity`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ game: game.title }),
    }).catch(() => undefined)
    if ('standaloneGameId' in game && game.standaloneGameId) {
      setActiveStandaloneGame({
        game: game.standaloneGameId,
        title: gameTitle(game.id, game.title),
      })
      return
    }
    if (game.id === 'memo-5x5') {
      setActiveMemo(true)
      return
    }
    if (game.id === 'word-search') {
      setActiveWordSearch(true)
      return
    }
    if (game.id === 'dictation-duel') {
      setActiveDictation(true)
      return
    }
    if (game.id === 'quiz-arena') {
      setActiveQuizArena(true)
      return
    }
    if (game.id === 'logo-quiz') {
      setActiveLogoQuiz(true)
      return
    }
    if (game.id === 'cube-2x2-chrono') {
      setActiveArcadeGame('cube-2x2-chrono')
      return
    }
    if (game.id === 'head-football') {
      setActiveHeadFootball(true)
      return
    }
    if (game.id === 'striker-3d') {
      setActiveStriker3D(true)
      return
    }
    if (game.id === 'tap-tape-arena') {
      setActiveTapTape(true)
      return
    }
    if (game.id === 'ghasaq') {
      setActiveArcadeGame('ghasaq')
      return
    }
    if (game.id === 'quantum-duel') {
      setActiveArcadeGame('tic-tac-toe')
      return
    }
    if (game.arcadeGameId) {
      setActiveArcadeGame(game.arcadeGameId)
      return
    }
    // For demo games, launch arcade runner or duel
    showToast(`Lancement de ${game.title}...`)
    setActiveArcadeGame('ball-rush')
  }

  function joinPublicRoom(room: PublicRoom) {
    setPublicRoomJoin(room)
    if (room.game === 'tic-tac-toe') {
      setActiveArcadeGame('tic-tac-toe')
    } else if (room.game === 'quiz-arena') {
      setActiveQuizArena(true)
    } else if (room.game === 'logo-quiz') {
      setActiveLogoQuiz(true)
    } else if (['basketball-stars', 'ball-rush', 'forest-bridge', 'damned-maze', 'princess-race', 'grotte-aux-couteaux', 'colonnes-du-canyon', 'arena-helice', 'chess-3d', 'embuscade', 'chemin-de-couleurs', 'duel-de-cartes', 'counter-siege', 'dashbot', 'mirror-run', 'cube-2x2-chrono', 'kiko-quest', 'snake-ia'].includes(room.game)) {
      setActiveArcadeGame(room.game as ArcadeGameId)
    } else if (room.game === 'football-19') {
      setActiveFootball19(true)
    } else if (room.game === 'memo-5x5') {
      setActiveMemo(true)
    } else if (room.game === 'word-search') {
      setActiveWordSearch(true)
    } else if (room.game === 'dictation-duel') {
      setActiveDictation(true)
    } else if (room.game === 'head-football') {
      setActiveHeadFootball(true)
    } else if (room.game === 'striker-3d') {
      setActiveStriker3D(true)
    } else if (room.game === 'tap-tape-arena') {
      setActiveTapTape(true)
    }
  }

  if (adminSession === 'chicago-admin-2008') {
    return <AdminDashboard onLogout={() => {
      window.sessionStorage.removeItem('chicago-admin-session')
      window.localStorage.removeItem('chicago-app-session')
      window.sessionStorage.removeItem('chicago-app-session')
      setAdminSession(null)
      setAppSession(null)
      setShowIntro(true)
    }} />
  }

  if (showIntro) {
    return (
      <Suspense fallback={<GameLoadingFallback />}>
        <SimpleIntro onEnter={() => {
          window.sessionStorage.setItem('chicago-intro-seen', '1')
          setShowIntro(false)
        }} />
      </Suspense>
    )
  }

  if (!appSession) {
    return (
      <LoginScreen
        onUserLogin={(name, id) => {
          window.localStorage.setItem('chicago-app-session', `${id}:${name}`)
          window.localStorage.setItem('chicago-app-user-name', name)
          setAppSession(`${id}:${name}`)
        }}
        onAdminLogin={() => {
          window.sessionStorage.setItem('chicago-admin-session', 'chicago-admin-2008')
          setAdminSession('chicago-admin-2008')
        }}
      />
    )
  }

  if (maintenanceEnabled) {
    return (
      <main className="maintenance-screen">
        <div className="maintenance-card">
          <span className="maintenance-icon"><Wrench size={28} /></span>
          <h1>Maintenance en cours</h1>
          <p>Chicago Arcade prépare une nouvelle expérience. Réessayez dans quelques instants.</p>
          <button type="button" onClick={() => window.location.reload()}>Rafraîchir</button>
        </div>
      </main>
    )
  }

  if (activeStandaloneGame) {
    return (
      <Suspense fallback={<GameLoadingFallback />}>
        <StandaloneGame
          game={activeStandaloneGame.game}
          title={activeStandaloneGame.title}
          onClose={() => {
            setActiveStandaloneGame(null)
            setPublicRoomJoin(null)
          }}
        />
      </Suspense>
    )
  }

  if (activeMemo) {
    return (
      <Suspense fallback={<GameLoadingFallback />}>
        <ArenaRoom
          game="memo-5x5"
          title="MÃ©mo 5Ã—5"
          publicJoin={publicRoomJoin}
          onWalletBalance={updateDemoBalance}
          onClose={() => { setActiveMemo(false); setPublicRoomJoin(null) }}
          renderGame={({ room, local, onClose, onAction }) => (
            <MemoGame room={room} local={local} onAction={onAction} onClose={onClose} />
          )}
        />
      </Suspense>
    )
  }

  if (activeQuizArena) {
    return (
      <ArenaRoom
        game="quiz-arena"
        title="Quiz ArÃ¨ne"
        publicJoin={publicRoomJoin}
        onWalletBalance={updateDemoBalance}
        onClose={() => { setActiveQuizArena(false); setPublicRoomJoin(null) }}
        renderGame={({ room, onClose, onAction }) => (
          <QuizArena room={room} onClose={onClose} onAction={onAction} />
        )}
      />
    )
  }

  if (activeLogoQuiz) {
    return (
      <Suspense fallback={<GameLoadingFallback />}>
        <ArenaRoom
          game="logo-quiz"
          title="Quiz des logos"
          publicJoin={publicRoomJoin}
          onWalletBalance={updateDemoBalance}
          onClose={() => { setActiveLogoQuiz(false); setPublicRoomJoin(null) }}
          renderGame={({ room, onClose, onAction }) => (
            <LogoQuiz room={room} onClose={onClose} onAction={onAction} />
          )}
        />
      </Suspense>
    )
  }

  if (activeWordSearch) {
    return (
      <Suspense fallback={<GameLoadingFallback />}>
        <ArenaRoom
          game="word-search"
          title="Chasse aux mots"
          publicJoin={publicRoomJoin}
          onWalletBalance={updateDemoBalance}
          onClose={() => { setActiveWordSearch(false); setPublicRoomJoin(null) }}
          renderGame={({ room, local, onClose, onAction }) => (
            <WordSearchGame room={room} local={local} onAction={onAction} onClose={onClose} />
          )}
        />
      </Suspense>
    )
  }

  if (activeDictation) {
    return (
      <Suspense fallback={<GameLoadingFallback />}>
        <ArenaRoom
          game="dictation-duel"
          title="DictÃ©e Ã‰clair"
          publicJoin={publicRoomJoin}
          onWalletBalance={updateDemoBalance}
          onClose={() => { setActiveDictation(false); setPublicRoomJoin(null) }}
          renderGame={({ room, onClose, onAction }) => (
            <DictationGame room={room} onAction={onAction} onClose={onClose} />
          )}
        />
      </Suspense>
    )
  }

  if (activeFootball19) {
    return (
      <Suspense fallback={<GameLoadingFallback />}>
        <ArenaRoom
          game="football-19"
          title="Football 19"
          publicJoin={publicRoomJoin}
          onWalletBalance={updateDemoBalance}
          onClose={() => { setActiveFootball19(false); setPublicRoomJoin(null) }}
          renderGame={({ room, onClose, onAction }) => (
            <SoccerArena room={room} onAction={onAction} onClose={onClose} />
          )}
        />
      </Suspense>
    )
  }

  if (activeHeadFootball) {
    return (
      <Suspense fallback={<GameLoadingFallback />}>
        <ArenaRoom
          game="head-football"
          title="Head Football"
          publicJoin={publicRoomJoin}
          onWalletBalance={updateDemoBalance}
          onClose={() => { setActiveHeadFootball(false); setPublicRoomJoin(null) }}
          renderGame={({ room, local, onAction }) => (
            <HeadFootballGame room={room} local={local} onAction={onAction} />
          )}
        />
      </Suspense>
    )
  }

  if (activeStriker3D) {
    return (
      <Suspense fallback={<GameLoadingFallback />}>
        <ArenaRoom
          game="striker-3d"
          title="Striker 3D"
          publicJoin={publicRoomJoin}
          onWalletBalance={updateDemoBalance}
          onClose={() => { setActiveStriker3D(false); setPublicRoomJoin(null) }}
          renderGame={({ room, onAction }) => (
            <StrikerArena
              room={room ? {
                code: room.code,
                phase: room.phase,
                yourSlot: room.yourSlot,
                teamSelections: room.gameState?.teamSelections,
              } : null}
              onAction={onAction}
            />
          )}
        />
      </Suspense>
    )
  }

  // If TapTape Arena is open
  if (activeTapTape) {
    return (
      <Suspense fallback={<GameLoadingFallback />}>
        <ArenaRoom
          game="tap-tape-arena"
          title="Tape-Tape Arena"
          publicJoin={publicRoomJoin}
          onWalletBalance={updateDemoBalance}
          onClose={() => { setActiveTapTape(false); setPublicRoomJoin(null) }}
          renderGame={({ room, onClose, onAction }) => (
            <TapTapeArena onClose={onClose} room={room} onAction={onAction} />
          )}
        />
      </Suspense>
    )
  }

  // If an Arcade duel game is open
  if (activeArcadeGame) {
    if (activeArcadeGame === 'tic-tac-toe') {
      return (
        <Suspense fallback={<GameLoadingFallback />}>
          <TicTacToeOnline publicJoin={publicRoomJoin} onClose={() => { setActiveArcadeGame(null); setPublicRoomJoin(null) }} />
        </Suspense>
      )
    }
    return (
      <Suspense fallback={<GameLoadingFallback />}>
        <ArcadeOnline
          game={activeArcadeGame}
          publicJoin={publicRoomJoin}
          onWalletBalance={updateDemoBalance}
          onClose={() => { setActiveArcadeGame(null); setPublicRoomJoin(null) }}
        />
      </Suspense>
    )
  }

  const desktopNavigation: Array<{ page: Page; label: string; icon: typeof Home }> = [
    { page: 'popular', label: t('nav.home'), icon: Home },
    { page: 'games', label: t('nav.games'), icon: Grid2X2 },
    { page: 'performance', label: t('nav.performance'), icon: BarChart3 },
    { page: 'bonus', label: t('nav.bonus'), icon: Sparkles },
    { page: 'account', label: t('nav.account'), icon: User },
  ]
  const renderHeaderActions = () => (
    <div className="desktop-header-actions relative z-10 flex items-center gap-1.5 flex-shrink-0">
      <button
        type="button"
        onClick={openAccount}
        className={`account-entry-button rounded-xl px-2 py-2 text-[10px] font-black transition sm:px-3 sm:text-xs ${
          isDark ? 'bg-amber-300 text-slate-950 hover:bg-amber-200' : 'bg-purple-600 text-white hover:bg-purple-500'
        }`}
        title={account ? `Compte ${account.id}` : 'Compte dÃ©mo'}
      >
        Compte
      </button>
      <button
        type="button"
        onClick={() => openWalletTransaction('deposit')}
        title={t('wallet.creditWarning')}
        className={`flex items-center gap-1.5 border-0 pl-2 pr-1 py-1 rounded-2xl cursor-pointer transition-transform active:scale-95 ${
          isDark ? 'bg-[#161928] border border-white/10 shadow-sm'
            : 'bg-white border border-slate-100 shadow-sm'
        }`}
      >
        <div className="w-4 h-4 rounded-full bg-gradient-to-tr from-amber-500 to-yellow-300 flex items-center justify-center shadow-inner">
          <span className="text-[9px] font-black text-amber-900">C</span>
        </div>
        <span
          className={`text-xs font-bold leading-none ${balancePulse ? 'demo-balance-pulse' : ''} ${
            isDark ? 'text-white' : 'text-slate-900'
          }`}
        >
          {formatAmount(balance)}
        </span>
        <span
          className={`w-4 h-4 rounded-md flex items-center justify-center font-bold text-xs ${
            isDark ? 'bg-[#FBBF24] text-slate-950' : 'bg-[#6B38FB] text-white'
          }`}
          aria-hidden="true"
        >
          <Plus size={11} strokeWidth={3} />
        </span>
      </button>

      <button
        type="button"
        onClick={() => setNotificationsOpen(true)}
        className={`relative w-8 h-8 rounded-xl flex items-center justify-center transition-transform active:scale-95 ${
          isDark ? 'bg-[#161928] border border-white/10 text-white'
            : 'bg-white border border-slate-100 text-slate-800 shadow-sm'
        }`}
        title={t('account.notifications')}
        aria-label={`${t('account.notifications')}${notificationsCount > 0 ? ` (${notificationsCount})` : ''}`}
      >
        <Bell size={15} />
        {notificationsCount > 0 && (
          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#EF4444] text-white text-[8.5px] font-black flex items-center justify-center border-2 border-transparent">
            {notificationsCount}
          </span>
        )}
      </button>

      <button
        type="button"
        onClick={openAccount}
        className="desktop-profile-button"
        title={t('nav.account')}
        aria-label={t('nav.account')}
      >
        <img
          src={profilePhoto || (isDark ? '/images/extracted/avatar-dark.png' : '/images/extracted/avatar-light.png')}
          alt=""
          width={32}
          height={32}
          onError={hideBrokenImage}
        />
      </button>
    </div>
  )

  return (
    <div
      className={`chicago-world desktop-app-shell is-caveboy-app app-layout-${appThemes.indexOf(theme)} ${sidebarCompact ? 'is-sidebar-compact' : ''} ${page === 'popular' ? 'is-caveboy-home is-cloudbet-home' : ''} ${page === 'account' ? 'is-wallet-account' : ''} relative isolate min-h-screen w-full transition-colors duration-200 overflow-x-clip bg-[#0b0813] text-[#f5f3ff]`}
    >
      {/* Toast Popup */}
      {toast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-full text-xs font-semibold shadow-xl bg-purple-600 text-white animate-bounce">
          {toast}
        </div>
      )}

      <div className="chicago-ambient" aria-hidden="true">
        <span className="chicago-ambient-token chicago-ambient-coin chicago-ambient-one">$</span>
        <span className="chicago-ambient-token chicago-ambient-diamond chicago-ambient-two">â™¦</span>
        <span className="chicago-ambient-token chicago-ambient-star chicago-ambient-three">âœ¦</span>
        <span className="chicago-ambient-token chicago-ambient-coin chicago-ambient-four">âœ¦</span>
        <span className="chicago-ambient-token chicago-ambient-diamond chicago-ambient-five">âœ§</span>
        <span className="chicago-ambient-token chicago-ambient-coin chicago-ambient-six">$</span>
      </div>

      <aside className={`desktop-sidebar ${sidebarCompact ? 'is-compact' : ''}`} aria-label="Navigation principale">
        <button type="button" className="desktop-sidebar-brand" onClick={() => setPage('popular')} aria-label="Accueil Chicago">
          <ChicagoWordmark className="desktop-brand-mark" />
          <span className="desktop-brand-copy"><small>ARCADE</small></span>
        </button>
        <div className="desktop-sidebar-label">{t('sidebar.mainMenu')}</div>
        <nav className="desktop-sidebar-nav">
          {desktopNavigation.map(({ page: targetPage, label, icon: Icon }) => (
            <button
              type="button"
              key={`${targetPage}-${label}`}
              onClick={() => setPage(targetPage)}
              className={`desktop-sidebar-link ${page === targetPage ? 'is-active' : ''}`}
              title={sidebarCompact ? label : undefined}
              aria-current={page === targetPage ? 'page' : undefined}
            >
              <Icon size={19} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="desktop-sidebar-spacer" />
        <div className="desktop-sidebar-promo">
          <Sparkles size={17} />
          <strong>{t('sidebar.ready')}</strong>
          <span>{t('sidebar.multiplayer')}</span>
          <button type="button" onClick={() => setPage('games')}>{t('sidebar.explore')}</button>
        </div>
        <button
          type="button"
          className="desktop-sidebar-toggle"
          onClick={() => setSidebarCompact((compact) => !compact)}
          aria-label={sidebarCompact ? t('sidebar.expand') : t('sidebar.collapse')}
          title={sidebarCompact ? t('sidebar.expand') : t('sidebar.collapse')}
        >
          {sidebarCompact ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          <span>{t('sidebar.collapse')}</span>
        </button>
      </aside>

      {/* Fluid main app container; the desktop sidebar is handled by its layout styles. */}
      <div className="desktop-content-shell relative z-10 min-h-screen flex flex-col shadow-2xl">
        {/* ========================================================
            HEADER BANNER (Minecraft Avatar, Chicago Brand, Balance, Bell, Theme Switcher)
           ======================================================== */}
        <header className="desktop-main-header relative px-4 pt-3 pb-3 flex items-center justify-between overflow-hidden">
          {/* Light Theme Background Floating Grass Block */}
          {!isDark && (
            <img
              src="/images/extracted/header-grass-light.png"
              alt=""
              className="absolute -top-1 -right-1 w-14 h-16 object-contain pointer-events-none opacity-90 select-none z-0"
              width={62}
              height={90}
              decoding="async"
              onError={hideBrokenImage}
            />
          )}

          {/* Left: Minecraft Character Avatar */}
          <div className="desktop-avatar relative z-10 flex-shrink-0 cursor-pointer" onClick={openAccount}>
            <div className="relative w-20 h-20 -my-2 flex items-center justify-center">
              <img
                src={profilePhoto || (isDark ? '/images/extracted/avatar-dark.png' : '/images/extracted/avatar-light.png')}
                alt={profilePhoto ? t('profile.photo') : t('profile.player')}
                className="w-full h-full object-contain filter drop-shadow-md select-none"
                width={145}
                height={145}
                decoding="async"
                onError={hideBrokenImage}
              />
            </div>
          </div>

          {/* Center: Chrome wordmark & Subtitle */}
          <div className="desktop-wordmark relative z-10 flex flex-col items-center justify-center text-center px-1">
            <ChicagoWordmark className="chicago-header-wordmark" />
            <span
              className={`text-[9.5px] font-medium tracking-tight mt-0.5 whitespace-nowrap ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              {t('intro.caption')}
            </span>
          </div>


          {page === 'popular'
            ? <div className="desktop-home-header-actions">{renderHeaderActions()}</div>
            : renderHeaderActions()}
        </header>

        <nav className="arcade-global-nav" aria-label={t('sidebar.mainMenu')}>
          <button type="button" aria-current={page === 'popular' ? 'page' : undefined} onClick={() => setPage('popular')}>
            <Home size={21} aria-hidden="true" /><span>{t('nav.home')}</span>
          </button>
          <button type="button" aria-current={page === 'games' || page === 'performance' ? 'page' : undefined} onClick={() => setPage('games')}>
            <Gamepad2 size={21} aria-hidden="true" /><span>{t('nav.games')}</span>
          </button>
          <button type="button" className="arcade-global-invite-button" aria-current={page === 'invite' ? 'page' : undefined} onClick={() => setPage('invite')}>
            <Plus size={24} aria-hidden="true" /><span>{t('nav.invite')}</span>
          </button>
          <button type="button" aria-current={page === 'bonus' ? 'page' : undefined} onClick={() => setPage('bonus')}>
            <Sparkles size={21} aria-hidden="true" /><span>{t('nav.bonus')}</span>
          </button>
          <button type="button" aria-current={page === 'account' ? 'page' : undefined} onClick={openAccount}>
            <User size={21} aria-hidden="true" /><span>{t('nav.account')}</span>
          </button>
        </nav>

        <div className="desktop-page-content">
        {/* ========================================================
            MAIN PAGE CONTENT SWITCHER
           ======================================================== */}
        {page === 'popular' && (
          <CloudbetHome
            games={allGames}
            onLaunch={handleLaunchGame}
            onNavigate={setPage}
            onTopUp={() => openWalletTransaction('deposit')}
            onNotifications={() => setNotificationsOpen(true)}
            notificationsCount={notificationsCount}
            balance={formatAmount(balance)}
            avatar={profilePhoto || '/images/extracted/avatar-light.png'}
            gameTitle={gameTitle}
          />
        )}

{page === 'games' && (
          <div className="desktop-page desktop-games-page flex flex-col gap-4 px-4 pt-3">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setPage('popular')}
                className="rounded-xl border border-white/10 px-3 py-2 text-xs font-bold text-[#8B5CF6]"
              >
                â† {t('game.back')}
              </button>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-400">{allGames.length} {t('game.gamesCount')}</span>
                <button
                  type="button"
                  onClick={() => setPage('performance')}
                  className="flex items-center gap-1 rounded-xl border border-white/10 px-2 py-2 text-xs font-bold"
                >
                  <BarChart3 size={14} aria-hidden="true" /> {t('nav.performance')}
                </button>
              </div>
            </div>
            <h1 className={`text-base font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>{t('game.all')}</h1>
            <div
              className="desktop-games-catalog no-scrollbar flex flex-col gap-4"
            >
              <div className="home-games-row">
                {allGames.map((game) => (
                  <button
                    type="button"
                    key={game.id}
                    onClick={() => handleLaunchGame(game)}
                    aria-label={`${t('game.launch')} ${gameTitle(game.id, game.title)}`}
                    className="game-category-tile"
                  >
                    <img
                      {...getResponsiveImageProps(game.image, '152px', [64, 128, 320, 400, 640])}
                      alt=""
                      className="sports-category-image"
                      width={152}
                      height={208}
                      loading="lazy"
                      decoding="async"
                      onError={hideBrokenImage}
                    />
                    <span className="sports-category-label">{gameTitle(game.id, game.title)}</span>
                    <span className="sports-category-status">{t('game.available')}</span>
                  </button>
                ))}
              </div>
            </div>
            <PublicRooms onJoin={joinPublicRoom} onWalletBalance={updateDemoBalance} />
          </div>
        )}

        {/* ========================================================
            PAGE 2: PERFORMANCES
           ======================================================== */}
        {page === 'performance' && (
          <div className="desktop-page performance-page flex flex-col gap-4 px-4 pt-2">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-1.5 h-5 bg-[#8B5CF6] rounded-full" />
              <h1 className={`text-base font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {t('performance.title')}
              </h1>
            </div>

            {/* Performance Overview Banner */}
            <div
              className={`p-4 rounded-2xl flex items-center justify-between ${
                isDark ? 'bg-[#161928] border border-white/5' : 'bg-white shadow-sm border border-slate-100'
              }`}
            >
              <div>
                <span className="text-xs text-slate-400 font-semibold">{t('performance.earnings')}</span>
                <div className={`text-xl font-black ${isDark ? 'text-[#FACC15]' : 'text-[#6B38FB]'}`}>
                  {formatAmount(2_450_000)}
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-400 font-semibold">{t('performance.rank')}</span>
                <div className="text-base font-bold text-emerald-500">{t('performance.globalTop12')}</div>
              </div>
            </div>

            {/* Full Top 10 Performers Leaderboard */}
            <div
              className={`rounded-2xl p-3 flex flex-col gap-2 ${
                isDark ? 'bg-[#161928] border border-white/5' : 'bg-white shadow-sm border border-slate-100'
              }`}
            >
              <h3 className="performer-leaderboard-heading text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                {t('performance.top10')}
              </h3>

              {allTopPerformers.map((p) => (
                <div
                  key={p.rank}
                  className={`flex items-center justify-between p-2 rounded-xl ${
                    isDark ? 'bg-[#0B0D19]/60' : 'bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {p.rank <= 3 ? (
                      <MedalRibbon rank={p.rank as 1 | 2 | 3} />
                    ) : (
                      <span className="text-xs font-black text-purple-400 w-6 text-center">#{p.rank}</span>
                    )}
                    <img
                      {...getResponsiveImageProps(p.image, '40px', [128, 256, 384, 576])}
                      alt=""
                      className="h-10 w-10 rounded-full object-cover"
                      width={40}
                      height={40}
                      loading="lazy"
                      decoding="async"
                      onError={hideBrokenImage}
                    />
                    <span className="font-bold text-xs">{p.name}</span>
                  </div>
                  <span className={`font-black text-xs ${isDark ? 'text-[#FACC15]' : 'text-[#4F46E5]'}`}>
                    {formatAmount(p.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================
            PAGE 4: INVITER (DÃ‰FIS 1 CONTRE 1)
           ======================================================== */}
        {page === 'invite' && (
          <div className="desktop-page invite-page flex flex-col gap-4 px-4 pt-2">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-1.5 h-5 bg-[#8B5CF6] rounded-full" />
              <h1 className={`text-base font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {t('invite.title')}
              </h1>
            </div>

            {/* Launch Challenge Form */}
            <form
              onSubmit={handleSendDuel}
              className={`invite-panel p-4 rounded-2xl flex flex-col gap-3 ${
                isDark ? 'bg-[#161928] border border-white/5' : 'bg-white shadow-sm border border-slate-100'
              }`}
            >
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                {t('invite.launch')}
              </span>

              <div>
                <label className="text-xs text-slate-400 font-semibold block mb-1">
                  {t('invite.player')}
                </label>
                <input
                  type="text"
                  placeholder={t('invite.playerExample')}
                  value={invitePlayer}
                  onChange={(e) => setInvitePlayer(e.target.value)}
                  className={`w-full py-2 px-3 rounded-xl text-xs font-semibold border ${
                    isDark ? 'bg-[#0B0D19] border-slate-700 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-slate-400 font-semibold block mb-1">{t('invite.game')}</label>
                  <select
                    value={selectedInviteGame}
                    onChange={(e) => setSelectedInviteGame(e.target.value)}
                    className={`w-full py-2 px-2 rounded-xl text-xs font-semibold border ${
                      isDark ? 'bg-[#0B0D19] border-slate-700 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    {allGames.map((game) => (
                      <option key={game.id} value={game.title}>
                        {gameTitle(game.id, game.title)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs text-slate-400 font-semibold block mb-1">{t('invite.stake')}</label>
                  <input
                    type="number"
                    value={inviteStake}
                    onChange={(e) => setInviteStake(e.target.value)}
                    className={`w-full py-2 px-3 rounded-xl text-xs font-bold border ${
                      isDark ? 'bg-[#0B0D19] border-slate-700 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl font-bold text-xs bg-[#6B38FB] text-white shadow-md shadow-purple-600/30 hover:bg-[#5B2AE8] active:scale-95 transition-all flex items-center justify-center gap-1.5"
              >
                <Swords size={14} />
                <span>{t('button.sendChallenge')}</span>
              </button>
            </form>

            {/* Incoming Challenges */}
            <div
              className={`invite-panel p-4 rounded-2xl flex flex-col gap-2 ${
                isDark ? 'bg-[#161928] border border-white/5' : 'bg-white shadow-sm border border-slate-100'
              }`}
            >
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                {t('invite.incoming')} ({incomingInvites.filter((i) => i.status === 'pending').length})
              </span>
              {incomingInvites
                .filter((i) => i.status === 'pending')
                .map((inv) => (
                  <div
                    key={inv.id}
                    className={`invite-row p-3 rounded-xl flex items-center justify-between ${
                      isDark ? 'bg-[#0B0D19]/60' : 'bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-xs">{inv.player}</div>
                      <div className="text-[10px] text-slate-400">
                        {inv.game} Â· {inv.stake} XOF
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIncomingInvites((prev) =>
                            prev.map((i) => (i.id === inv.id ? { ...i, status: 'accepted' } : i)),
                          )
                          showToast(`DÃ©fi acceptÃ© ! Lancement de ${inv.game}...`)
                          const game = allGames.find((candidate) => candidate.title === inv.game)
                          if (game) handleLaunchGame(game)
                        }}
                        className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        {t('button.accept')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIncomingInvites((prev) =>
                            prev.map((i) => (i.id === inv.id ? { ...i, status: 'refused' } : i)),
                          )
                          showToast('DÃ©fi refusÃ©.')
                        }}
                        className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-red-600/80 text-white hover:bg-red-700"
                      >
                        {t('button.decline')}
                      </button>
                    </div>
                  </div>
                ))}
            </div>

            {/* Sent Challenges */}
            {sentInvites.length > 0 && (
              <div
                className={`invite-panel p-4 rounded-2xl flex flex-col gap-2 ${
                  isDark ? 'bg-[#161928] border border-white/5' : 'bg-white shadow-sm border border-slate-100'
                }`}
              >
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                  {t('invite.sent')} ({sentInvites.length})
                </span>
                {sentInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className={`invite-row p-3 rounded-xl flex items-center justify-between ${
                      isDark ? 'bg-[#0B0D19]/60' : 'bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-xs">{t('invite.to')} {inv.player}</div>
                      <div className="text-[10px] text-slate-400">
                        {inv.game} Â· {inv.stake} XOF
                      </div>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-amber-500/20 text-amber-400">
                      {t('invite.pending')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ========================================================
            PAGE BONUS: ROULETTE
           ======================================================== */}
        {page === 'bonus' && (
          <div className="desktop-page bonus-page">
            <header className="bonus-page-header">
              <div>
                <small>JEU BONUS</small>
                <h1>Roulette de la fortune</h1>
              </div>
              {wheelPrize !== null && <b className="fortune-wheel-prize">+{formatAmount(wheelPrize)}</b>}
            </header>
            <section className="fortune-wheel-section" aria-label="Roulette bonus">
              <div className="fortune-wheel-shell">
                <span className="fortune-wheel-pointer" aria-hidden="true" />
                <div
                  className="fortune-wheel"
                  style={{ transform: `rotate(${wheelRotation}deg)`, transition: wheelSpinning ? 'transform 3.2s cubic-bezier(.12,.75,.18,1)' : 'none' }}
                  aria-label="Roue avec plusieurs montants bonus"
                >
                  {[
                    ['$100', '#ffb21a'], ['$300', '#ef3f77'], ['$500', '#5ed0ba'],
                    ['$700', '#7d74f3'], ['$1000', '#2c9fca'], ['$2000', '#53ad62'],
                    ['CARTE', '#c88b1a'], ['$500', '#d84b9a'],
                  ].map(([label, color], index) => (
                    <span
                      key={`${label}-${index}`}
                      className="fortune-wheel-label"
                      style={{ transform: `rotate(${index * 45}deg) translateY(-36cqw) rotate(${-index * 45}deg)`, '--segment-color': color } as CSSProperties}
                    >
                      {label}
                    </span>
                  ))}
                  <div className="fortune-wheel-center"><SafariMascot className="fortune-wheel-mascot" /></div>
                </div>
              </div>
              <button type="button" className="fortune-wheel-spin" onClick={spinBonusWheel} disabled={wheelSpinning}>
                {wheelSpinning ? 'Roulette en mouvement…' : 'TOURNER LA ROUE'}
              </button>
            </section>
          </div>
        )}

        {/* ========================================================
            PAGE 5: COMPTE
           ======================================================== */}
        {page === 'account' && (
          accountView === 'home' ? (
            <AccountHomeDashboard
              balance={Math.trunc(balance).toLocaleString('fr-FR')}
              bonusBalance={Math.trunc(bonusBalance).toLocaleString('fr-FR')}
              onDeposit={() => openWalletTransaction('deposit')}
              onWithdraw={() => openWalletTransaction('withdraw')}
              onOpenSettings={() => setAccountView('settings')}
            />
          ) : (
          <div className="desktop-page account-page wallet-account-page account-reference">
            <header className="wallet-account-toolbar">
              <div className="wallet-account-greeting">
                <span className="wallet-account-avatar" aria-hidden="true">
                  {profilePhoto ? <img src={profilePhoto} alt="" /> : <User size={20} />}
                </span>
                <span>
                  <small>Bonjour</small>
                  <strong>{account?.name || 'Votre compte Chicago'}</strong>
                </span>
              </div>
              <div className="wallet-account-toolbar-actions">
                <button type="button" aria-label={t('nav.invite')} onClick={() => setPage('invite')}>
                  <ScanLine size={20} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Paramètres du compte"
                  aria-current={accountView === 'settings' ? 'page' : undefined}
                  onClick={() => setAccountView('settings')}
                >
                  <Settings size={20} aria-hidden="true" />
                </button>
              </div>
            </header>

            <nav className="account-reference-tabs" aria-label="Navigation du compte">
              <button
                type="button"
                onClick={() => setAccountView('home')}
              >
                <Home size={15} aria-hidden="true" /> Accueil
              </button>
              <button type="button" onClick={() => openWalletTransaction('send')}>
                <ScanLine size={15} aria-hidden="true" /> Envoyer
              </button>
              <button
                type="button"
                aria-current={accountView === 'cards' ? 'page' : undefined}
                onClick={() => setAccountView('cards')}
              >
                <CreditCard size={15} aria-hidden="true" /> Cartes
              </button>
            </nav>

            {accountView === 'cards' && (
              <section className="account-reference-cards" aria-labelledby="account-cards-title">
                <div className="account-reference-section-heading">
                  <h1 id="account-cards-title">Mes cartes</h1>
                  <button type="button" onClick={() => setAccountView('home')} aria-label="Retour à l’accueil du compte">
                    <ChevronLeft size={18} aria-hidden="true" />
                  </button>
                </div>
                <div className="account-reference-card">
                  <div className="account-reference-card-brand">
                    <span>CHICAGO</span>
                    <strong>CRÉDIT DÉMO</strong>
                  </div>
                  <strong className="account-reference-card-name">{account?.name || 'Votre compte Chicago'}</strong>
                  <div className="account-reference-card-number" aria-label="Carte de démonstration, aucun numéro réel">
                    •••• •••• •••• DÉMO
                  </div>
                  <div className="account-reference-card-meta">
                    <span>Carte de démonstration</span>
                    <span>Solde {formatAccountAmount(balance)}</span>
                  </div>
                </div>
                <div className="account-reference-card-actions" aria-label="Actions rapides des cartes">
                  <button type="button" onClick={() => openWalletTransaction('send')}>
                    <span><ScanLine size={17} aria-hidden="true" /></span> Envoyer
                  </button>
                  <button type="button" onClick={() => openWalletTransaction('deposit')}>
                    <span><Plus size={17} aria-hidden="true" /></span> Recharger
                  </button>
                  <button type="button" onClick={() => showToast('Les relevés ne sont pas disponibles en mode démo.')}>
                    <span><BarChart3 size={17} aria-hidden="true" /></span> Relevés
                  </button>
                  <button type="button" onClick={() => showToast('Les paiements ne sont pas activés en mode démo.')}>
                    <span><CreditCard size={17} aria-hidden="true" /></span> Factures
                  </button>
                </div>
                <button
                  type="button"
                  className="account-reference-add-card"
                  onClick={() => showToast('Aucune carte réelle ne peut être ajoutée en mode démo.')}
                >
                  <Plus size={17} aria-hidden="true" /> Ajouter une carte
                </button>
              </section>
            )}

            {accountView === 'settings' && (
              <section className="account-reference-settings" aria-labelledby="account-settings-title">
                <div className="account-reference-section-heading">
                  <h1 id="account-settings-title">Paramètres</h1>
                  <button
                    type="button"
                    onClick={() => setAccountView('home')}
                    aria-label="Retour à l’accueil du compte"
                  >
                    <ChevronLeft size={18} aria-hidden="true" />
                  </button>
                </div>
                <div className="account-reference-settings-section">
                  <h2>Apparence</h2>
                  <AppearanceThemeSettings
                    selectedTheme={appearanceTheme}
                    currentClassicTheme={theme}
                    onSelect={setAppearanceTheme}
                  />
                </div>
              </section>
            )}
          </div>
          )
        )}

        </div>

        <div className="arcade-utility-tools">
          {toolMenuOpen && (
            <div id="arcade-utility-menu" className="arcade-utility-menu" role="group" aria-label={t('tool.menu')}>
              <button
                type="button"
                onClick={() => {
                  setToolMenuOpen(false)
                  showToast(t('tool.helpMessage'))
                }}
              >
                <HelpCircle size={18} aria-hidden="true" /><span>{t('tool.help')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setToolMenuOpen(false)
                  setSupportOpen(true)
                }}
              >
                <LifeBuoy size={18} aria-hidden="true" /><span>{t('tool.support')}</span>
              </button>
              <div className="app-theme-picker" aria-label="Maquettes complètes">
                {appThemeNames.map((name, index) => (
                  <button
                    type="button"
                    key={name}
                    className={theme === appThemes[index] ? 'is-active' : ''}
                    aria-pressed={theme === appThemes[index]}
                    onClick={() => {
                      setAppTheme(index)
                      setToolMenuOpen(false)
                    }}
                    title={name}
                  >
                    {appThemeNumbers[index]}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="app-paper-toggle"
                aria-pressed={paperBackground}
                onClick={() => setPaperBackground((enabled) => !enabled)}
              >
                <span>Fond de cahier</span>
                <span className="app-paper-toggle-state">{paperBackground ? 'Activé' : 'Désactivé'}</span>
              </button>
              <button
                type="button"
                className="app-paper-toggle app-paper-palette-toggle"
                aria-pressed={paperBackground && paperPalette === 'green-orange'}
                onClick={() => {
                  setPaperPalette('green-orange')
                  setPaperBackground(true)
                }}
              >
                <span>Cahier vert + orange</span>
                <span className="app-paper-toggle-state">
                  {paperBackground && paperPalette === 'green-orange' ? 'Activé' : 'Activer'}
                </span>
              </button>
              <button type="button" onClick={() => void copyAffiliateLink()}>
                <Link size={18} aria-hidden="true" /><span>{t('tool.affiliate')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (account) {
                    void handleLogout()
                  } else {
                    setToolMenuOpen(false)
                    showToast(t('tool.notSignedIn'))
                  }
                }}
              >
                <LogOut size={18} aria-hidden="true" /><span>{t('tool.logout')}</span>
              </button>
            </div>
          )}
          <button
            type="button"
            className="arcade-utility-trigger"
            aria-label={toolMenuOpen ? t('tool.closeMenu') : t('tool.openMenu')}
            aria-expanded={toolMenuOpen}
            aria-controls="arcade-utility-menu"
            onClick={() => setToolMenuOpen((open) => !open)}
          >
            {toolMenuOpen ? <X size={21} aria-hidden="true" /> : <Wrench size={21} aria-hidden="true" />}
          </button>
        </div>


        {walletTransactionMode && (
          <div
            className={`wallet-transfer-screen ${walletTransactionMode === 'send' ? 'account-reference-transfer' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="wallet-transfer-title"
            onKeyDown={(event) => {
              if (event.key !== 'Tab') return
              const focusable = Array.from(
                event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled])'),
              )
              const first = focusable[0]
              const last = focusable[focusable.length - 1]
              if (event.shiftKey && document.activeElement === first) {
                event.preventDefault()
                last?.focus()
              } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault()
                first?.focus()
              }
            }}
          >
            <section className="wallet-transfer-device">
              <header className="wallet-transfer-header">
                <button
                  ref={walletCloseButtonRef}
                  type="button"
                  className="wallet-transfer-back"
                  onClick={closeWalletTransaction}
                  aria-label="Retour au compte"
                >
                  <ChevronRight size={19} aria-hidden="true" />
                </button>
                <h1 id="wallet-transfer-title">
                  {walletTransactionMode === 'send'
                    ? 'Envoyer de l’argent'
                    : walletTransactionMode === 'deposit'
                      ? 'Recharger'
                      : 'Retirer'}
                </h1>
                <button
                  type="button"
                  className="wallet-transfer-scan"
                  aria-label={t('account.copyId')}
                  onClick={() => {
                    if (account) {
                      void copyAccountId()
                    } else {
                      setWalletNotice('Aucun identifiant de paiement n’est disponible en mode démo.')
                    }
                  }}
                >
                  <ScanLine size={17} aria-hidden="true" />
                </button>
              </header>

              <main className="wallet-transfer-main">
                <section className="wallet-transfer-source" aria-label="Compte concerné">
                  <span className="wallet-transfer-source-avatar" aria-hidden="true">
                    {profilePhoto ? <img src={profilePhoto} alt="" /> : <Wallet size={20} />}
                  </span>
                  <span className="wallet-transfer-source-copy">
                    <small>
                      {walletTransactionMode === 'send'
                        ? 'Envoyer depuis'
                        : walletTransactionMode === 'deposit'
                          ? 'Recharger'
                          : 'Retirer depuis'}
                    </small>
                    <strong>Mon compte Chicago</strong>
                    <small>{account ? `Compte •••• ${account.id.slice(-4)}` : 'Compte de démonstration'}</small>
                  </span>
                  <strong className="wallet-transfer-source-balance">
                    {formatAccountAmount(walletTransactionMode === 'withdraw' ? withdrawalBalance : balance)}
                  </strong>
                </section>

                {walletTransactionMode === 'send' && (
                  <section className="account-reference-send-contacts" aria-labelledby="send-contacts-title">
                    <h2 id="send-contacts-title">Contacts favoris</h2>
                    <p>Aucun contact favori enregistré.</p>
                  </section>
                )}

                <section className="wallet-transfer-amount" aria-label="Montant">
                  <span>
                    {walletTransactionMode === 'send'
                      ? 'Montant à envoyer'
                      : walletTransactionMode === 'deposit'
                        ? 'Montant à recharger'
                        : 'Montant à retirer'}
                  </span>
                  <strong aria-live="polite">{formatAccountAmount(Number(walletAmount) || 0)}</strong>
                  <small>Crédits de démonstration · XOF</small>
                </section>

                <section className="wallet-transfer-limits" aria-label="Limites de transaction">
                  <div className="wallet-transfer-limits-heading">
                    <span>Limites de transaction</span>
                    <strong>
                      {walletTransactionMode === 'withdraw'
                        ? formatAccountAmount(withdrawalBalance)
                        : walletTransactionMode === 'send'
                          ? formatAccountAmount(balance)
                          : 'Mode démo'}
                    </strong>
                  </div>
                  <div className="wallet-transfer-limit-track" aria-hidden="true"><span /></div>
                  <small>
                    {walletTransactionMode === 'send'
                      ? 'Les transferts réels et les contacts ne sont pas disponibles.'
                      : walletTransactionMode === 'withdraw'
                        ? 'Aucun crédit de démonstration n’est retirable.'
                        : 'Les dépôts réels et paiements ne sont pas activés.'}
                  </small>
                </section>

                <section className="wallet-transfer-quick" aria-labelledby="wallet-transfer-quick-title">
                  <div className="wallet-transfer-quick-heading">
                    <h2 id="wallet-transfer-quick-title">Montants rapides</h2>
                    <span>Choisir</span>
                  </div>
                  <div className="wallet-transfer-quick-list">
                    {[
                      { amount: 1000, label: '1 000' },
                      { amount: 2500, label: '2 500' },
                      { amount: 5000, label: '5 000' },
                      { amount: 10000, label: '10 000' },
                    ].map(({ amount, label }) => (
                      <button
                        key={amount}
                        type="button"
                        aria-label={`Choisir ${formatAccountAmount(amount)}`}
                        aria-pressed={Number(walletAmount) === amount}
                        className={Number(walletAmount) === amount ? 'is-selected' : ''}
                        onClick={() => {
                          setWalletAmount(String(amount))
                          setWalletNotice('')
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </section>

                <div className="wallet-transfer-keypad" role="group" aria-label="Clavier numérique">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'backspace', '0', 'clear'].map((key) => (
                    <button
                      key={key}
                      type="button"
                      aria-label={key === 'backspace' ? 'Effacer le dernier chiffre' : key === 'clear' ? 'Effacer le montant' : key}
                      onClick={() => updateWalletAmount(key)}
                    >
                      {key === 'backspace' ? '←' : key === 'clear' ? <X size={17} aria-hidden="true" /> : key}
                    </button>
                  ))}
                </div>
              </main>

              <footer className="wallet-transfer-footer">
                <p className="wallet-transfer-disclaimer">
                  {walletTransactionMode === 'send'
                    ? 'Aucun transfert réel n’est effectué en mode démo.'
                    : 'Aucun dépôt ou retrait réel n’est traité.'}
                </p>
                {walletNotice && <p className="wallet-transfer-notice" role="status" aria-live="polite">{walletNotice}</p>}
                <button
                  type="button"
                  className="wallet-transfer-confirm"
                  onPointerDown={startWalletHold}
                  onPointerUp={endWalletHold}
                  onPointerLeave={endWalletHold}
                  onPointerCancel={endWalletHold}
                  onClick={(event) => {
                    if (event.detail === 0) submitWalletDemoAction()
                  }}
                  aria-label={`Maintenir pour ${
                    walletTransactionMode === 'send'
                      ? 'envoyer'
                      : walletTransactionMode === 'deposit'
                        ? 'recharger'
                        : 'retirer'
                  } des crédits`}
                >
                  <span aria-hidden="true" />
                  Maintenir pour {walletTransactionMode === 'send'
                    ? 'envoyer'
                    : walletTransactionMode === 'deposit'
                      ? 'recharger'
                      : 'retirer'}
                </button>
              </footer>
            </section>
          </div>
        )}

        {supportOpen && (
          <div className="fixed inset-0 z-[125] bg-black/70 flex items-center justify-center p-4">
            <form onSubmit={submitSupportTicket} className="support-modal">
              <div className="support-modal-head">
                <div><LifeBuoy size={20} /><strong>Support Chicago</strong></div>
                <button type="button" onClick={() => setSupportOpen(false)} aria-label="Fermer"><X size={18} /></button>
              </div>
              <p>Décrivez votre problème ou posez votre question. La demande sera visible dans le dashboard administrateur.</p>
              <label>Nom<input value={supportName} onChange={(event) => setSupportName(event.target.value)} placeholder={account?.name ?? 'Votre nom'} /></label>
              <label>Sujet<input value={supportSubject} onChange={(event) => setSupportSubject(event.target.value)} placeholder="Ex. Problème de solde" /></label>
              <label>Message<textarea value={supportMessage} onChange={(event) => setSupportMessage(event.target.value)} rows={5} placeholder="Expliquez votre problème…" /></label>
              <button type="submit" className="support-submit">Envoyer la demande</button>
            </form>
          </div>
        )}

        {/* ========================================================
            MODAL: NOTIFICATIONS (2 notifications)
           ======================================================== */}
        {notificationsOpen && (
          <div className="fixed inset-0 z-[120] bg-black/70 flex items-center justify-center p-4">
            <div
              className={`notification-modal w-full max-w-sm rounded-3xl p-5 shadow-2xl flex flex-col gap-3 animate-in fade-in zoom-in-95 duration-150 ${
                isDark ? 'bg-[#161928] text-white border border-white/10' : 'bg-white text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bell size={18} className="text-purple-500" />
                  <h3 className="font-black text-sm">{t('account.notifications')} ({notificationsCount})</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(false)}
                  className="w-7 h-7 rounded-full bg-slate-500/10 flex items-center justify-center text-slate-400 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="flex flex-col gap-2">
                <div
                  className={`p-3 rounded-2xl flex flex-col gap-1 ${
                    isDark ? 'bg-[#0B0D19]' : 'bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-purple-500">{t('notification.welcome')}</span>
                    <span className="text-[10px] text-slate-400">{t('notification.time5')}</span>
                  </div>
                  <p className="text-xs text-slate-300">
                    {t('notification.safe')}
                  </p>
                </div>

                <div
                  className={`p-3 rounded-2xl flex flex-col gap-1 ${
                    isDark ? 'bg-[#0B0D19]' : 'bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-amber-500">{t('notification.newChallenge')}</span>
                    <span className="text-[10px] text-slate-400">{t('notification.time20')}</span>
                  </div>
                  <p className="text-xs text-slate-300">
                    {t('notification.challengeText')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setNotificationsCount(0)
                  setNotificationsOpen(false)
                  showToast(t('notification.markedRead'))
                }}
                className="w-full py-2.5 rounded-xl font-bold text-xs bg-slate-500/20 hover:bg-slate-500/30 text-slate-300 active:scale-95 transition-all mt-1"
              >
                {t('button.markRead')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
