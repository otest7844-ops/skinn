import { useRef, useState, type FormEvent, type TouchEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Coins,
  Gamepad2,
  Medal,
  Music2,
  Plus,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  UserRound,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react'
import './OnboardingExperience.css'

export type OnboardingMode = 'first-run' | 'replay' | 'edit-profile'

export type PlayerProfile = {
  nickname: string
  gender: string
  age: number
  avatar: string
}

export const profileAvatarPaths = Array.from(
  { length: 46 },
  (_, index) => `/images/profile-avatars/avatar-${String(index + 1).padStart(2, '0')}.webp`,
)

export function readStoredPlayerProfile(): PlayerProfile | null {
  try {
    const stored = window.localStorage.getItem('chicago-player-profile')
    if (!stored) return null
    const profile: unknown = JSON.parse(stored)
    if (typeof profile !== 'object' || profile === null) return null
    if (!('nickname' in profile) || typeof profile.nickname !== 'string' || !profile.nickname.trim()) return null
    if (!('gender' in profile) || typeof profile.gender !== 'string') return null
    if (!('age' in profile) || typeof profile.age !== 'number' || profile.age < 18 || profile.age > 100) return null
    if (!('avatar' in profile) || typeof profile.avatar !== 'string' || !profileAvatarPaths.includes(profile.avatar)) return null
    return {
      nickname: profile.nickname,
      gender: profile.gender,
      age: profile.age,
      avatar: profile.avatar,
    }
  } catch (error) {
    console.warn('Impossible de lire le profil Chicago enregistré.', error)
    return null
  }
}

const steps = [
  {
    eyebrow: 'TON COMPTE',
    title: 'Dépose en toute simplicité',
    description: 'Retrouve ton solde et accède à tes dépôts depuis ton espace personnel.',
    icon: Wallet,
  },
  {
    eyebrow: 'TON AMBIANCE',
    title: 'Active ou coupe le son',
    description: 'Choisis quand écouter la radio pendant que tu explores la salle de jeux.',
    icon: Music2,
  },
  {
    eyebrow: 'À TOI DE JOUER',
    title: 'Choisis ton jeu',
    description: 'Parcours les catégories et lance une partie en un geste.',
    icon: Gamepad2,
  },
  {
    eyebrow: 'DÉFIE UN JOUEUR',
    title: 'Lance un matchmaking',
    description: 'Trouve un adversaire et rejoins une partie en ligne.',
    icon: Swords,
  },
  {
    eyebrow: 'TES RÉSULTATS',
    title: 'Suis le classement',
    description: 'Consulte les performances et retrouve ta place parmi les joueurs.',
    icon: Trophy,
  },
] as const

const genderOptions = [
  { value: 'femme', label: 'Femme' },
  { value: 'homme', label: 'Homme' },
  { value: 'autre', label: 'Autre' },
  { value: 'prefer-not-to-say', label: 'Je préfère ne pas préciser' },
]

function WalkthroughIllustration({ index, soundOn, onToggleSound }: {
  index: number
  soundOn: boolean
  onToggleSound: () => void
}) {
  if (index === 0) {
    return (
      <div className="walkthrough-phone walkthrough-phone--wallet" aria-hidden="true">
        <div className="walkthrough-mini-top"><span>MON COMPTE</span><UserRound size={16} /></div>
        <div className="walkthrough-mini-balance"><Coins size={27} /><strong>10 000 <small>XOF</small></strong></div>
        <span className="walkthrough-mini-caption">Solde disponible</span>
        <div className="walkthrough-mini-action"><Plus size={16} /> Dépôt</div>
        <div className="walkthrough-mini-card"><span>CHICAGO</span><span>•••• 2048</span></div>
      </div>
    )
  }

  if (index === 1) {
    return (
      <div className="walkthrough-phone walkthrough-phone--sound">
        <div className="walkthrough-mini-top"><span>AMBIANCE</span><Music2 size={16} /></div>
        <div className="walkthrough-sound-art" aria-hidden="true">
          <span /><span /><span /><span /><span /><span /><span />
        </div>
        <p>La radio de la salle</p>
        <button
          type="button"
          className="walkthrough-sound-toggle"
          aria-pressed={soundOn}
          aria-label={soundOn ? 'Couper le son de l’aperçu' : 'Activer le son de l’aperçu'}
          onClick={onToggleSound}
        >
          {soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
          {soundOn ? 'Son activé' : 'Son coupé'}
          <span className={`walkthrough-switch ${soundOn ? 'is-on' : ''}`} aria-hidden="true"><i /></span>
        </button>
      </div>
    )
  }

  if (index === 2) {
    return (
      <div className="walkthrough-phone walkthrough-phone--games" aria-hidden="true">
        <div className="walkthrough-mini-top"><span>LA SALLE DE JEUX</span><Gamepad2 size={16} /></div>
        <div className="walkthrough-mini-category"><span>Arcade</span><span>Tout →</span></div>
        <div className="walkthrough-game-cards">
          <div className="walkthrough-game-card is-selected"><span className="walkthrough-game-art art-forest">✦</span><small>Kiko Quest</small><Check size={14} /></div>
          <div className="walkthrough-game-card"><span className="walkthrough-game-art art-duel">✕</span><small>Quantum Duel</small></div>
          <div className="walkthrough-game-card"><span className="walkthrough-game-art art-puzzle">◈</span><small>Mémo 5×5</small></div>
        </div>
        <span className="walkthrough-mini-caption">Choisis une partie pour commencer</span>
      </div>
    )
  }

  if (index === 3) {
    return (
      <div className="walkthrough-phone walkthrough-phone--match" aria-hidden="true">
        <div className="walkthrough-mini-top"><span>DUEL EN LIGNE</span><Swords size={16} /></div>
        <span className="walkthrough-match-label">ADVERSAIRE TROUVÉ</span>
        <div className="walkthrough-matchup">
          <span className="walkthrough-match-avatar">🧑🏾</span>
          <span className="walkthrough-match-vs">VS</span>
          <span className="walkthrough-match-avatar">🧑🏽‍🦱</span>
        </div>
        <strong className="walkthrough-match-name">La partie va commencer</strong>
        <span className="walkthrough-match-game">Quantum Duel · Partie amicale</span>
        <div className="walkthrough-match-progress"><i /></div>
      </div>
    )
  }

  return (
    <div className="walkthrough-phone walkthrough-phone--leaderboard" aria-hidden="true">
      <div className="walkthrough-mini-top"><span>CLASSEMENT</span><Trophy size={16} /></div>
      <div className="walkthrough-leader-hero"><Award size={25} /><strong>Les meilleurs joueurs</strong><small>Cette semaine</small></div>
      <div className="walkthrough-leader-row"><b>2</b><span>👤</span><strong>Joueur Nova</strong><em>2 450 pts</em></div>
      <div className="walkthrough-leader-row is-first"><b>1</b><span>👤</span><strong>Toi, bientôt ?</strong><em>3 120 pts</em></div>
      <div className="walkthrough-leader-row"><b>3</b><span>👤</span><strong>Joueur Pixel</strong><em>1 980 pts</em></div>
      <span className="walkthrough-mini-caption"><Medal size={13} /> Joue pour faire évoluer ton rang</span>
    </div>
  )
}

function ProfileForm({ initialProfile, onSubmit, saveError }: {
  initialProfile: PlayerProfile | null
  onSubmit: (profile: PlayerProfile) => void | Promise<void>
  saveError: string
}) {
  const [nickname, setNickname] = useState(initialProfile?.nickname ?? '')
  const [gender, setGender] = useState(initialProfile?.gender ?? '')
  const [age, setAge] = useState(Math.max(18, initialProfile?.age ?? 18))
  const [avatar, setAvatar] = useState(initialProfile?.avatar ?? '')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    if (!nickname.trim()) {
      setFormError('Saisis un pseudo pour continuer.')
      return
    }
    if (!gender) {
      setFormError('Choisis une option de genre pour continuer.')
      return
    }
    if (!avatar) {
      setFormError('Choisis un portrait pour ton profil.')
      return
    }
    setFormError('')
    setSaving(true)
    try {
      await onSubmit({ nickname: nickname.trim(), gender, age, avatar })
    } catch {
      setFormError('Le profil n’a pas pu être enregistré. Réessaie.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="onboarding-profile-form" onSubmit={submit}>
      <div className="onboarding-profile-form-heading">
        <span className="onboarding-kicker">TON ESPACE, TON STYLE</span>
        <h1>{initialProfile ? 'Modifie ton profil' : 'Crée ton profil'}</h1>
        <p>Quelques détails pour personnaliser ton expérience Chicago Arcade.</p>
      </div>

      <label className="onboarding-field">
        <span>Ton pseudo</span>
        <input
          value={nickname}
          onChange={(event) => setNickname(event.currentTarget.value)}
          autoComplete="nickname"
          maxLength={24}
          placeholder="Ex. KikoPlayer"
          required
        />
      </label>

      <fieldset className="onboarding-gender-field">
        <legend>Comment souhaites-tu indiquer ton genre ?</legend>
        <div className="onboarding-gender-options">
          {genderOptions.map((option) => (
            <label key={option.value} className={gender === option.value ? 'is-selected' : ''}>
              <input
                type="radio"
                name="player-gender"
                value={option.value}
                checked={gender === option.value}
                onChange={() => setGender(option.value)}
                required={!gender}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="onboarding-age-field">
        <span className="onboarding-age-copy">
          <span>Ton âge</span>
          <output htmlFor="player-age">{age} ans</output>
        </span>
        <input
          id="player-age"
          type="range"
          min={18}
          max={100}
          value={age}
          onChange={(event) => setAge(Number(event.currentTarget.value))}
          aria-describedby="onboarding-age-note"
        />
        <small id="onboarding-age-note"><ShieldCheck size={14} /> Réservé aux personnes majeures (18 ans et plus).</small>
      </label>

      <fieldset className="onboarding-avatar-field">
        <legend>Choisis ton portrait</legend>
        <div className="onboarding-avatar-grid">
          {profileAvatarPaths.map((src, index) => (
            <button
              type="button"
              key={src}
              className={avatar === src ? 'is-selected' : ''}
              aria-pressed={avatar === src}
              aria-label={`Choisir le portrait ${index + 1}`}
              onClick={() => setAvatar(src)}
            >
              <img src={src} alt="" loading="lazy" />
              {avatar === src && <Check size={15} aria-hidden="true" />}
            </button>
          ))}
        </div>
      </fieldset>

      {(formError || saveError) && <p className="onboarding-form-error" role="alert">{formError || saveError}</p>}

      <button type="submit" className="onboarding-primary-button" disabled={saving}>
        {saving ? 'ENREGISTREMENT…' : initialProfile ? 'ENREGISTRER MON PROFIL' : 'CONTINUER'}
        <ArrowRight size={17} aria-hidden="true" />
      </button>
    </form>
  )
}

export default function OnboardingExperience({
  mode,
  initialProfile,
  saveError,
  onComplete,
  onClose,
}: {
  mode: OnboardingMode
  initialProfile: PlayerProfile | null
  saveError: string
  onComplete: (profile: PlayerProfile) => void | Promise<void>
  onClose: () => void
}) {
  const [slide, setSlide] = useState(0)
  const [view, setView] = useState<'slides' | 'profile'>(mode === 'edit-profile' ? 'profile' : 'slides')
  const [soundOn, setSoundOn] = useState(false)
  const touchStartX = useRef<number | null>(null)
  const isFirstRun = mode === 'first-run'

  function skipSlides() {
    if (isFirstRun) setView('profile')
    else onClose()
  }

  function finishSlides() {
    if (isFirstRun) setView('profile')
    else onClose()
  }

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    touchStartX.current = event.touches[0]?.clientX ?? null
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    if (touchStartX.current === null) return
    const startX = touchStartX.current
    const delta = event.changedTouches[0]?.clientX
    touchStartX.current = null
    if (delta === undefined) return
    const distance = delta - startX
    if (Math.abs(distance) < 44) return
    setSlide((current) => Math.min(steps.length - 1, Math.max(0, current + (distance < 0 ? 1 : -1))))
  }

  if (view === 'profile') {
    return (
      <main className="onboarding-screen onboarding-screen--profile">
        <div className="onboarding-shell onboarding-shell--profile">
          {mode !== 'first-run' && (
            <button type="button" className="onboarding-back-button" onClick={onClose}>
              <ArrowLeft size={17} aria-hidden="true" /> Retour à l’application
            </button>
          )}
          <ProfileForm initialProfile={mode === 'edit-profile' ? initialProfile : null} onSubmit={onComplete} saveError={saveError} />
        </div>
      </main>
    )
  }

  const activeStep = steps[slide]
  const StepIcon = activeStep.icon

  return (
    <main className="onboarding-screen">
      <div className="onboarding-shell">
        <header className="onboarding-header">
          <div className="onboarding-brand">
            <span className="onboarding-brand-mark"><Gamepad2 size={18} aria-hidden="true" /></span>
            <span>CHICAGO <b>ARCADE</b></span>
          </div>
          <button type="button" className="onboarding-skip-button" onClick={skipSlides}>IGNORER</button>
        </header>

        <section className="onboarding-carousel" aria-label="Présentation de Chicago Arcade">
          <div className="onboarding-copy">
            <div className="onboarding-step-label"><span>{String(slide + 1).padStart(2, '0')}</span><i />{activeStep.eyebrow}</div>
            <h1 key={activeStep.title} className="onboarding-title" aria-live="polite">{activeStep.title}</h1>
            <p className="onboarding-description">{activeStep.description}</p>
            <div className="onboarding-feature-icon" aria-hidden="true"><StepIcon size={20} /></div>
          </div>

          <div
            className="onboarding-illustration-viewport"
            role="region"
            aria-roledescription="carrousel"
            aria-label={`Étape ${slide + 1} sur ${steps.length}`}
            tabIndex={0}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight') setSlide((current) => Math.min(steps.length - 1, current + 1))
              if (event.key === 'ArrowLeft') setSlide((current) => Math.max(0, current - 1))
            }}
          >
            <div className="onboarding-illustration-glow" aria-hidden="true" />
            <div className="onboarding-slide-track" style={{ transform: `translateX(-${slide * 100}%)` }}>
              {steps.map((step, index) => (
                <article className="onboarding-slide" key={step.title} aria-hidden={index !== slide}>
                  <WalkthroughIllustration
                    index={index}
                    soundOn={soundOn}
                    onToggleSound={() => setSoundOn((enabled) => !enabled)}
                  />
                </article>
              ))}
            </div>
            <div className="onboarding-slide-caption"><Sparkles size={14} aria-hidden="true" /> Découvre Chicago Arcade</div>
          </div>
        </section>

        <footer className="onboarding-footer">
          <div className="onboarding-progress" aria-label={`Étape ${slide + 1} sur ${steps.length}`}>
            {steps.map((step, index) => (
              <button
                key={step.title}
                type="button"
                className={slide === index ? 'is-active' : ''}
                aria-label={`Aller à l’étape ${index + 1} : ${step.eyebrow.toLocaleLowerCase('fr-FR')}`}
                aria-current={slide === index ? 'step' : undefined}
                onClick={() => setSlide(index)}
              />
            ))}
          </div>
          <div className="onboarding-footer-actions">
            <button
              type="button"
              className="onboarding-previous-button"
              onClick={() => setSlide((current) => Math.max(0, current - 1))}
              disabled={slide === 0}
            >
              <ArrowLeft size={16} aria-hidden="true" /> PRÉCÉDENT
            </button>
            {slide < steps.length - 1 ? (
              <button type="button" className="onboarding-primary-button" onClick={() => setSlide((current) => Math.min(steps.length - 1, current + 1))}>
                SUIVANT <ArrowRight size={16} aria-hidden="true" />
              </button>
            ) : (
              <button type="button" className="onboarding-primary-button" onClick={finishSlides}>
                {isFirstRun ? 'CRÉER MON PROFIL' : 'COMMENCER'}
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        </footer>
      </div>
    </main>
  )
}

export function ProfilePage({
  profile,
  onEdit,
  onBack,
}: {
  profile: PlayerProfile | null
  onEdit: () => void
  onBack: () => void
}) {
  return (
    <main className="desktop-page profile-page">
      <header className="profile-page-header">
        <button type="button" className="profile-page-back" onClick={onBack} aria-label="Retour à l’accueil">
          <ArrowLeft size={17} aria-hidden="true" />
        </button>
        <div><span className="onboarding-kicker">CHICAGO ARCADE</span><h1>Mon profil</h1></div>
        <button type="button" className="profile-page-edit" onClick={onEdit}>Modifier</button>
      </header>
      {profile ? (
        <section className="profile-page-card" aria-label="Informations du profil">
          <div className="profile-page-portrait">
            <img src={profile.avatar} alt={`Portrait de ${profile.nickname}`} />
          </div>
          <div className="profile-page-details">
            <span className="profile-page-tag"><UserRound size={14} aria-hidden="true" /> JOUEUR</span>
            <h2>{profile.nickname}</h2>
            <div className="profile-page-info">
              <div><small>ÂGE</small><strong>{profile.age} ans</strong></div>
              <div><small>GENRE</small><strong>{genderOptions.find((option) => option.value === profile.gender)?.label ?? 'Non renseigné'}</strong></div>
            </div>
            <p><ShieldCheck size={15} aria-hidden="true" /> Profil enregistré sur cet appareil</p>
          </div>
        </section>
      ) : (
        <section className="profile-page-empty">
          <UserRound size={34} aria-hidden="true" />
          <h2>Ton profil n’est pas encore configuré</h2>
          <p>Ajoute un pseudo, ton âge et un portrait pour personnaliser ton espace.</p>
          <button type="button" className="onboarding-primary-button" onClick={onEdit}>
            CRÉER MON PROFIL <ArrowRight size={16} aria-hidden="true" />
          </button>
        </section>
      )}
      <div className="profile-page-note"><ShieldCheck size={16} aria-hidden="true" /> Tes informations de profil sont conservées sur cet appareil.</div>
    </main>
  )
}
