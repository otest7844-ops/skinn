import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { io, type Socket } from 'socket.io-client'
import {
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  CreditCard,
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
  Store,
  Swords,
  Trophy,
  User,
  UserRound,
  Wallet,
  Wrench,
  X,
} from 'lucide-react'
import { isArcadeGameId, type ArcadeGameId } from './arcade-game-ids'
import type { StandaloneGameId } from './StandaloneGame'
import type { PublicRoom } from './PublicRooms'
import ChicagoWordmark from './ChicagoWordmark'
import PublicRooms from './PublicRooms'
import { getAuthApiBaseUrl, getMultiplayerUrl } from './multiplayer-url'
import { useLocalization } from './useLocalization'
import type { Currency, MessageKey } from './localization'
import LoginScreen from './LoginScreen'
import CasinoLobby, { CasinoHeader } from './CasinoLobby'
import GameCategoryCarousel from './GameCategoryCarousel'
import { gameShelves, getGameShelfId, type GameShelfId } from './game-categories'
import PerformanceDashboard from './PerformanceDashboard'
import { useAppearanceTheme } from './AppearanceThemeContext'
import AppearanceThemeToggle from './AppearanceThemeToggle'
import BonusChestCelebration from './BonusChestCelebration'
import './BonusChestCelebration.css'
import SimpleIntro from './SimpleIntro'
import RadioPlayerButton from './RadioPlayerButton'
import { useRadioPlayer } from './RadioPlayerContext'
import OnboardingExperience, {
  ProfilePage,
  readStoredPlayerProfile,
  type OnboardingMode,
  type PlayerProfile,
} from './OnboardingExperience'

const AdminDashboard = lazy(() => import('./AdminDashboard'))
const PlayerCardReveal = lazy(() => import('./PlayerCardReveal'))
const AccountHomeDashboard = lazy(() => import('./AccountHomeDashboard'))
const AppearanceThemeSettings = lazy(() => import('./AppearanceThemeSettings'))
const SafariMascot = lazy(() => import('./SafariMascot'))
const ArcadeOnline = lazy(() => import('./ArcadeOnline'))
const StandaloneGame = lazy(() => import('./StandaloneGame'))
const TicTacToeOnline = lazy(() => import('./TicTacToeOnline'))
const MemoGame = lazy(() => import('./MemoGame'))
const WordSearchGame = lazy(() => import('./WordSearchGame'))
const ClickColorArena = lazy(() => import('./ClickColorArena'))
const DictationGame = lazy(() => import('./DictationGame'))
const TapTapeArena = lazy(() => import('./TapTapeArena'))
const ArenaRoom = lazy(() => import('./ArenaRoom'))
const HeadFootballGame = lazy(() => import('./HeadFootballGame'))
const StrikerArena = lazy(() => import('./StrikerArena'))
const SoccerArena = lazy(() => import('./SoccerArena'))
const QuizArena = lazy(() => import('./QuizArena'))
const LogoQuiz = lazy(() => import('./LogoQuiz'))

type ArenaGameId = 'tic-tac-toe' | ArcadeGameId
type Page = 'popular' | 'games' | 'trophies' | 'performance' | 'invite' | 'bonus' | 'account' | 'profile'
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

type IncomingChallenge = {
  id: string
  challengerName: string
  game: string
  stake: number
}

type ChallengeAck = { ok: boolean; error?: string; id?: string }
type AcceptedChallenge = { id: string; game: string; code: string; token: string }

type ChicagoAccount = {
  id: string
  name: string
  country: string
}

type BonusReward = { accountId: string; amountPoints: number; campaignName: string }

function GameLoadingFallback() {
  return (
    <div className="game-loading-fallback" role="status" aria-live="polite">
      <span className="game-loading-spinner" aria-hidden="true" />
      <span>Chargement du jeu…</span>
    </div>
  )
}

function IntroLoadingFallback() {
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
const APP_INTRO_DURATION_MS = 4_000
const sidebarCurrencyOptions: Array<{ value: Currency; label: MessageKey }> = [
  { value: 'XOF', label: 'currency.fcfa' },
  { value: 'USD', label: 'currency.dollar' },
  { value: 'NGN', label: 'currency.naira' },
  { value: 'EUR', label: 'currency.euro' },
  { value: 'GBP', label: 'currency.pound' },
]

function isCurrency(value: string): value is Currency {
  return sidebarCurrencyOptions.some((option) => option.value === value)
}

function isOnlineGameCountsPayload(value: unknown): value is { counts: Record<string, number> } {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !('counts' in value)) return false
  const counts = value.counts
  return typeof counts === 'object' && counts !== null && !Array.isArray(counts)
    && Object.values(counts).every((count) => (
      typeof count === 'number' && Number.isSafeInteger(count) && count >= 0
    ))
}

// List only distinct, playable games so each game appears once in the platform.
const allGames = [
  {
    id: 'kiko-quest',
    title: 'Kiko Quest',
    image: '/images/game-dragon.svg',
    type: 'arcade' as const,
    arcadeGameId: 'kiko-quest' as ArcadeGameId,
  },
  {
    id: 'memo-5x5',
    title: 'Mémo 5×5',
    image: '/images/memo-5x5.jpg',
    type: 'memo' as const,
    arcadeGameId: undefined as ArcadeGameId | undefined,
  },
  {
    id: 'click-color',
    title: 'Clique Couleur',
    image: '/images/game-card-colors.jpg',
    type: 'arcade' as const,
  },
  {
    id: 'word-search',
    title: 'Chasse aux mots',
    image: '/images/game-word-search-glow.webp',
    type: 'wordsearch' as const,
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
  },
  {
    id: 'cube-2x2-chrono',
    title: 'Cube 2×2 Chrono',
    image: '/images/game-cube-2x2-color.webp',
    type: 'arcade' as const,
    arcadeGameId: 'cube-2x2-chrono' as ArcadeGameId,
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

export default function App() {
  const { t, gameTitle, formatAmount, formatAccountAmount, currency, setCurrency } = useLocalization()
  const { appearanceTheme, setAppearanceTheme } = useAppearanceTheme()
  const { play: playRadio } = useRadioPlayer()

  const [appSession, setAppSession] = useState(() => window.localStorage.getItem('chicago-app-session'))
  const [showIntro, setShowIntro] = useState(() => Boolean(window.localStorage.getItem('chicago-app-session')))
  const [appStylesResult, setAppStylesResult] = useState<{ session: string; ok: boolean } | null>(null)
  const [adminSession, setAdminSession] = useState<string | null>(null)
  const [newPlayerCardName, setNewPlayerCardName] = useState<string | null>(null)
  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false)
  const [maintenanceAdminAccess, setMaintenanceAdminAccess] = useState(false)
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
  const [selectedGameShelf, setSelectedGameShelf] = useState<GameShelfId | null>(null)
  const [gameOnlineCounts, setGameOnlineCounts] = useState<Record<string, number>>({})
  const [gameOnlineCountsStatus, setGameOnlineCountsStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const onlineCountsErrorLogged = useRef(false)
  const [accountView, setAccountView] = useState<'home' | 'cards' | 'settings'>('home')
  const [account, setAccount] = useState<ChicagoAccount | null>(null)
  const [sidebarCompact, setSidebarCompact] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [playerProfile, setPlayerProfile] = useState(readStoredPlayerProfile)
  const [profilePhoto, setProfilePhoto] = useState(() => (
    playerProfile?.avatar ?? window.localStorage.getItem(PROFILE_PHOTO_STORAGE_KEY)
  ))
  const [onboardingMode, setOnboardingMode] = useState<OnboardingMode | null>(() => (
    window.localStorage.getItem('chicago-onboarding-complete') === 'true' ? null : 'first-run'
  ))
  const [profileSaveError, setProfileSaveError] = useState('')
  const profileDisplayName = playerProfile?.nickname || account?.name || 'Votre compte Chicago'
  useEffect(() => {
    if (!sidebarOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSidebarOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [sidebarOpen])

  useEffect(() => {
    if (!appSession) return

    let active = true
    let introTimer: number | null = null
    const introStartedAt = performance.now()
    const styles = [
      import('./DesktopLayout.css'),
      import('./AppDesignThemes.css'),
      import('./CloudbetTheme.css'),
    ]
    void Promise.all(styles).then(() => {
      if (active) {
        setAppStylesResult({ session: appSession, ok: true })
        const remainingIntroTime = Math.max(0, APP_INTRO_DURATION_MS - (performance.now() - introStartedAt))
        introTimer = window.setTimeout(() => {
          if (!active) return
          setShowIntro(false)
          playRadio()
        }, remainingIntroTime)
      }
    }).catch((error: unknown) => {
      console.error('Unable to load authenticated app styles:', error)
      if (active) setAppStylesResult({ session: appSession, ok: false })
    })

    return () => {
      active = false
      if (introTimer !== null) window.clearTimeout(introTimer)
    }
  }, [appSession, playRadio])

  // Balance and Wallet state
  const [balance, setBalance] = useState(() => {
    const saved = Number(window.localStorage.getItem('chicago-demo-balance'))
    return Number.isFinite(saved) && saved > 0 ? saved : 10_000
  })
  const [walletTransactionMode, setWalletTransactionMode] = useState<'deposit' | 'withdraw' | 'send' | null>(null)
  const [walletAmount, setWalletAmount] = useState('1500')
  const [walletNotice, setWalletNotice] = useState('')
  const [accountAnimationTrigger, setAccountAnimationTrigger] = useState(0)
  const walletCloseButtonRef = useRef<HTMLButtonElement>(null)
  const walletOriginRef = useRef<HTMLElement | null>(null)
  const walletHoldTimeoutRef = useRef<number | null>(null)
  const [toolMenuOpen, setToolMenuOpen] = useState(false)
  const [bonusBalance, setBonusBalance] = useState<{ accountId: string | null; value: number }>({ accountId: null, value: 0 })
  const [bonusReward, setBonusReward] = useState<BonusReward | null>(null)
  const [bonusLoadError, setBonusLoadError] = useState('')
  const dismissBonusReward = useCallback(() => setBonusReward(null), [])
  const [wheelRotation, setWheelRotation] = useState(0)
  const [wheelSpinning, setWheelSpinning] = useState(false)
  const [wheelPrize, setWheelPrize] = useState<number | null>(null)
  const withdrawalBalance = 0

  // Notifications state
  const [notificationsOpen, setNotificationsOpen] = useState(false)

  // Playable Games
  const [activeArcadeGame, setActiveArcadeGame] = useState<ArenaGameId | null>(null)
  const [activeStandaloneGame, setActiveStandaloneGame] = useState<{
    game: StandaloneGameId
    title: string
  } | null>(null)
  const [activeMemo, setActiveMemo] = useState(false)
  const [activeClickColor, setActiveClickColor] = useState(false)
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
  const [incomingChallenges, setIncomingChallenges] = useState<IncomingChallenge[]>([])
  const [sendingChallenge, setSendingChallenge] = useState(false)
  const [respondingChallengeId, setRespondingChallengeId] = useState<string | null>(null)
  const [invitePlayer, setInvitePlayer] = useState('')
  const [selectedInviteGame, setSelectedInviteGame] = useState('quantum-duel')
  const challengeSocketRef = useRef<Socket | null>(null)
  const launchGameRef = useRef<((game: typeof allGames[number] & { standaloneGameId?: StandaloneGameId }) => void) | null>(null)
  const showToastRef = useRef<(message: string) => void>(() => undefined)
  const notificationsCount = incomingChallenges.length
  const accountId = account?.id
  const catalogShelves = useMemo(
    () => gameShelves
      .filter((shelf) => selectedGameShelf === null || shelf.id === selectedGameShelf)
      .map((shelf) => ({
        ...shelf,
        games: allGames.filter((game) => getGameShelfId(game.id) === shelf.id),
      }))
      .filter((shelf) => shelf.games.length > 0),
    [selectedGameShelf],
  )
  const selectedShelf = gameShelves.find((shelf) => shelf.id === selectedGameShelf)
  const visibleGameCount = catalogShelves.reduce((total, shelf) => total + shelf.games.length, 0)

  useEffect(() => {
    if (page !== 'popular' && page !== 'games') return

    let active = true

    const loadOnlineCounts = async () => {
      try {
        const response = await fetch(`${getMultiplayerUrl()}/api/arcade/online`, { cache: 'no-store' })
        if (!response.ok) throw new Error(`Online game counts returned HTTP ${response.status}.`)
        const payload: unknown = await response.json()
        if (!isOnlineGameCountsPayload(payload)) throw new Error('Online game counts response is invalid.')
        if (!active) return
        setGameOnlineCounts(payload.counts)
        setGameOnlineCountsStatus('ready')
        onlineCountsErrorLogged.current = false
      } catch (error) {
        if (!active) return
        setGameOnlineCounts({})
        setGameOnlineCountsStatus('unavailable')
        if (!onlineCountsErrorLogged.current) {
          console.error('Unable to load online game counts:', error)
          onlineCountsErrorLogged.current = true
        }
      }
    }

    void loadOnlineCounts()
    const timer = window.setInterval(() => { void loadOnlineCounts() }, 15_000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [page])

  // Toast notification
  const [toast, setToast] = useState<string | null>(null)

  function openAccount() {
    setAccountAnimationTrigger((trigger) => trigger + 1)
    setAccountView('home')
    setPage('account')
  }

  function openAccountSettings() {
    setAccountView('settings')
    setPage('account')
  }

  async function savePlayerProfile(profile: PlayerProfile) {
    setProfileSaveError('')
    try {
      if (account) {
        const response = await fetch(`${getAuthApiBaseUrl()}/api/auth/profile`, {
          method: 'PUT',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(profile),
        })
        const payload: unknown = await response.json().catch(() => null)
        if (!response.ok) {
          throw new Error(typeof payload === 'object' && payload !== null && 'error' in payload
            && typeof payload.error === 'string'
            ? payload.error
            : 'Le serveur n’a pas pu enregistrer le profil.')
        }
      }
      window.localStorage.setItem('chicago-player-profile', JSON.stringify(profile))
      window.localStorage.setItem(PROFILE_PHOTO_STORAGE_KEY, profile.avatar)
      window.localStorage.setItem('chicago-onboarding-complete', 'true')
      setPlayerProfile(profile)
      setProfilePhoto(profile.avatar)
      setOnboardingMode(null)
    } catch (error) {
      console.error('Unable to save the Chicago player profile:', error)
      setProfileSaveError(error instanceof Error
        ? error.message
        : 'Le profil n’a pas pu être enregistré. Vérifie ta connexion puis réessaie.')
      throw error
    }
  }

  function reopenOnboarding(mode: OnboardingMode) {
    setProfileSaveError('')
    setOnboardingMode(mode)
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

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 2800)
  }, [])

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
      setBonusBalance((current) => ({
        accountId: accountId ?? null,
        value: (current.accountId === accountId ? current.value : 0) + prize,
      }))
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
  }, [])

  // Update HTML body attribute on theme change
  useEffect(() => {
    document.body.setAttribute('data-theme', appearanceTheme)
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
  }, [page, accountView, appSession, appStylesResult?.session, appStylesResult?.ok])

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
    if (!accountId) return

    const currentAccountId = accountId
    let active = true
    const controller = new AbortController()
    const socket = io(getMultiplayerUrl(), { withCredentials: true })

    async function refreshBonusBalance() {
      try {
        const response = await fetch(`${getAuthApiBaseUrl()}/api/auth/bonuses`, {
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
        })
        const payload: unknown = await response.json().catch(() => null)
        if (!response.ok) {
          throw new Error(typeof payload === 'object' && payload !== null && 'error' in payload
            && typeof payload.error === 'string'
            ? payload.error
            : 'Impossible de charger le solde bonus.')
        }
        if (typeof payload !== 'object' || payload === null || !('balancePoints' in payload)
          || typeof payload.balancePoints !== 'number' || !Number.isSafeInteger(payload.balancePoints)) {
          throw new Error('Le serveur a renvoyé un solde bonus invalide.')
        }
        if (active) {
          setBonusBalance({ accountId: currentAccountId, value: payload.balancePoints })
          setBonusLoadError('')
        }
      } catch (error) {
        if (active && !controller.signal.aborted) {
          console.error('Unable to load the account bonus balance:', error)
          setBonusLoadError(error instanceof Error ? error.message : 'Impossible de charger le solde bonus.')
        }
      }
    }

    socket.on('bonus:awarded', (payload: unknown) => {
      if (typeof payload !== 'object' || payload === null || !('amountPoints' in payload)
        || typeof payload.amountPoints !== 'number' || !Number.isSafeInteger(payload.amountPoints)
        || !('balancePoints' in payload) || typeof payload.balancePoints !== 'number'
        || !Number.isSafeInteger(payload.balancePoints)
        || !('campaignName' in payload) || typeof payload.campaignName !== 'string') {
        console.error('The server sent an invalid bonus award notification.')
        void refreshBonusBalance()
        return
      }
      setBonusBalance({ accountId: currentAccountId, value: payload.balancePoints })
      setBonusLoadError('')
      setBonusReward({ accountId: currentAccountId, amountPoints: payload.amountPoints, campaignName: payload.campaignName })
    })
    socket.on('connect', () => void refreshBonusBalance())

    void refreshBonusBalance()
    return () => {
      active = false
      controller.abort()
      socket.disconnect()
    }
  }, [accountId])

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    const socket = io(getMultiplayerUrl(), { withCredentials: true })

    async function refreshMaintenanceStatus() {
      try {
        const response = await fetch(`${getMultiplayerUrl()}/api/site/status`, {
          cache: 'no-store',
          signal: controller.signal,
        })
        if (!response.ok) throw new Error(`Maintenance status request failed (${response.status}).`)
        const status: unknown = await response.json()
        if (typeof status !== 'object' || status === null || !('maintenanceEnabled' in status)
          || typeof status.maintenanceEnabled !== 'boolean') {
          throw new Error('The server returned an invalid maintenance status.')
        }
        if (active) setMaintenanceEnabled(status.maintenanceEnabled)
      } catch (error) {
        if (active && !controller.signal.aborted) {
          console.warn('Unable to load site maintenance status:', error)
        }
      }
    }

    socket.on('site:maintenance', (status: unknown) => {
      if (typeof status === 'object' && status !== null && 'enabled' in status && typeof status.enabled === 'boolean') {
        setMaintenanceEnabled(status.enabled)
      }
    })
    void refreshMaintenanceStatus()
    const interval = window.setInterval(() => void refreshMaintenanceStatus(), 30_000)

    return () => {
      active = false
      controller.abort()
      window.clearInterval(interval)
      socket.disconnect()
    }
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
    const targetName = invitePlayer.trim()
    if (!targetName) {
      showToast('Entrez le pseudo du joueur à défier.')
      return
    }
    const socket = challengeSocketRef.current
    if (!socket?.connected) {
      showToast('La connexion au serveur de jeu est indisponible. Réessayez dans un instant.')
      return
    }

    const noStake = ['kiko-quest', 'cube-2x2-chrono'].includes(selectedInviteGame)
    const stake = noStake ? 0 : 500
    if (!Number.isSafeInteger(stake) || stake < 0 || stake > 1_000_000) {
      showToast('La mise doit être un nombre entier positif.')
      return
    }
    const game = selectedInviteGame === 'quantum-duel' ? 'tic-tac-toe' : selectedInviteGame
    setSendingChallenge(true)
    socket.timeout(5000).emit(
      'arena:challenge:send',
      { targetName, game, stake },
      (error: Error | null, response: ChallengeAck) => {
        setSendingChallenge(false)
        if (error) {
          showToast('Le serveur ne répond pas. Réessayez.')
          return
        }
        if (!response?.ok) {
          showToast(response?.error ?? 'Impossible d’envoyer le défi.')
          return
        }
        setInvitePlayer('')
        showToast(`Défi envoyé à ${targetName}.`)
      },
    )
  }

  // Launch a game
  const handleLaunchGame = useCallback((game: typeof allGames[number] & { standaloneGameId?: StandaloneGameId }) => {
    setPublicRoomJoin(null)
    void fetch(`${getMultiplayerUrl()}/api/play/activity`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ game: game.title }),
    }).catch(() => undefined)
    if (game.id === 'click-color') {
      setActiveClickColor(true)
      return
    }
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
  }, [gameTitle, showToast])

  function joinPublicRoom(room: PublicRoom) {
    setPublicRoomJoin(room)
    if (room.game === 'tic-tac-toe') {
      setActiveArcadeGame('tic-tac-toe')
    } else if (room.game === 'quiz-arena') {
      setActiveQuizArena(true)
    } else if (room.game === 'logo-quiz') {
      setActiveLogoQuiz(true)
    } else if (isArcadeGameId(room.game)) {
      setActiveArcadeGame(room.game)
    } else if (room.game === 'football-19') {
      setActiveFootball19(true)
    } else if (room.game === 'memo-5x5') {
      setActiveMemo(true)
    } else if (room.game === 'click-color') {
      setActiveClickColor(true)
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

  useEffect(() => {
    launchGameRef.current = handleLaunchGame
    showToastRef.current = showToast
  }, [handleLaunchGame, showToast])

  useEffect(() => {
    if (!accountId || !appSession || showIntro || newPlayerCardName || adminSession || maintenanceEnabled) return
    const socket = io(getMultiplayerUrl(), { withCredentials: true })
    challengeSocketRef.current = socket

    socket.on('arena:challenge:incoming', (challenge: IncomingChallenge) => {
      setIncomingChallenges((current) => current.some((item) => item.id === challenge.id)
        ? current
        : [challenge, ...current])
      setNotificationsOpen(true)
      showToastRef.current(`${challenge.challengerName} vous défie en duel.`)
    })

    socket.on('arena:challenge:status', ({ id, status }: { id: string; status: string }) => {
      setIncomingChallenges((current) => current.filter((challenge) => challenge.id !== id))
      setRespondingChallengeId((current) => current === id ? null : current)
      if (status === 'declined' || status === 'expired') setNotificationsOpen(false)
      if (status === 'declined') showToastRef.current('Le défi a été refusé.')
      if (status === 'expired') showToastRef.current('Le défi a expiré ou un joueur n’est plus disponible.')
    })

    socket.on('arena:challenge:accepted', (challenge: AcceptedChallenge) => {
      const lobbyGame = allGames.find((game) =>
        (game.id === 'quantum-duel' ? 'tic-tac-toe' : game.id) === challenge.game)
      if (!lobbyGame) {
        showToastRef.current('Le jeu de ce défi n’est plus disponible.')
        return
      }

      const storageKey = challenge.game === 'tic-tac-toe'
        ? 'tic-tac-toe-online-room'
        : `arena-room-${challenge.game}`
      try {
        window.sessionStorage.setItem(storageKey, JSON.stringify({
          code: challenge.code,
          token: challenge.token,
        }))
      } catch (error) {
        console.error('Unable to save the private challenge room:', error)
        showToastRef.current('Impossible d’ouvrir le salon privé sur cet appareil.')
        return
      }

      setIncomingChallenges((current) => current.filter((item) => item.id !== challenge.id))
      setNotificationsOpen(false)
      launchGameRef.current?.(lobbyGame)
    })

    return () => {
      socket.disconnect()
      if (challengeSocketRef.current === socket) challengeSocketRef.current = null
    }
  }, [accountId, adminSession, appSession, maintenanceEnabled, newPlayerCardName, showIntro])

  function respondToChallenge(challenge: IncomingChallenge, decision: 'accept' | 'decline') {
    const socket = challengeSocketRef.current
    if (!socket?.connected) {
      showToast('La connexion au serveur de jeu est indisponible. Réessayez.')
      return
    }
    if (respondingChallengeId === challenge.id) return
    setRespondingChallengeId(challenge.id)
    socket.timeout(5000).emit(
      'arena:challenge:respond',
      { id: challenge.id, decision },
      (error: Error | null, response: ChallengeAck) => {
        setRespondingChallengeId(null)
        if (error) {
          showToast('Le serveur ne répond pas. Réessayez.')
        } else if (!response?.ok) {
          showToast(response?.error ?? 'Impossible de répondre au défi.')
        }
      },
    )
  }

  function renderChallengeNotifications() {
    if (!notificationsOpen) return null
    return (
      <div className="fixed inset-0 z-[120] bg-black/70 flex items-center justify-center p-4">
        <div
          className={`notification-modal w-full max-w-sm rounded-3xl p-5 shadow-2xl flex flex-col gap-3 animate-in fade-in zoom-in-95 duration-150 ${
            isDark ? 'bg-[#161928] text-white border border-white/10' : 'bg-white text-slate-900'
          }`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="challenge-notifications-title"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell size={18} className="text-purple-500" />
              <h3 id="challenge-notifications-title" className="font-black text-sm">
                Défis reçus ({notificationsCount})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setNotificationsOpen(false)}
              aria-label="Fermer les notifications"
              className="w-7 h-7 rounded-full bg-slate-500/10 flex items-center justify-center text-slate-400 hover:text-white"
            >
              <X size={16} />
            </button>
          </div>

          <div className="flex flex-col gap-2" aria-live="polite">
            {incomingChallenges.length === 0 && (
              <p className="notification-empty">Aucun défi en attente.</p>
            )}
            {incomingChallenges.map((challenge) => {
              const lobbyGame = allGames.find((game) =>
                (game.id === 'quantum-duel' ? 'tic-tac-toe' : game.id) === challenge.game)
              const title = lobbyGame
                ? gameTitle(lobbyGame.id, lobbyGame.title)
                : challenge.game
              return (
                <div className="challenge-notification" key={challenge.id}>
                  <div className="challenge-notification-copy">
                    <strong>{challenge.challengerName} vous défie</strong>
                    <span>{title} · {challenge.stake === 0 ? 'Sans mise' : `${challenge.stake} XOF`}</span>
                  </div>
                  <div className="challenge-notification-actions">
                    <button
                      type="button"
                      className="challenge-accept"
                      disabled={respondingChallengeId === challenge.id}
                      onClick={() => respondToChallenge(challenge, 'accept')}
                    >
                      {t('button.accept')}
                    </button>
                    <button
                      type="button"
                      className="challenge-decline"
                      disabled={respondingChallengeId === challenge.id}
                      onClick={() => respondToChallenge(challenge, 'decline')}
                    >
                      {t('button.decline')}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  if (adminSession) {
    return (
      <Suspense fallback={<IntroLoadingFallback />}>
        <AdminDashboard adminToken={adminSession} games={allGames} onLogout={() => {
          void fetch(`${getMultiplayerUrl()}/api/admin/logout`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminSession}` },
          }).then((response) => {
            if (!response.ok && response.status !== 401) throw new Error('La session administrateur n’a pas pu être révoquée.')
          }).catch((error: unknown) => {
            console.error('Unable to revoke the admin session:', error)
          })
          window.localStorage.removeItem('chicago-app-session')
          window.sessionStorage.removeItem('chicago-app-session')
          setAdminSession(null)
          setAppSession(null)
          setMaintenanceAdminAccess(false)
        }} />
      </Suspense>
    )
  }

  if (maintenanceEnabled && (!maintenanceAdminAccess || Boolean(appSession))) {
    return (
      <main className="maintenance-screen">
        <div className="maintenance-card">
          <span className="maintenance-icon"><Wrench size={28} /></span>
          <span className="maintenance-eyebrow">CHICAGO ARCADE</span>
          <h1>Site en réparation</h1>
          <p>Nous effectuons quelques améliorations. Veuillez patienter et réessayer un peu plus tard.</p>
          <button type="button" onClick={() => window.location.reload()}>Réessayer</button>
          <button type="button" className="maintenance-admin-access" onClick={() => {
            window.localStorage.removeItem('chicago-app-session')
            window.sessionStorage.removeItem('chicago-app-session')
            setAppSession(null)
            setMaintenanceAdminAccess(true)
            setShowIntro(false)
          }}>
            Accès administration
          </button>
        </div>
      </main>
    )
  }

  if (appStylesResult?.session === appSession && !appStylesResult.ok) {
    return (
      <main
        role="alert"
        style={{ minHeight: '100dvh', display: 'grid', placeContent: 'center', gap: 12, padding: 24, color: '#fff' }}
      >
        <p>Impossible de charger l’interface. Vérifie ta connexion puis réessaie.</p>
        <button type="button" onClick={() => window.location.reload()}>Recharger</button>
      </main>
    )
  }

  if (showIntro || (appSession && appStylesResult?.session !== appSession)) {
    return (
      <SimpleIntro durationMs={APP_INTRO_DURATION_MS} />
    )
  }

  if (newPlayerCardName) {
    return (
      <Suspense fallback={<IntroLoadingFallback />}>
        <PlayerCardReveal playerName={newPlayerCardName} onDone={() => setNewPlayerCardName(null)} />
      </Suspense>
    )
  }

  if (!appSession) {
    return (
      <>
        <RadioPlayerButton className="radio-player-floating" />
        <LoginScreen
          onUserLogin={(name, id) => {
            const session = `${id}:${name}`
            window.localStorage.setItem('chicago-app-session', session)
            window.localStorage.setItem('chicago-app-user-name', name)
            setAppStylesResult(null)
            setShowIntro(true)
            setAppSession(session)
          }}
          onAccountCreated={(name, id) => {
            const session = `${id}:${name}`
            window.localStorage.setItem('chicago-app-session', session)
            window.localStorage.setItem('chicago-app-user-name', name)
            setAppStylesResult(null)
            setShowIntro(true)
            setAppSession(session)
            setNewPlayerCardName(name)
          }}
          onAdminLogin={(token) => {
            setAdminSession(token)
          }}
        />
      </>
    )
  }

  if (onboardingMode && appSession && appStylesResult?.session === appSession && appStylesResult.ok) {
    return (
      <OnboardingExperience
        mode={onboardingMode}
        initialProfile={playerProfile}
        saveError={profileSaveError}
        onComplete={savePlayerProfile}
        onClose={() => setOnboardingMode(null)}
      />
    )
  }

  if (activeStandaloneGame) {
    return (
      <>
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
        {renderChallengeNotifications()}
      </>
    )
  }

  function renderActiveGameHeader(onClose: () => void) {
    const closeGame = () => {
      onClose()
      setPublicRoomJoin(null)
    }

    return (
      <>
        <CasinoHeader
          page={page}
          onNavigate={(targetPage) => {
            closeGame()
            if (targetPage === 'account') openAccount()
            else setPage(targetPage)
          }}
          onTopUp={() => {
            closeGame()
            openWalletTransaction('deposit')
          }}
          onNotifications={() => setNotificationsOpen(true)}
          notificationsCount={notificationsCount}
          balance={balance}
          showMobileNav={false}
          showNavigation={false}
        />
        {renderChallengeNotifications()}
      </>
    )
  }

  if (activeMemo) {
    return (
      <>
        {renderActiveGameHeader(() => { setActiveMemo(false); setPublicRoomJoin(null) })}
        <Suspense fallback={<GameLoadingFallback />}>
          <ArenaRoom
            game="memo-5x5"
            title="MÃ©mo 5Ã—5"
            publicJoin={publicRoomJoin}
            onWalletBalance={updateDemoBalance}
            profileImage={profilePhoto}
            onClose={() => { setActiveMemo(false); setPublicRoomJoin(null) }}
            renderGame={({ room, local, onClose, onAction }) => (
              <MemoGame room={room} local={local} onAction={onAction} onClose={onClose} />
            )}
          />
        </Suspense>
      </>
    )
  }

  if (activeClickColor) {
    return (
      <>
        {renderActiveGameHeader(() => { setActiveClickColor(false); setPublicRoomJoin(null) })}
        <Suspense fallback={<GameLoadingFallback />}>
          <ArenaRoom
            game="click-color"
            title="Clique Couleur"
            publicJoin={publicRoomJoin}
            onWalletBalance={updateDemoBalance}
            profileImage={profilePhoto}
            onClose={() => { setActiveClickColor(false); setPublicRoomJoin(null) }}
            renderGame={({ room, solo, onClose, onAction }) => (
              <ClickColorArena room={room} solo={solo === true} onClose={onClose} onAction={onAction} />
            )}
          />
        </Suspense>
      </>
    )
  }

  if (activeQuizArena) {
    return (
      <>
        {renderActiveGameHeader(() => { setActiveQuizArena(false); setPublicRoomJoin(null) })}
        <ArenaRoom
          game="quiz-arena"
          title="Quiz ArÃ¨ne"
          publicJoin={publicRoomJoin}
          onWalletBalance={updateDemoBalance}
          profileImage={profilePhoto}
          onClose={() => { setActiveQuizArena(false); setPublicRoomJoin(null) }}
          renderGame={({ room, onClose, onAction }) => (
            <QuizArena room={room} onClose={onClose} onAction={onAction} />
          )}
        />
      </>
    )
  }

  if (activeLogoQuiz) {
    return (
      <>
        {renderActiveGameHeader(() => { setActiveLogoQuiz(false); setPublicRoomJoin(null) })}
        <Suspense fallback={<GameLoadingFallback />}>
          <ArenaRoom
            game="logo-quiz"
            title="Quiz des logos"
            publicJoin={publicRoomJoin}
            onWalletBalance={updateDemoBalance}
            profileImage={profilePhoto}
            onClose={() => { setActiveLogoQuiz(false); setPublicRoomJoin(null) }}
            renderGame={({ room, onClose, onAction }) => (
              <LogoQuiz room={room} onClose={onClose} onAction={onAction} />
            )}
          />
        </Suspense>
      </>
    )
  }

  if (activeWordSearch) {
    return (
      <>
        {renderActiveGameHeader(() => { setActiveWordSearch(false); setPublicRoomJoin(null) })}
        <Suspense fallback={<GameLoadingFallback />}>
          <ArenaRoom
            game="word-search"
            title="Chasse aux mots"
            publicJoin={publicRoomJoin}
            onWalletBalance={updateDemoBalance}
            profileImage={profilePhoto}
            onClose={() => { setActiveWordSearch(false); setPublicRoomJoin(null) }}
            renderGame={({ room, local, onClose, onAction }) => (
              <WordSearchGame room={room} local={local} onAction={onAction} onClose={onClose} />
            )}
          />
        </Suspense>
      </>
    )
  }

  if (activeDictation) {
    return (
      <>
        {renderActiveGameHeader(() => { setActiveDictation(false); setPublicRoomJoin(null) })}
        <Suspense fallback={<GameLoadingFallback />}>
          <ArenaRoom
            game="dictation-duel"
            title="DictÃ©e Ã‰clair"
            publicJoin={publicRoomJoin}
            onWalletBalance={updateDemoBalance}
            profileImage={profilePhoto}
            onClose={() => { setActiveDictation(false); setPublicRoomJoin(null) }}
            renderGame={({ room, onClose, onAction }) => (
              <DictationGame room={room} onAction={onAction} onClose={onClose} />
            )}
          />
        </Suspense>
      </>
    )
  }

  if (activeFootball19) {
    return (
      <>
        {renderActiveGameHeader(() => { setActiveFootball19(false); setPublicRoomJoin(null) })}
        <Suspense fallback={<GameLoadingFallback />}>
          <ArenaRoom
            game="football-19"
            title="Football 19"
            publicJoin={publicRoomJoin}
            onWalletBalance={updateDemoBalance}
            profileImage={profilePhoto}
            onClose={() => { setActiveFootball19(false); setPublicRoomJoin(null) }}
            renderGame={({ room, onClose, onAction }) => (
              <SoccerArena room={room} onAction={onAction} onClose={onClose} />
            )}
          />
        </Suspense>
      </>
    )
  }

  if (activeHeadFootball) {
    return (
      <>
        {renderActiveGameHeader(() => { setActiveHeadFootball(false); setPublicRoomJoin(null) })}
        <Suspense fallback={<GameLoadingFallback />}>
          <ArenaRoom
            game="head-football"
            title="Head Football"
            publicJoin={publicRoomJoin}
            onWalletBalance={updateDemoBalance}
            profileImage={profilePhoto}
            onClose={() => { setActiveHeadFootball(false); setPublicRoomJoin(null) }}
            renderGame={({ room, local, onAction }) => (
              <HeadFootballGame room={room} local={local} onAction={onAction} />
            )}
          />
        </Suspense>
      </>
    )
  }

  if (activeStriker3D) {
    return (
      <>
        {renderActiveGameHeader(() => { setActiveStriker3D(false); setPublicRoomJoin(null) })}
        <Suspense fallback={<GameLoadingFallback />}>
          <ArenaRoom
            game="striker-3d"
            title="Striker 3D"
            publicJoin={publicRoomJoin}
            onWalletBalance={updateDemoBalance}
            profileImage={profilePhoto}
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
      </>
    )
  }

  // If TapTape Arena is open
  if (activeTapTape) {
    return (
      <>
        {renderActiveGameHeader(() => { setActiveTapTape(false); setPublicRoomJoin(null) })}
        <Suspense fallback={<GameLoadingFallback />}>
          <ArenaRoom
            game="tap-tape-arena"
            title="Tape-Tape Arena"
            publicJoin={publicRoomJoin}
            onWalletBalance={updateDemoBalance}
            profileImage={profilePhoto}
            onClose={() => { setActiveTapTape(false); setPublicRoomJoin(null) }}
            renderGame={({ room, onClose, onAction }) => (
              <TapTapeArena onClose={onClose} room={room} onAction={onAction} />
            )}
          />
        </Suspense>
      </>
    )
  }

  // If an Arcade duel game is open
  if (activeArcadeGame) {
    if (activeArcadeGame === 'tic-tac-toe') {
      return (
        <Suspense fallback={<GameLoadingFallback />}>
          <TicTacToeOnline
            publicJoin={publicRoomJoin}
            profileName={profileDisplayName}
            profileImage={profilePhoto}
            onClose={() => { setActiveArcadeGame(null); setPublicRoomJoin(null) }}
          />
        </Suspense>
      )
    }
    return (
      <>
        {renderActiveGameHeader(() => { setActiveArcadeGame(null); setPublicRoomJoin(null) })}
        <Suspense fallback={<GameLoadingFallback />}>
          <ArcadeOnline
            game={activeArcadeGame}
            publicJoin={publicRoomJoin}
            onWalletBalance={updateDemoBalance}
            profileName={profileDisplayName}
            profileImage={profilePhoto}
            onClose={() => { setActiveArcadeGame(null); setPublicRoomJoin(null) }}
          />
        </Suspense>
      </>
    )
  }

  const desktopNavigation: Array<{ page: Page; label: string; icon: typeof Home }> = [
    { page: 'popular', label: t('nav.home'), icon: Home },
    { page: 'trophies', label: t('nav.trophies'), icon: Trophy },
    { page: 'performance', label: t('nav.performance'), icon: Trophy },
    { page: 'invite', label: t('nav.invite'), icon: Plus },
    { page: 'bonus', label: t('nav.bonus'), icon: Sparkles },
  ]
  return (
    <>
    <div
      className={`chicago-world desktop-app-shell casino-platform is-caveboy-app app-layout-${appThemes.indexOf(theme)} ${sidebarCompact ? 'is-sidebar-compact' : ''} ${sidebarOpen ? 'is-mobile-sidebar-open' : ''} ${page === 'popular' ? 'is-caveboy-home is-cloudbet-home' : ''} ${page === 'account' ? 'is-wallet-account' : ''} ${page === 'performance' || page === 'invite' || page === 'profile' ? 'is-compact-casino-page' : ''} relative isolate min-h-screen w-full transition-colors duration-200 overflow-x-clip bg-[#0b0813] text-[#f5f3ff]`}
    >
      {/* Toast Popup */}
      {toast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-full text-xs font-semibold shadow-xl bg-purple-600 text-white animate-bounce">
          {toast}
        </div>
      )}

      <aside
        id="chicago-primary-navigation"
        className={`desktop-sidebar ${sidebarCompact ? 'is-compact' : ''} ${sidebarOpen ? 'is-mobile-open' : ''}`}
        aria-label={t('sidebar.mainMenu')}
      >
        <button
          type="button"
          className="desktop-sidebar-brand"
          onClick={() => { setPage('popular'); setSidebarOpen(false) }}
          aria-label="Accueil Chicago"
        >
          <ChicagoWordmark className="desktop-brand-mark" />
          <span className="desktop-brand-copy"><small>CHICAGO</small></span>
        </button>
        <div className="desktop-sidebar-label">{t('sidebar.mainMenu')}</div>
        <nav className="desktop-sidebar-nav desktop-sidebar-nav-main" aria-label={t('sidebar.mainMenu')}>
          {desktopNavigation.map(({ page: targetPage, label, icon: Icon }) => (
            <button
              type="button"
              key={`${targetPage}-${label}`}
              onClick={() => { setPage(targetPage); setSidebarOpen(false) }}
              className={`desktop-sidebar-link ${page === targetPage ? 'is-active' : ''}`}
              title={sidebarCompact && !sidebarOpen ? label : undefined}
              aria-current={page === targetPage ? 'page' : undefined}
            >
              <Icon size={19} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="desktop-sidebar-label desktop-sidebar-account-label">{t('account.title')}</div>
        <nav className="desktop-sidebar-nav desktop-sidebar-nav-account" aria-label={t('account.title')}>
          <button
            type="button"
            className={`desktop-sidebar-link ${page === 'account' && accountView !== 'settings' ? 'is-active' : ''}`}
            onClick={() => { openAccount(); setSidebarOpen(false) }}
            title={sidebarCompact && !sidebarOpen ? t('nav.account') : undefined}
            aria-current={page === 'account' && accountView !== 'settings' ? 'page' : undefined}
          >
            <User size={19} aria-hidden="true" />
            <span>{t('nav.account')}</span>
          </button>
          <button
            type="button"
            className={`desktop-sidebar-link ${page === 'account' && accountView === 'settings' ? 'is-active' : ''}`}
            onClick={() => { openAccountSettings(); setSidebarOpen(false) }}
            title={sidebarCompact && !sidebarOpen ? t('sidebar.settings') : undefined}
            aria-current={page === 'account' && accountView === 'settings' ? 'page' : undefined}
          >
            <Settings size={19} aria-hidden="true" />
            <span>{t('sidebar.settings')}</span>
          </button>
          <button
            type="button"
            className={`desktop-sidebar-link ${page === 'profile' ? 'is-active' : ''}`}
            onClick={() => { setPage('profile'); setSidebarOpen(false) }}
            title={sidebarCompact && !sidebarOpen ? 'Profil' : undefined}
            aria-current={page === 'profile' ? 'page' : undefined}
          >
            <UserRound size={19} aria-hidden="true" />
            <span>Profil</span>
          </button>
          <button
            type="button"
            className="desktop-sidebar-link"
            onClick={() => { setNotificationsOpen(true); setSidebarOpen(false) }}
            title={sidebarCompact && !sidebarOpen ? t('account.notifications') : undefined}
            aria-label={notificationsCount > 0 ? `${t('account.notifications')}, ${notificationsCount}` : t('account.notifications')}
          >
            <Bell size={19} aria-hidden="true" />
            <span>{t('account.notifications')}</span>
            {notificationsCount > 0 && <b>{notificationsCount}</b>}
          </button>
          <button
            type="button"
            className="desktop-sidebar-link"
            onClick={() => { openWalletTransaction('deposit'); setSidebarOpen(false) }}
            title={sidebarCompact && !sidebarOpen ? t('sidebar.store') : undefined}
            aria-label={`${t('sidebar.store')} · ${t('wallet.depositFunds')}`}
          >
            <Store size={19} aria-hidden="true" />
            <span>{t('sidebar.store')}</span>
          </button>
        </nav>
        <div className="desktop-sidebar-spacer" />
        <div className="desktop-sidebar-controls">
          <AppearanceThemeToggle className="desktop-sidebar-link desktop-sidebar-control desktop-sidebar-theme-toggle" />
          <div className="desktop-sidebar-radio-row">
            <RadioPlayerButton className="desktop-sidebar-link desktop-sidebar-control desktop-sidebar-radio-control" />
            <span>{t('sidebar.music')}</span>
          </div>
        </div>
        <section className="desktop-sidebar-wallet" aria-label={t('account.title')}>
          <div className="desktop-sidebar-balance">
            <span>{t('wallet.moneyAndWinnings')}</span>
            <strong>{formatAccountAmount(balance)}</strong>
          </div>
          <label className="desktop-sidebar-currency">
            <span className="sr-only">{t('wallet.currency')}</span>
            <select
              value={currency}
              onChange={(event) => {
                const nextCurrency = event.currentTarget.value
                if (isCurrency(nextCurrency)) setCurrency(nextCurrency)
              }}
              aria-describedby="desktop-sidebar-currency-note"
            >
              {sidebarCurrencyOptions.map(({ value, label }) => (
                <option key={value} value={value} title={t(label)}>{value}</option>
              ))}
            </select>
            <span id="desktop-sidebar-currency-note" className="sr-only">{t('wallet.currencyNote')}</span>
          </label>
          <button
            type="button"
            className="desktop-sidebar-wallet-action"
            onClick={() => { openWalletTransaction('deposit'); setSidebarOpen(false) }}
          >
            <Plus size={16} aria-hidden="true" /> {t('wallet.depositFunds')}
          </button>
        </section>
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
        <button
          type="button"
          className="desktop-sidebar-mobile-close"
          onClick={() => setSidebarOpen(false)}
        >
          <X size={17} aria-hidden="true" />
          <span>{t('sidebar.close')}</span>
        </button>
      </aside>

      {sidebarOpen && (
        <button
          type="button"
          className="desktop-sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-label={t('sidebar.close')}
        />
      )}

      <div className="desktop-content-shell relative z-10 min-h-screen flex flex-col shadow-2xl">
        <div className="desktop-mobile-menu-bar">
          <button
            type="button"
            className="desktop-mobile-menu-toggle"
            onClick={() => setSidebarOpen((open) => !open)}
            aria-label={sidebarOpen ? t('sidebar.close') : t('sidebar.open')}
            aria-expanded={sidebarOpen}
            aria-controls="chicago-primary-navigation"
          >
            {sidebarOpen ? <X size={20} aria-hidden="true" /> : <PanelLeftOpen size={20} aria-hidden="true" />}
          </button>
          <span>CHICAGO ARCADE</span>
        </div>

        <div className={`desktop-page-content${page === 'performance' || page === 'invite' || page === 'profile' ? ' desktop-page-content--lobby-page' : ''}`}>
        {/* ========================================================
            MAIN PAGE CONTENT SWITCHER
           ======================================================== */}
        {page === 'popular' && (
          <CasinoLobby
            games={allGames}
            onlineCounts={gameOnlineCounts}
            onlineCountsStatus={gameOnlineCountsStatus}
            onLaunch={handleLaunchGame}
            onNavigate={(targetPage) => {
              if (targetPage === 'games') setSelectedGameShelf(null)
              setPage(targetPage)
            }}
            onViewAllCategory={(category) => {
              setSelectedGameShelf(category)
              setPage('games')
            }}
            gameTitle={gameTitle}
          />
        )}

{page === 'games' && (
          <div className="desktop-page desktop-games-page flex flex-col gap-4 px-4 pt-3">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setSelectedGameShelf(null)
                  setPage('popular')
                }}
                className="rounded-xl border border-white/10 px-3 py-2 text-xs font-bold text-[#8B5CF6]"
              >
                <ChevronLeft size={14} aria-hidden="true" /> {t('game.back')}
              </button>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-400">{visibleGameCount} {t('game.gamesCount')}</span>
                <button
                  type="button"
                  onClick={() => setPage('performance')}
                  className="flex items-center gap-1 rounded-xl border border-white/10 px-2 py-2 text-xs font-bold"
                >
                  <BarChart3 size={14} aria-hidden="true" /> {t('nav.performance')}
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3">
              <h1 className={`text-base font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {selectedShelf?.label ?? t('game.all')}
              </h1>
              {selectedShelf && (
                <button
                  type="button"
                  onClick={() => setSelectedGameShelf(null)}
                  className="rounded-xl border border-white/10 px-3 py-2 text-xs font-bold"
                >
                  Toutes les catégories
                </button>
              )}
            </div>
            <div className="desktop-games-catalog no-scrollbar flex flex-col gap-5">
              {catalogShelves.map((shelf) => (
                <GameCategoryCarousel
                  key={shelf.id}
                  title={shelf.label}
                  games={shelf.games}
                  onlineCounts={gameOnlineCounts}
                  onlineCountsStatus={gameOnlineCountsStatus}
                  gameTitle={gameTitle}
                  onLaunch={handleLaunchGame}
                  onShowAll={() => {
                    setSelectedGameShelf((current) => current === shelf.id ? null : shelf.id)
                  }}
                />
              ))}
              {catalogShelves.length === 0 && (
                <p role="status">Aucun jeu n’est disponible pour le moment.</p>
              )}
            </div>
            <PublicRooms onJoin={joinPublicRoom} onWalletBalance={updateDemoBalance} />
          </div>
        )}

        {/* ========================================================
            PAGE: PROFIL JOUEUR
           ======================================================== */}
        {page === 'profile' && (
          <ProfilePage
            profile={playerProfile}
            onEdit={() => reopenOnboarding('edit-profile')}
            onBack={() => setPage('popular')}
          />
        )}

        {/* ========================================================
            PAGE 2: PERFORMANCES
           ======================================================== */}
        {page === 'performance' && (
          <PerformanceDashboard
            profileName={profileDisplayName}
            profileImage={profilePhoto}
          />
        )}

        {/* ========================================================
            PAGE 4: INVITER (DÃ‰FIS 1 CONTRE 1)
           ======================================================== */}
        {page === 'invite' && (
          <div className="desktop-page invite-page invite-page--compact flex flex-col gap-4 px-4 pt-2">
            <div className="flex items-center gap-2 mb-1">
              <span className="w-1.5 h-5 bg-[#8B5CF6] rounded-full" />
              <h1 className={`text-base font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {t('invite.title')}
              </h1>
            </div>

            <form
              onSubmit={handleSendDuel}
              className={`invite-panel invite-challenge-form p-4 rounded-2xl flex flex-col gap-3 ${
                isDark ? 'bg-[#161928] border border-white/5' : 'bg-white shadow-sm border border-slate-100'
              }`}
              aria-busy={sendingChallenge}
            >
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                {t('invite.launch')}
              </span>

              <div>
                <label htmlFor="invite-player" className="text-xs text-slate-400 font-semibold block mb-1">
                  {t('invite.player')}
                </label>
                <input
                  id="invite-player"
                  type="text"
                  placeholder={t('invite.playerExample')}
                  value={invitePlayer}
                  onChange={(e) => setInvitePlayer(e.target.value)}
                  autoComplete="off"
                  className={`w-full py-2 px-3 rounded-xl text-xs font-semibold border ${
                    isDark ? 'bg-[#0B0D19] border-slate-700 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="grid grid-cols-1 gap-2">
                <div>
                  <label htmlFor="invite-game" className="text-xs text-slate-400 font-semibold block mb-1">{t('invite.game')}</label>
                  <select
                    id="invite-game"
                    value={selectedInviteGame}
                    onChange={(e) => setSelectedInviteGame(e.target.value)}
                    className={`w-full py-2 px-2 rounded-xl text-xs font-semibold border ${
                      isDark ? 'bg-[#0B0D19] border-slate-700 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    {allGames.map((game) => (
                      <option key={game.id} value={game.id}>
                        {gameTitle(game.id, game.title)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={sendingChallenge}
                className="w-full py-2.5 rounded-xl font-bold text-xs bg-[#6B38FB] text-white shadow-md shadow-purple-600/30 hover:bg-[#5B2AE8] active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:cursor-wait disabled:opacity-60"
              >
                <Swords size={14} />
                <span>{sendingChallenge ? 'Envoi…' : t('button.sendChallenge')}</span>
              </button>
              <p className="invite-online-note">Le joueur doit être connecté pour recevoir le défi.</p>
            </form>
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
                      style={{
                        transform: `rotate(${index * 45}deg) translateY(-36cqw) rotate(${-index * 45}deg)`,
                        '--segment-color': color,
                      } as CSSProperties}
                    >
                      {label}
                    </span>
                  ))}
                  <div className="fortune-wheel-center">
                    <Suspense fallback={null}>
                      <SafariMascot className="fortune-wheel-mascot" />
                    </Suspense>
                  </div>
                </div>
              </div>
              <button type="button" className="fortune-wheel-spin" onClick={spinBonusWheel} disabled={wheelSpinning}>
                {wheelSpinning ? 'Roulette en mouvement…' : 'TOURNER LA ROUE'}
              </button>
            </section>
          </div>
        )}

        {page === 'trophies' && (
          <Suspense fallback={<p role="status">Chargement des trophées…</p>}>
            <AccountHomeDashboard
              view="trophies"
              profileName={profileDisplayName}
              profileImage={profilePhoto}
              balance={Math.trunc(balance)}
              animationTrigger={accountAnimationTrigger}
              bonusBalance={Math.trunc(bonusBalance.accountId === accountId ? bonusBalance.value : 0).toLocaleString('fr-FR')}
              bonusError={accountId ? bonusLoadError : ''}
              onDeposit={() => openWalletTransaction('deposit')}
              onWithdraw={() => openWalletTransaction('withdraw')}
              onOpenSettings={() => setAccountView('settings')}
              onLogout={() => { void handleLogout() }}
            />
          </Suspense>
        )}

        {/* ========================================================
            PAGE 5: COMPTE
           ======================================================== */}
        {page === 'account' && (
          accountView === 'home' ? (
            <Suspense fallback={<p role="status">Chargement du compte…</p>}>
              <AccountHomeDashboard
                profileName={profileDisplayName}
                profileImage={profilePhoto}
                balance={Math.trunc(balance)}
                animationTrigger={accountAnimationTrigger}
                bonusBalance={Math.trunc(bonusBalance.accountId === accountId ? bonusBalance.value : 0).toLocaleString('fr-FR')}
                bonusError={accountId ? bonusLoadError : ''}
                onDeposit={() => openWalletTransaction('deposit')}
                onWithdraw={() => openWalletTransaction('withdraw')}
                onOpenSettings={() => setAccountView('settings')}
                onLogout={() => { void handleLogout() }}
              />
            </Suspense>
          ) : (
          <div className="desktop-page account-page wallet-account-page account-reference">
            <header className="wallet-account-toolbar">
              <div className="wallet-account-greeting">
                <span className="wallet-account-avatar" aria-hidden="true">
                  {profilePhoto ? <img src={profilePhoto} alt="" /> : <User size={20} />}
                </span>
                <span>
                  <small>Bonjour</small>
                  <strong>{profileDisplayName}</strong>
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
                  <strong className="account-reference-card-name">{profileDisplayName}</strong>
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
                  <Suspense fallback={<p role="status">Chargement des thèmes…</p>}>
                    <AppearanceThemeSettings
                      selectedTheme={appearanceTheme}
                      onSelect={setAppearanceTheme}
                    />
                  </Suspense>
                </div>
                <div className="account-reference-settings-section onboarding-settings-section">
                  <h2>Mon profil</h2>
                  <p>Consulte ton pseudo, ton portrait et tes informations personnelles.</p>
                  <button type="button" onClick={() => setPage('profile')}>Ouvrir mon profil</button>
                </div>
                <div className="account-reference-settings-section onboarding-settings-section">
                  <h2>Présentation de l’application</h2>
                  <p>Revoir les principales fonctionnalités de Chicago Arcade.</p>
                  <button type="button" onClick={() => reopenOnboarding('replay')}>Revoir le guide</button>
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

        {renderChallengeNotifications()}
      </div>
      {bonusReward && bonusReward.accountId === accountId && (
        <BonusChestCelebration
          playerName={profileDisplayName}
          campaignName={bonusReward.campaignName}
          amountPoints={bonusReward.amountPoints}
          onClose={dismissBonusReward}
        />
      )}
    </div>
    </>
  )
}
