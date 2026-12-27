import { useEffect, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import './MatchmakingProfileSearch.css'

export type MatchmakingSearchProfile = { name: string; avatar?: string }
export type MatchmakingSearchStatus = 'idle' | 'searching' | 'joining'

type Props = {
  status: MatchmakingSearchStatus
  profiles: MatchmakingSearchProfile[]
  opponent?: MatchmakingSearchProfile | null
  feedback?: string
  onStart: () => void
  onCancel: () => void
  onBack: () => void
}

type MatchmakingPageWindow = Window & {
  start: () => void
  reset: () => void
  found: (index: number) => void
  unlockAudio: () => void
}

type MatchmakingPageBridge = {
  page: MatchmakingPageWindow
  start: () => void
  reset: () => void
  found: (index: number) => void
  syncProfiles: () => void
  showOpponent: () => void
  clearRestart: () => void
}

export default function MatchmakingProfileSearch({
  status,
  profiles,
  opponent = null,
  feedback = '',
  onStart,
  onCancel,
  onBack,
}: Props) {
  const frameRef = useRef<HTMLIFrameElement | null>(null)
  const latestProps = useRef<Props>({
    status, profiles, opponent, feedback, onStart, onCancel, onBack,
  })
  const pageBridgeRef = useRef<MatchmakingPageBridge | null>(null)
  const appliedStatusRef = useRef<MatchmakingSearchStatus | null>(null)
  const cleanupRef = useRef<(() => void) | null>(null)
  const [frameReady, setFrameReady] = useState(false)
  const [bridgeReady, setBridgeReady] = useState(false)
  const [pageError, setPageError] = useState('')

  useEffect(() => {
    latestProps.current = { status, profiles, opponent, feedback, onStart, onCancel, onBack }
  }, [feedback, onBack, onCancel, onStart, opponent, profiles, status])

  useEffect(() => {
    if (!frameReady) return
    const doc = frameRef.current?.contentDocument
    if (!doc) {
      setPageError('La page de recherche n’a pas pu être ouverte.')
      setBridgeReady(true)
      return
    }

    const stage = doc.querySelector<HTMLElement>('#stage')
    const core = doc.querySelector<HTMLButtonElement>('#core')
    const go = doc.querySelector<HTMLButtonElement>('#go')
    const statusLine = doc.querySelector<HTMLElement>('#status')
    const statusTitle = statusLine?.querySelector<HTMLElement>('b')
    const statusDetail = statusLine?.querySelector<HTMLElement>('span')
    const card = doc.querySelector<HTMLElement>('#card')
    const kente = doc.querySelector<HTMLElement>('.kente')

    if (!stage || !core || !go || !statusTitle || !statusDetail || !card || !kente) {
      setPageError('La page de recherche fournie est incomplète.')
      setBridgeReady(true)
      return
    }

    if (!doc.querySelector('meta[name="viewport"]')) {
      const viewport = doc.createElement('meta')
      viewport.name = 'viewport'
      viewport.content = 'width=device-width, initial-scale=1, viewport-fit=cover'
      doc.head.append(viewport)
    }
    doc.documentElement.lang = 'fr'

    const page = doc.defaultView as MatchmakingPageWindow | null
    if (!page || typeof page.start !== 'function' || typeof page.reset !== 'function'
      || typeof page.found !== 'function' || typeof page.unlockAudio !== 'function') {
      setPageError('Les animations de recherche de la page fournie sont indisponibles.')
      setBridgeReady(true)
      return
    }

    const nativeStart = page.start
    const nativeReset = page.reset
    const nativeFound = page.found
    let restartTimer = 0

    const visibleProfiles = () => {
      const current = latestProps.current
      const candidates = current.status === 'idle' ? [] : current.profiles.slice(0, 6)
      if (current.status === 'joining' && current.opponent
        && !candidates.some((profile) => profile.name === current.opponent?.name)) {
        candidates.unshift(current.opponent)
        candidates.length = Math.min(candidates.length, 6)
      }
      return candidates
    }

    const syncProfiles = () => {
      const candidates = visibleProfiles()
      Array.from(stage.querySelectorAll<HTMLElement>('.chip')).forEach((chip, index) => {
        if (chip.dataset.defaultName === undefined) {
          chip.dataset.defaultName = chip.textContent ?? ''
        }
        chip.textContent = candidates[index]?.name ?? chip.dataset.defaultName
      })
    }

    const showOpponent = () => {
      const foundOpponent = latestProps.current.opponent
      if (!foundOpponent) return

      core.replaceChildren()
      if (foundOpponent.avatar) {
        const image = doc.createElement('img')
        image.alt = ''
        image.src = foundOpponent.avatar
        image.style.width = '100%'
        image.style.height = '100%'
        image.style.objectFit = 'cover'
        core.append(image)
      } else {
        core.textContent = foundOpponent.name.slice(0, 1).toLocaleUpperCase()
      }

      statusTitle.textContent = 'Trouvé ! 🎉'
      statusDetail.textContent = `${foundOpponent.name} · connexion en cours…`
      card.replaceChildren()
      const heading = doc.createElement('h2')
      heading.textContent = foundOpponent.name
      const details = doc.createElement('dl')
      const label = doc.createElement('dt')
      label.textContent = 'Statut'
      const value = doc.createElement('dd')
      value.textContent = 'Connexion en cours'
      details.append(label, value)
      card.append(heading, details)
      card.hidden = false
      core.setAttribute('aria-label', 'Adversaire trouvé')
      core.disabled = true
      go.disabled = true
      go.textContent = 'Connexion…'
    }

    const start = () => {
      nativeStart.call(page)
      syncProfiles()
    }
    page.start = start
    page.found = () => {
      if (latestProps.current.status !== 'searching' || restartTimer) return
      restartTimer = page.setTimeout(() => {
        restartTimer = 0
        if (latestProps.current.status === 'searching') page.start()
      }, 0)
    }

    const handleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      const button = target?.closest<HTMLButtonElement>('#go, #core')
      if (!button) return

      const current = latestProps.current
      if (current.status === 'joining' || (current.status === 'searching' && button.id === 'core')) {
        event.preventDefault()
        event.stopImmediatePropagation()
        return
      }

      event.preventDefault()
      event.stopImmediatePropagation()
      page.unlockAudio()
      if (current.status === 'searching') current.onCancel()
      else current.onStart()
    }

    doc.addEventListener('click', handleClick, true)
    pageBridgeRef.current = {
      page,
      start,
      reset: () => nativeReset.call(page),
      found: (index) => nativeFound.call(page, index),
      syncProfiles,
      showOpponent,
      clearRestart: () => {
        if (restartTimer) page.clearTimeout(restartTimer)
        restartTimer = 0
      },
    }
    cleanupRef.current = () => {
      doc.removeEventListener('click', handleClick, true)
      if (restartTimer) page.clearTimeout(restartTimer)
      page.start = nativeStart
      page.found = nativeFound
      pageBridgeRef.current = null
    }
    setPageError('')
    setBridgeReady(true)
  }, [frameReady])

  useEffect(() => {
    if (!frameReady) return
    const bridge = pageBridgeRef.current
    const doc = bridge?.page.document
    const statusLine = doc?.querySelector<HTMLElement>('#status')
    const statusTitle = statusLine?.querySelector<HTMLElement>('b')
    const statusDetail = statusLine?.querySelector<HTMLElement>('span')
    const core = doc?.querySelector<HTMLButtonElement>('#core')
    const go = doc?.querySelector<HTMLButtonElement>('#go')
    if (!bridge || !statusTitle || !statusDetail || !core || !go) return

    if (feedback && status === 'idle') statusDetail.setAttribute('role', 'alert')
    else statusDetail.removeAttribute('role')

    bridge.syncProfiles()
    if (appliedStatusRef.current !== status) {
      appliedStatusRef.current = status
      if (status === 'searching') {
        bridge.start()
      } else if (status === 'joining') {
        bridge.clearRestart()
        bridge.reset()
        if (opponent) {
          const candidates = visibleProfilesForMatch(profiles, opponent)
          bridge.found(Math.max(0, candidates.findIndex((profile) => profile.name === opponent.name)))
          bridge.syncProfiles()
          bridge.showOpponent()
        } else {
          bridge.found(0)
          statusTitle.textContent = 'Adversaire trouvé !'
          statusDetail.textContent = 'Connexion à votre adversaire…'
          core.textContent = '?'
          core.disabled = true
          go.disabled = true
          go.textContent = 'Connexion…'
          const card = doc?.querySelector<HTMLElement>('#card')
          if (card) card.hidden = true
        }
      } else {
        bridge.clearRestart()
        bridge.reset()
      }
    } else if (status === 'joining' && opponent) {
      bridge.syncProfiles()
      bridge.showOpponent()
    }

    if (status === 'idle') {
      statusTitle.textContent = feedback ? 'Recherche interrompue' : 'Prêt à jouer ?'
      statusDetail.textContent = feedback || 'Appuie sur le bouton pour chercher.'
      core.disabled = false
      core.setAttribute('aria-label', 'Lancer la recherche')
      go.disabled = false
      go.textContent = 'Chercher un joueur'
    }
  }, [feedback, frameReady, opponent, profiles, status])

  useEffect(() => () => {
    cleanupRef.current?.()
    appliedStatusRef.current = null
  }, [])

  return (
    <section className="matchmaking-profile-page" aria-label="Recherche d’un partenaire de jeu">
      <iframe
        ref={frameRef}
        className={`matchmaking-profile-frame${bridgeReady ? ' is-ready' : ''}`}
        data-preserve-document-theme="true"
        data-sync-appearance-theme="true"
        src="/recherche-profil.html?v=7"
        title="Recherche d’un partenaire de jeu"
        onLoad={() => setFrameReady(true)}
      />
      <button type="button" className="matchmaking-profile-back" onClick={onBack} aria-label="Retour au salon">
        <ArrowLeft size={21} />
        <span>Retour</span>
      </button>
      {pageError && <p className="matchmaking-profile-error" role="alert">{pageError}</p>}
    </section>
  )
}

function visibleProfilesForMatch(
  profiles: MatchmakingSearchProfile[],
  opponent: MatchmakingSearchProfile,
): MatchmakingSearchProfile[] {
  const candidates = profiles.slice(0, 6)
  if (!candidates.some((profile) => profile.name === opponent.name)) {
    candidates.unshift(opponent)
    candidates.length = Math.min(candidates.length, 6)
  }
  return candidates
}
