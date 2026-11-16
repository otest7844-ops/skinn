import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BarChart3,
  Bell,
  ChevronDown,
  ChevronRight,
  Copy,
  CreditCard,
  Gamepad2,
  Grid2X2,
  HelpCircle,
  Home,
  LifeBuoy,
  Link,
  LogOut,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ScanLine,
  Search,
  Settings,
  Sparkles,
  Swords,
  User,
  UserPlus,
  Wallet,
  Wrench,
  X,
} from 'lucide-react'
import type { ArcadeGameId } from './ArcadeOnline'
import type { PublicRoom } from './PublicRooms'
import AudioSettingsControls from './AudioSettingsControls'
import { useAudioSettings } from './AudioSettingsContext'
import ChicagoWordmark from './ChicagoWordmark'
import PublicRooms from './PublicRooms'
import WelcomeLoginPage from './WelcomeLoginPage'
import { getAuthApiBaseUrl } from './multiplayer-url'
import { getResponsiveImageProps, hideBrokenImage } from './responsive-image'
import { useLocalization } from './useLocalization'
import './DesktopLayout.css'

const ArcadeOnline = lazy(() => import('./ArcadeOnline'))
const TicTacToeOnline = lazy(() => import('./TicTacToeOnline'))
const SimpleIntro = lazy(() => import('./SimpleIntro'))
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
type Page = 'popular' | 'games' | 'performance' | 'invite' | 'account'
type ThemeMode = 'dark' | 'light' | 'lime' | 'neon' | 'melbet' | 'gamified' | 'arcade-black'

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
const PROFILE_PHOTO_MAX_BYTES = 8 * 1024 * 1024

function resizeProfilePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(objectUrl)
      const canvas = document.createElement('canvas')
      canvas.width = 256
      canvas.height = 256
      const context = canvas.getContext('2d')
      if (!context) {
        reject(new Error('Impossible de préparer la photo de profil.'))
        return
      }

      const scale = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight)
      const width = image.naturalWidth * scale
      const height = image.naturalHeight * scale
      context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height)

      try {
        const webpPhoto = canvas.toDataURL('image/webp', 0.85)
        resolve(webpPhoto.startsWith('data:image/webp') ? webpPhoto : canvas.toDataURL('image/png'))
      } catch (error) {
        reject(error)
      }
    }
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('Le fichier sélectionné ne peut pas être lu comme une image.'))
    }
    image.src = objectUrl
  })
}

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
    id: 'memo-5x5',
    title: 'Mémo 5×5',
    image: '/images/memo-5x5.jpg',
    type: 'memo' as const,
    arcadeGameId: undefined as ArcadeGameId | undefined,
  },
  {
    id: 'word-search',
    title: 'Chasse aux mots',
    image: '/images/game-word-search.jpg',
    type: 'wordsearch' as const,
  },
  {
    id: 'dictation-duel',
    title: 'Dictée Éclair',
    image: '/images/dictee-eclair.jpg',
    type: 'dictation' as const,
  },
  {
    id: 'quiz-arena',
    title: 'Quiz Arène',
    image: '/images/quiz-arena.jpg',
    type: 'quizarena' as const,
  },
  {
    id: 'logo-quiz',
    title: 'Quiz des logos',
    image: '/images/logo-quiz-cover.svg',
    type: 'logoquiz' as const,
  },
  {
    id: 'striker-3d',
    title: 'Striker 3D',
    image: '/images/football-19.jpg',
    type: 'arcade' as const,
    arcadeGameId: undefined as ArcadeGameId | undefined,
  },
  {
    id: 'tap-tape-arena',
    title: 'Tape-Tape Arena',
    image: '/images/tape-tape-arena.jpg',
    type: 'taptape' as const,
    arcadeGameId: undefined as ArcadeGameId | undefined,
  },
  {
    id: 'basketball-stars',
    title: 'Basketball Stars',
    image: '/images/basketball-stars.jpg',
    type: 'arcade' as const,
    arcadeGameId: 'basketball-stars' as ArcadeGameId,
  },
  {
    id: 'quantum-duel',
    title: 'Quantum Duel',
    image: '/images/game-tic-tac-toe.jpg',
    type: 'tictactoe' as const,
  },
  {
    id: 'ping-pong',
    title: 'Ping Pong',
    image: '/images/game-ping-pong.jpg',
    type: 'arcade' as const,
    arcadeGameId: 'ping-pong' as ArcadeGameId,
  },
  {
    id: 'ball-rush-3d',
    title: 'Ball Rush 3D',
    image: '/images/game-ball-rush.jpg',
    type: 'arcade' as const,
    arcadeGameId: 'ball-rush' as ArcadeGameId,
  },
  {
    id: 'piaf-plume',
    title: 'Piaf Plume',
    image: '/images/piaf-plume.svg',
    type: 'arcade' as const,
    arcadeGameId: 'piaf-plume' as ArcadeGameId,
  },
  {
    id: 'lave-montante',
    title: 'Lave Montante',
    image: '/images/lave-montante.svg',
    type: 'arcade' as const,
    arcadeGameId: 'lave-montante' as ArcadeGameId,
  },
  {
    id: 'mirror-run',
    title: 'Mirror Run',
    image: '/images/mirror-run.svg',
    type: 'arcade' as const,
    arcadeGameId: 'mirror-run' as ArcadeGameId,
  },
  {
    id: 'ghasaq',
    title: 'Ghasaq — FPS de survie',
    image: '/images/ghasaq.jpg',
    type: 'arcade' as const,
    arcadeGameId: 'ghasaq' as ArcadeGameId,
  },
  {
    id: 'counter-siege',
    title: 'Counter Siege',
    image: '/images/ghasaq.jpg',
    type: 'arcade' as const,
    arcadeGameId: 'counter-siege' as ArcadeGameId,
  },
  {
    id: 'dashbot',
    title: 'DashBot',
    image: '/images/duel-de-troncs.jpg',
    type: 'arcade' as const,
    arcadeGameId: 'dashbot' as ArcadeGameId,
  },
  {
    id: 'forest-bridge',
    title: 'Pont de la forêt 3D',
    image: '/images/forest-bridge.jpg',
    type: 'arcade' as const,
    arcadeGameId: 'forest-bridge' as ArcadeGameId,
  },
  {
    id: 'princess-race',
    title: 'La Course vers la Princesse',
    image: '/images/princess-race.jpg',
    type: 'arcade' as const,
    arcadeGameId: 'princess-race' as ArcadeGameId,
  },
  {
    id: 'damned-maze',
    title: 'Le Labyrinthe des Damnés',
    image: '/images/damned-maze.jpg',
    type: 'arcade' as const,
    arcadeGameId: 'damned-maze' as ArcadeGameId,
  },
  {
    id: 'grotte-aux-couteaux',
    title: 'Grotte aux Couteaux',
    image: '/images/damned-maze.jpg',
    type: 'arcade' as const,
    arcadeGameId: 'grotte-aux-couteaux' as ArcadeGameId,
  },
  {
    id: 'colonnes-du-canyon',
    title: 'Colonnes du Canyon',
    image: '/images/forest-bridge.jpg',
    type: 'arcade' as const,
    arcadeGameId: 'colonnes-du-canyon' as ArcadeGameId,
  },
  {
    id: 'arena-helice',
    title: 'Arène Hélice',
    image: '/images/arena-helice.gif',
    type: 'arcade' as const,
    arcadeGameId: 'arena-helice' as ArcadeGameId,
  },
  {
    id: 'duel-de-troncs',
    title: 'Duel de Troncs',
    image: '/images/duel-de-troncs.jpg',
    type: 'arcade' as const,
    arcadeGameId: 'duel-de-troncs' as ArcadeGameId,
  },
  {
    id: 'chess-3d',
    title: 'Échecs 3D',
    image: '/images/game-stone.jpg',
    type: 'arcade' as const,
    arcadeGameId: 'chess-3d' as ArcadeGameId,
  },
  {
    id: 'cube-2x2-chrono',
    title: 'Cube 2×2 Chrono',
    image: '/images/cube-2x2-chrono.svg',
    type: 'arcade' as const,
    arcadeGameId: undefined as ArcadeGameId | undefined,
  },
  {
    id: 'embuscade',
    title: 'Embuscade',
    image: '/images/game-western.svg',
    type: 'arcade' as const,
    arcadeGameId: 'embuscade' as ArcadeGameId,
  },
  {
    id: 'moto-taxi-afrique',
    title: 'Moto Taxi Afrique',
    image: '/images/moto-taxi-afrique.jpg',
    type: 'arcade' as const,
    arcadeGameId: 'moto-taxi-afrique' as ArcadeGameId,
  },
  {
    id: 'chemin-de-couleurs',
    title: 'Chemin de couleurs 3D',
    image: '/images/chemin-de-couleurs.jpg',
    type: 'arcade' as const,
    arcadeGameId: 'chemin-de-couleurs' as ArcadeGameId,
  },
  {
    id: 'duel-de-cartes',
    title: 'Duel de cartes 3D',
    image: '/images/duel-de-cartes.jpg',
    type: 'arcade' as const,
    arcadeGameId: 'duel-de-cartes' as ArcadeGameId,
  },
]

const homePromoVideos = [
  '/videos/home-video-03.mp4',
  '/videos/home-video-new-02.mp4',
  '/videos/home-video-04.mp4',
  '/videos/home-video-new-03.mp4',
  '/videos/home-video-replacement.mp4',
  '/videos/home-video-02.mp4',
] as const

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
  const { t, gameTitle, formatAmount } = useLocalization()
  const { setIntroComplete } = useAudioSettings()
  const adCarouselRef = useRef<HTMLDivElement>(null)
  const homePromoVideoRefs = useRef<Array<HTMLVideoElement | null>>([])
  const activePromoVideoIndexRef = useRef(0)
  const autoCarouselScrollRef = useRef(false)
  const autoCarouselTimeoutRef = useRef<number | null>(null)
  const [activePromoVideoIndex, setActivePromoVideoIndex] = useState(0)
  const [adCarouselPaused, setAdCarouselPaused] = useState(false)

  const [showIntro, setShowIntro] = useState(true)
  useEffect(() => {
    setIntroComplete(!showIntro)
  }, [setIntroComplete, showIntro])

  // Theme state
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = window.localStorage.getItem('game_arena_theme')
    if (saved === 'dark' || saved === 'light' || saved === 'lime' || saved === 'neon'
      || saved === 'melbet' || saved === 'gamified' || saved === 'arcade-black') return saved
    return 'light'
  })
  const previousThemeRef = useRef<ThemeMode>(theme === 'arcade-black' ? 'light' : theme)

  const [page, setPage] = useState<Page>('popular')
  const [account, setAccount] = useState<ChicagoAccount | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [sidebarCompact, setSidebarCompact] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [homeSearchOpen, setHomeSearchOpen] = useState(false)
  const [profilePhoto, setProfilePhoto] = useState(() => window.localStorage.getItem(PROFILE_PHOTO_STORAGE_KEY))
  const profilePhotoInputRef = useRef<HTMLInputElement>(null)

  // Balance and Wallet state
  const [balance, setBalance] = useState(() => {
    const saved = Number(window.localStorage.getItem('chicago-demo-balance'))
    return Number.isFinite(saved) && saved > 0 ? saved : 10_000
  })
  const [balancePulse, setBalancePulse] = useState(false)
  const [walletModalOpen, setWalletModalOpen] = useState(false)
  const [toolMenuOpen, setToolMenuOpen] = useState(false)
  const bonusBalance = 0
  const withdrawalBalance = 0

  // Notifications state
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notificationsCount, setNotificationsCount] = useState(2)

  // Playable Games
  const [activeArcadeGame, setActiveArcadeGame] = useState<ArenaGameId | null>(null)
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

  function showToast(msg: string) {
    setToast(msg)
    window.setTimeout(() => setToast(null), 2800)
  }

  async function handleProfilePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('Choisissez une image JPEG, PNG ou WebP.')
      input.value = ''
      return
    }
    if (file.size > PROFILE_PHOTO_MAX_BYTES) {
      showToast('La photo doit faire 8 Mo maximum.')
      input.value = ''
      return
    }

    try {
      const photo = await resizeProfilePhoto(file)
      try {
        window.localStorage.setItem(PROFILE_PHOTO_STORAGE_KEY, photo)
      } catch (error) {
        console.error('Impossible d’enregistrer la photo de profil.', error)
        showToast('Impossible d’enregistrer cette photo sur cet appareil.')
        return
      }
      setProfilePhoto(photo)
      showToast('Photo de profil mise à jour.')
    } catch (error) {
      console.error('Impossible de traiter la photo de profil.', error)
      showToast('Impossible de lire cette image. Choisissez un autre fichier.')
    } finally {
      input.value = ''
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
      showToast(t('account.idCopied'))
    } catch (error) {
      console.error('Unable to copy the Chicago account ID:', error)
      showToast(t('account.idCopyFailed'))
    }
  }

  const updateDemoBalance = useCallback((value: number) => {
    setBalance(value)
    setBalancePulse(true)
    window.setTimeout(() => setBalancePulse(false), 700)
  }, [])

  // Update HTML body attribute on theme change
  useEffect(() => {
    document.body.setAttribute('data-theme', theme)
    window.localStorage.setItem('game_arena_theme', theme)
  }, [theme])

  useEffect(() => {
    if (!toolMenuOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setToolMenuOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [toolMenuOpen])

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
      setAuthReady(true)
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
    if (!authReady || page !== 'popular' || adCarouselPaused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const timer = window.setInterval(() => {
      const row = adCarouselRef.current
      const cards = row ? Array.from(row.querySelectorAll<HTMLElement>('.caveboy-promotion-card')) : []
      if (!row || !cards.length) return

      const nextIndex = (activePromoVideoIndexRef.current + 1) % homePromoVideos.length
      const nextCard = cards[nextIndex]
      if (!nextCard) return

      const nextPosition = nextCard.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft
      autoCarouselScrollRef.current = true
      if (autoCarouselTimeoutRef.current !== null) window.clearTimeout(autoCarouselTimeoutRef.current)
      autoCarouselTimeoutRef.current = window.setTimeout(() => {
        autoCarouselScrollRef.current = false
        autoCarouselTimeoutRef.current = null
      }, 800)
      row.scrollTo({ left: nextPosition, behavior: 'smooth' })
      activePromoVideoIndexRef.current = nextIndex
      setActivePromoVideoIndex(nextIndex)
    }, 5000)

    return () => {
      window.clearInterval(timer)
      if (autoCarouselTimeoutRef.current !== null) {
        window.clearTimeout(autoCarouselTimeoutRef.current)
        autoCarouselTimeoutRef.current = null
      }
      autoCarouselScrollRef.current = false
    }
  }, [adCarouselPaused, authReady, page])

  useEffect(() => {
    const activeVideo = homePromoVideoRefs.current[activePromoVideoIndex]
    if (!activeVideo || !authReady || page !== 'popular' || adCarouselPaused
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      activeVideo?.pause()
      return
    }

    const startPlayback = () => {
      void activeVideo.play().catch((error: unknown) => {
        console.error('Unable to play the homepage video.', error)
      })
    }

    if (activeVideo.readyState >= HTMLMediaElement.HAVE_METADATA) {
      startPlayback()
    } else {
      activeVideo.addEventListener('loadedmetadata', startPlayback, { once: true })
    }

    return () => {
      activeVideo.pause()
      activeVideo.removeEventListener('loadedmetadata', startPlayback)
    }
  }, [activePromoVideoIndex, adCarouselPaused, authReady, page])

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

  function toggleTheme() {
    setTheme((prev) => prev === 'dark' ? 'neon' : prev === 'neon' ? 'light' : prev === 'light' ? 'lime' : prev === 'lime' ? 'melbet' : prev === 'melbet' ? 'gamified' : 'dark')
  }

  function toggleArcadeBlackTheme() {
    if (theme === 'arcade-black') {
      setTheme(previousThemeRef.current)
      return
    }
    previousThemeRef.current = theme
    setTheme('arcade-black')
  }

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
    showToast(`Défi envoyé à ${invitePlayer.trim()} pour ${amount} XOF !`)
  }

  // Launch a game
  function handleLaunchGame(game: typeof allGames[0]) {
    setPublicRoomJoin(null)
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
    } else if (['ping-pong', 'basketball-stars', 'ball-rush', 'forest-bridge', 'damned-maze', 'princess-race', 'grotte-aux-couteaux', 'colonnes-du-canyon', 'arena-helice', 'duel-de-troncs', 'chess-3d', 'embuscade', 'moto-taxi-afrique', 'chemin-de-couleurs', 'duel-de-cartes', 'counter-siege', 'dashbot', 'piaf-plume', 'lave-montante', 'mirror-run', 'cube-2x2-chrono'].includes(room.game)) {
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

  if (showIntro) {
    return (
      <Suspense fallback={<GameLoadingFallback />}>
        <SimpleIntro onEnter={() => setShowIntro(false)} />
      </Suspense>
    )
  }

  if (!authReady || !account) {
    return <WelcomeLoginPage onAuthenticated={setAccount} />
  }

  if (activeMemo) {
    return (
      <Suspense fallback={<GameLoadingFallback />}>
        <ArenaRoom
          game="memo-5x5"
          title="Mémo 5×5"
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
        title="Quiz Arène"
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
          title="Dictée Éclair"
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

  const isDark = theme !== 'light' && theme !== 'melbet'
  const searchTerm = searchQuery.trim().toLocaleLowerCase()
  const matchingGames = searchTerm
    ? allGames.filter((game) => game.title.toLocaleLowerCase().includes(searchTerm)).slice(0, 5)
    : []
  const homeGameRows = Array.from({ length: 4 }, (_, rowIndex) => allGames.slice(rowIndex * 5, rowIndex * 5 + 5))
    .filter((games) => games.length > 0)
  const reorderedHomeGameRows = [...homeGameRows.slice(1), ...homeGameRows.slice(0, 1)]
  const desktopNavigation: Array<{ page: Page; label: string; icon: typeof Home }> = [
    { page: 'popular', label: t('nav.home'), icon: Home },
    { page: 'games', label: t('nav.games'), icon: Grid2X2 },
    { page: 'performance', label: t('nav.performance'), icon: BarChart3 },
    { page: 'invite', label: t('nav.invite'), icon: UserPlus },
    { page: 'account', label: t('nav.account'), icon: User },
  ]
  const renderHeaderActions = () => (
    <div className="desktop-header-actions relative z-10 flex items-center gap-1.5 flex-shrink-0">
      <button
        type="button"
        onClick={() => setPage('account')}
        className={`account-entry-button rounded-xl px-2 py-2 text-[10px] font-black transition sm:px-3 sm:text-xs ${
          isDark ? 'bg-amber-300 text-slate-950 hover:bg-amber-200' : 'bg-purple-600 text-white hover:bg-purple-500'
        }`}
        title={account ? `Compte ${account.id}` : 'Compte démo'}
      >
        Compte
      </button>
      <div
        onClick={() => setWalletModalOpen(true)}
        title={t('wallet.creditWarning')}
        className={`flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-2xl cursor-pointer transition-transform active:scale-95 ${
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
      </div>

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
        onClick={() => setPage('account')}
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
      className={`chicago-world desktop-app-shell is-caveboy-app ${sidebarCompact ? 'is-sidebar-compact' : ''} ${page === 'popular' ? 'is-caveboy-home' : ''} ${page === 'account' ? 'is-wallet-account' : ''} relative isolate min-h-screen w-full transition-colors duration-200 overflow-x-clip ${
        theme === 'neon' ? 'bg-[#0c0611] text-white'
          : theme === 'lime' ? 'bg-[#10170b] text-white'
          : theme === 'melbet' ? 'bg-[#E9EDF3] text-[#1B2433]'
          : isDark ? 'bg-black text-white'
            : 'bg-[#DCEEFF] text-[#0F172A]'
      }`}
    >
      {/* Toast Popup */}
      {toast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-full text-xs font-semibold shadow-xl bg-purple-600 text-white animate-bounce">
          {toast}
        </div>
      )}

      <div className="chicago-ambient" aria-hidden="true">
        <span className="chicago-ambient-token chicago-ambient-coin chicago-ambient-one">$</span>
        <span className="chicago-ambient-token chicago-ambient-diamond chicago-ambient-two">♦</span>
        <span className="chicago-ambient-token chicago-ambient-star chicago-ambient-three">✦</span>
        <span className="chicago-ambient-token chicago-ambient-coin chicago-ambient-four">✦</span>
        <span className="chicago-ambient-token chicago-ambient-diamond chicago-ambient-five">✧</span>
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
              key={targetPage}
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
      <div className="desktop-content-shell relative z-10 w-full min-h-screen flex flex-col pb-28 shadow-2xl">
        {/* ========================================================
            HEADER BANNER (Minecraft Avatar, Chicago Brand, Balance, Bell, Theme Switcher)
           ======================================================== */}
        <header className={`desktop-main-header relative px-4 pt-3 pb-3 flex items-center justify-between overflow-hidden ${page === 'account' ? 'account-header-hidden' : ''}`}>
          {/* Light Theme Background Floating Grass Block */}
          {!isDark && theme !== 'melbet' && (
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
          <div className="desktop-avatar relative z-10 flex-shrink-0 cursor-pointer" onClick={() => setPage('account')}>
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

          <div className="desktop-search-box">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && matchingGames.length) handleLaunchGame(matchingGames[0])
              }}
              placeholder={t('search.placeholder')}
              aria-label={t('search.placeholder')}
            />
            {searchTerm && (
              <div className="desktop-search-results">
                {matchingGames.map((game) => (
                  <button type="button" key={game.id} onClick={() => { handleLaunchGame(game); setSearchQuery('') }}>
                    <Gamepad2 size={16} /><span>{gameTitle(game.id, game.title)}</span><small>{t('search.game')}</small>
                  </button>
                ))}
                {!matchingGames.length && <p>{t('search.none')}</p>}
              </div>
            )}
          </div>

          {page === 'popular'
            ? <div className="desktop-home-header-actions">{renderHeaderActions()}</div>
            : renderHeaderActions()}
        </header>

        <div className="desktop-page-content">
        {/* ========================================================
            MAIN PAGE CONTENT SWITCHER
           ======================================================== */}
                {page === 'popular' && (
          <main className="caveboy-home-page arcade-home-page">
            <section className="arcade-home-hero arcade-home-promo-hero" aria-label={t('home.promotions')}>
              <header className="arcade-home-topbar">
                <h1>{t('nav.home')}</h1>
                <div className="arcade-home-brand"><Gamepad2 size={16} aria-hidden="true" /> CHICAGO ARCADE</div>
                <div className="arcade-home-top-actions">
                  <button type="button" onClick={() => setNotificationsOpen(true)} aria-label={t('account.notifications')}>
                    <Bell size={20} aria-hidden="true" />
                    {notificationsCount > 0 && <span className="arcade-home-notification-dot" aria-hidden="true" />}
                  </button>
                  <button type="button" onClick={() => setPage('account')} aria-label={t('nav.account')}>
                    <img
                      src={profilePhoto || '/images/extracted/avatar-light.png'}
                      alt=""
                      width={40}
                      height={40}
                      onError={hideBrokenImage}
                    />
                  </button>
                </div>
              </header>
              <div
                className="caveboy-promotion-row arcade-home-ad-row"
                ref={adCarouselRef}
                onScroll={(event) => {
                  if (autoCarouselScrollRef.current) return

                  const row = event.currentTarget
                  const cards = Array.from(row.querySelectorAll<HTMLElement>('.caveboy-promotion-card'))
                  if (!cards.length) return

                  let nextIndex = 0
                  let nearestDistance = Number.POSITIVE_INFINITY
                  const rowLeft = row.getBoundingClientRect().left
                  cards.forEach((card, index) => {
                    const cardLeft = card.getBoundingClientRect().left - rowLeft + row.scrollLeft
                    const distance = Math.abs(cardLeft - row.scrollLeft)
                    if (distance < nearestDistance) {
                      nearestDistance = distance
                      nextIndex = index
                    }
                  })
                  if (row.scrollLeft >= row.scrollWidth - row.clientWidth - 4) {
                    nextIndex = cards.length - 1
                  }
                  if (nextIndex !== activePromoVideoIndexRef.current) {
                    activePromoVideoIndexRef.current = nextIndex
                    setActivePromoVideoIndex(nextIndex)
                  }
                }}
                onMouseEnter={() => setAdCarouselPaused(true)}
                onMouseLeave={() => setAdCarouselPaused(false)}
                onFocusCapture={() => setAdCarouselPaused(true)}
                onBlurCapture={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    setAdCarouselPaused(false)
                  }
                }}
              >
                {homePromoVideos.map((source, index) => (
                  <div
                    key={source}
                    className="caveboy-promotion-card"
                    role="group"
                    aria-roledescription="slide"
                    aria-label={`${index + 1} / ${homePromoVideos.length}`}
                  >
                    <video
                      ref={(video) => {
                        homePromoVideoRefs.current[index] = video
                      }}
                      src={source}
                      muted
                      playsInline
                      loop
                      preload={
                        page === 'popular' && index === activePromoVideoIndex
                          ? 'auto'
                          : page === 'popular' && index === (activePromoVideoIndex + 1) % homePromoVideos.length
                            ? 'metadata'
                            : 'none'
                      }
                      aria-hidden="true"
                      onError={(event) => {
                        console.error(`Unable to load homepage video: ${source}`, event.currentTarget.error)
                      }}
                    />
                  </div>
                ))}
              </div>
            </section>

            <div className="arcade-home-content">
              <section className="arcade-home-section" aria-labelledby="continue-playing-heading">
                <h2 id="continue-playing-heading">{t('home.continuePlaying')}</h2>
                <div className="arcade-home-game-rows">
                  {reorderedHomeGameRows.map((games, rowIndex) => (
                    <div className="arcade-home-game-grid" key={rowIndex} role="group" aria-label={`${t('home.continuePlaying')} ${rowIndex + 1}`}>
                      {games.map((game, gameIndex) => (
                        <button
                          type="button"
                          key={game.id}
                          className="arcade-home-game-tile"
                          onClick={() => handleLaunchGame(game)}
                          aria-label={`${t('game.launch')} ${gameTitle(game.id, game.title)}`}
                        >
                          <img
                            {...getResponsiveImageProps(game.image, '18vw', [64, 96, 128, 240])}
                            alt=""
                            width={128}
                            height={128}
                            loading={rowIndex === 0 ? 'eager' : 'lazy'}
                            fetchPriority={rowIndex === 0 && gameIndex === 0 ? 'high' : 'auto'}
                            decoding="async"
                            onError={hideBrokenImage}
                          />
                          <span>{gameTitle(game.id, game.title)}</span>
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </main>
        )}

{page === 'games' && (
          <div className="desktop-page desktop-games-page flex flex-col gap-4 px-4 pt-3">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setPage('popular')}
                className="rounded-xl border border-white/10 px-3 py-2 text-xs font-bold text-[#8B5CF6]"
              >
                ← {t('game.back')}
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
              {Array.from({ length: Math.ceil(allGames.length / 5) }, (_, groupIndex) => allGames.slice(groupIndex * 5, (groupIndex + 1) * 5)).map((games, groupIndex) => (
                <div key={groupIndex} className="home-games-group">
                  <h3 className="home-games-group-title">{t('game.group')} {groupIndex * 5 + 1}–{groupIndex * 5 + games.length}</h3>
                  <div className={`home-games-row${games.length < 5 ? ' is-partial' : ''}`}>
                    {games.map((game) => (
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
              ))}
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
            PAGE 4: INVITER (DÉFIS 1 CONTRE 1)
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
                        {inv.game} · {inv.stake} XOF
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIncomingInvites((prev) =>
                            prev.map((i) => (i.id === inv.id ? { ...i, status: 'accepted' } : i)),
                          )
                          showToast(`Défi accepté ! Lancement de ${inv.game}...`)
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
                          showToast('Défi refusé.')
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
                        {inv.game} · {inv.stake} XOF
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
            PAGE 5: COMPTE
           ======================================================== */}
        {page === 'account' && (
          <div className="desktop-page account-page wallet-account-page">
            <header className="wallet-account-toolbar">
              <button type="button" aria-label={t('nav.invite')} onClick={() => setPage('invite')}>
                <ScanLine size={20} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={toolMenuOpen ? t('tool.closeMenu') : t('tool.openMenu')}
                aria-expanded={toolMenuOpen}
                aria-controls="arcade-utility-menu"
                onClick={() => setToolMenuOpen((open) => !open)}
              >
                <Settings size={20} aria-hidden="true" />
              </button>
            </header>

            <section className="wallet-account-hero" aria-label={t('account.title')}>
              <button
                type="button"
                className="wallet-account-avatar"
                onClick={() => profilePhotoInputRef.current?.click()}
                aria-label={t('account.choosePhoto')}
              >
                <img
                  src={profilePhoto || '/images/extracted/avatar-dark.png'}
                  alt={profilePhoto ? t('profile.photo') : t('profile.player')}
                  width={145}
                  height={145}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  onError={hideBrokenImage}
                />
              </button>
              <input
                ref={profilePhotoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-label={t('account.choosePhoto')}
                className="sr-only"
                onChange={(event) => void handleProfilePhotoChange(event)}
              />
              <div className="wallet-account-name">
                <span>{account?.name ?? t('account.wallet')}</span>
                <ChevronDown size={18} aria-hidden="true" />
              </div>
              <strong className="wallet-account-balance">{formatAmount(balance)}</strong>
              <span className="wallet-account-demo-label">{t('wallet.demo')}</span>
              {account ? (
                <button
                  type="button"
                  className="wallet-account-id"
                  onClick={() => void copyAccountId()}
                  aria-label={t('account.copyId')}
                  title={t('account.copyId')}
                >
                  <span>•••• {account.id.slice(-6)}</span>
                  <Copy size={16} aria-hidden="true" />
                </button>
              ) : (
                <span className="wallet-account-id wallet-account-id-demo">{t('account.demoAccount')}</span>
              )}
            </section>

            <nav className="wallet-account-actions" aria-label={t('account.title')}>
              <button type="button" onClick={() => setWalletModalOpen(true)}>
                <span><Plus size={20} aria-hidden="true" /></span>
                <strong>{t('account.actionBuy')}</strong>
              </button>
              <button type="button" onClick={() => showToast(t('wallet.withdrawalDemo'))}>
                <span><ArrowUpFromLine size={20} aria-hidden="true" /></span>
                <strong>{t('account.actionWithdraw')}</strong>
              </button>
              <button
                type="button"
                onClick={() => document.getElementById('account-bonus-row')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
              >
                <span><ArrowDownToLine size={20} aria-hidden="true" /></span>
                <strong>{t('account.actionBonus')}</strong>
              </button>
            </nav>

            <section className="wallet-account-section wallet-account-assets" aria-labelledby="wallet-assets-title">
              <div className="wallet-account-section-heading">
                <h2 id="wallet-assets-title">{t('account.assetsTitle')}</h2>
                <span>{t('wallet.demo')}</span>
              </div>
              <div className="wallet-account-asset-row">
                <span className="wallet-account-asset-icon wallet-account-asset-icon-main"><Wallet size={22} aria-hidden="true" /></span>
                <span className="wallet-account-asset-copy">
                  <strong>{t('wallet.main')}</strong>
                  <small>{t('wallet.credits')}</small>
                </span>
                <strong className="wallet-account-asset-amount">{formatAmount(balance)}</strong>
              </div>
              <div className="wallet-account-asset-row" id="account-bonus-row">
                <span className="wallet-account-asset-icon wallet-account-asset-icon-bonus"><Sparkles size={22} aria-hidden="true" /></span>
                <span className="wallet-account-asset-copy">
                  <strong>{t('account.bonusBalance')}</strong>
                  <small>{t('account.bonusAvailable')}</small>
                </span>
                <strong className="wallet-account-asset-amount">{formatAmount(bonusBalance)}</strong>
              </div>
              <div className="wallet-account-asset-row">
                <span className="wallet-account-asset-icon wallet-account-asset-icon-withdrawal"><CreditCard size={22} aria-hidden="true" /></span>
                <span className="wallet-account-asset-copy">
                  <strong>{t('account.withdrawal')}</strong>
                  <small>{t('account.availableWithdrawal')}</small>
                </span>
                <strong className="wallet-account-asset-amount">{formatAmount(withdrawalBalance)}</strong>
              </div>
            </section>

            <section className="wallet-account-section wallet-account-games" aria-labelledby="wallet-games-title">
              <div className="wallet-account-section-heading">
                <h2 id="wallet-games-title">{t('account.gamesTitle')}</h2>
                <button type="button" onClick={() => setPage('games')}>
                  {t('game.all')} <ChevronRight size={17} aria-hidden="true" />
                </button>
              </div>
              <div className="wallet-account-game-strip">
                {allGames.slice(0, 3).map((game, index) => (
                  <button
                    type="button"
                    key={game.id}
                    className="wallet-account-game-tile"
                    onClick={() => setPage('games')}
                    aria-label={gameTitle(game.id, game.title)}
                  >
                    <img
                      {...getResponsiveImageProps(game.image, '90px', [64, 96, 128, 240])}
                      alt=""
                      width={128}
                      height={128}
                      loading="eager"
                      fetchPriority={index === 0 ? 'high' : 'auto'}
                      decoding="async"
                      onError={hideBrokenImage}
                    />
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        </div>

        {homeSearchOpen && (
          <div className="arcade-home-search-layer" role="dialog" aria-modal="true" aria-label={t('search.placeholder')}>
            <form
              className="arcade-home-search-panel"
              onSubmit={(event) => {
                event.preventDefault()
                if (!matchingGames[0]) return
                handleLaunchGame(matchingGames[0])
                setSearchQuery('')
                setHomeSearchOpen(false)
              }}
            >
              <Search size={20} aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder={t('search.placeholder')}
                aria-label={t('search.placeholder')}
                autoFocus
              />
              <button type="button" onClick={() => setHomeSearchOpen(false)} aria-label={t('button.close')}>
                <X size={20} aria-hidden="true" />
              </button>
            </form>
            {searchTerm && (
              <div className="arcade-home-search-results" role="list">
                {matchingGames.map((game) => (
                  <button
                    type="button"
                    key={game.id}
                    role="listitem"
                    onClick={() => {
                      handleLaunchGame(game)
                      setSearchQuery('')
                      setHomeSearchOpen(false)
                    }}
                  >
                    <Gamepad2 size={17} aria-hidden="true" />
                    {gameTitle(game.id, game.title)}
                  </button>
                ))}
                {!matchingGames.length && <p>{t('search.none')}</p>}
              </div>
            )}
          </div>
        )}

        <nav className="arcade-global-nav" aria-label={t('sidebar.mainMenu')}>
          <button type="button" aria-current={page === 'popular' ? 'page' : undefined} onClick={() => setPage('popular')}>
            <Home size={21} aria-hidden="true" /><span>{t('nav.home')}</span>
          </button>
          <button type="button" aria-current={page === 'games' || page === 'performance' ? 'page' : undefined} onClick={() => setPage('games')}>
            <Gamepad2 size={21} aria-hidden="true" /><span>{t('home.arcade')}</span>
          </button>
          <button type="button" aria-current={page === 'invite' ? 'page' : undefined} onClick={() => setPage('invite')}>
            <UserPlus size={21} aria-hidden="true" /><span>{t('nav.invite')}</span>
          </button>
          <button type="button" aria-current={page === 'account' ? 'page' : undefined} onClick={() => setPage('account')}>
            <User size={21} aria-hidden="true" /><span>{t('nav.account')}</span>
          </button>
          <button type="button" className="arcade-global-search-button" onClick={() => setHomeSearchOpen(true)} aria-label={t('home.search')}>
            <Search size={22} aria-hidden="true" />
          </button>
        </nav>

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
                  showToast(t('tool.supportMessage'))
                }}
              >
                <LifeBuoy size={18} aria-hidden="true" /><span>{t('tool.support')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setToolMenuOpen(false)
                  toggleTheme()
                }}
              >
                <Palette size={18} aria-hidden="true" /><span>{t('tool.changeTheme')}</span>
              </button>
              <button
                type="button"
                aria-pressed={theme === 'arcade-black'}
                onClick={() => {
                  setToolMenuOpen(false)
                  toggleArcadeBlackTheme()
                }}
              >
                <Gamepad2 size={18} aria-hidden="true" /><span>{t('theme.arcadeBlack')}</span>
                <span className={`account-theme-switch ${theme === 'arcade-black' ? 'is-active' : ''}`} aria-hidden="true">
                  <span />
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
              <AudioSettingsControls />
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

        {/* ========================================================
            MODAL: WALLET RECHARGE
           ======================================================== */}
        {walletModalOpen && (
          <div className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div
              className={`w-full max-w-sm rounded-3xl p-5 shadow-2xl flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150 ${
                isDark ? 'bg-[#161928] text-white border border-white/10' : 'bg-white text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wallet size={18} className="text-purple-500" />
                  <h3 className="font-black text-sm">{t('wallet.rechargeTitle')}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setWalletModalOpen(false)}
                  className="w-7 h-7 rounded-full bg-slate-500/10 flex items-center justify-center text-slate-400 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <div className={`rounded-2xl p-6 text-center ${isDark ? 'bg-[#0B0D19]' : 'bg-slate-50'}`}>
                <strong className="block text-4xl font-black">{formatAmount(balance)}</strong>
                <span className="mt-1 block text-sm text-slate-400">{t('wallet.credits')}</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-400">
                {t('wallet.rechargeInfo')}
              </p>
              <button
                type="button"
                onClick={() => setWalletModalOpen(false)}
                className="w-full py-3 rounded-xl font-bold text-xs bg-[#6B38FB] text-white shadow-lg shadow-purple-600/30 hover:bg-[#5B2AE8] active:scale-95 transition-all mt-1"
              >
                {t('button.close')}
              </button>
            </div>
          </div>
        )}

        {/* ========================================================
            MODAL: NOTIFICATIONS (2 notifications)
           ======================================================== */}
        {notificationsOpen && (
          <div className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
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