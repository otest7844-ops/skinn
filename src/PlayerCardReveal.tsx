import { Download, Share2 } from 'lucide-react'
import { useState } from 'react'
import './PlayerCardReveal.css'

type Props = {
  playerName: string
  onDone: () => void
}

function escapeXml(value: string) {
  const escapes: Record<string, string> = {
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    "'": '&apos;',
    '"': '&quot;',
  }
  return value.replace(/[<>&'"]/g, (character) => escapes[character] ?? character)
}

function getPlayerNameFontSize(playerName: string) {
  return Math.round(Math.min(86, 980 / (Math.max(1, playerName.length) * 0.95)))
}

function createCardSvg(playerName: string) {
  const safeName = escapeXml(playerName)
  const nameFontSize = getPlayerNameFontSize(playerName)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="720" viewBox="0 0 1200 720">
  <defs>
    <linearGradient id="card" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#292062"/><stop offset="1" stop-color="#100f2b"/></linearGradient>
    <pattern id="pixels" width="72" height="72" patternUnits="userSpaceOnUse"><rect width="72" height="72" fill="none"/><rect x="4" y="4" width="30" height="30" fill="#8068ff" opacity=".10"/><rect x="40" y="40" width="25" height="25" fill="#8068ff" opacity=".12"/></pattern>
  </defs>
  <rect width="1200" height="720" rx="34" fill="#11111b"/>
  <rect x="12" y="12" width="1176" height="696" rx="26" fill="url(#card)" stroke="#ffda45" stroke-width="4"/>
  <rect x="30" y="30" width="1140" height="660" rx="18" fill="url(#pixels)"/>
  <path d="M56 126V56h70M1144 594v70h-70" fill="none" stroke="#ffda45" stroke-width="8"/>
  <text x="78" y="112" fill="#d2caff" font-family="Arial,sans-serif" font-size="26" font-weight="700" letter-spacing="8">CHICAGO ARCADE</text>
  <text x="1120" y="112" text-anchor="end" fill="#aaa2d4" font-family="Arial,sans-serif" font-size="18" letter-spacing="5">PLAYER CARD</text>
  <text x="600" y="355" text-anchor="middle" fill="#ffd93d" font-family="Arial,sans-serif" font-size="44" font-weight="700">@</text>
  <text x="600" y="445" text-anchor="middle" fill="#fff" font-family="Arial,sans-serif" font-size="${nameFontSize}" font-weight="800">${safeName}</text>
  <path d="M100 520h1000" stroke="#ffffff" stroke-opacity=".18" stroke-width="2"/>
  <text x="100" y="590" fill="#aaa2d4" font-family="Arial,sans-serif" font-size="18" letter-spacing="5">IDENTITÉ</text>
  <text x="100" y="635" fill="#fff" font-family="Arial,sans-serif" font-size="27" font-weight="700" letter-spacing="4">MEMBRE CHICAGO ARCADE</text>
  <text x="1100" y="635" text-anchor="end" fill="#ffd93d" font-family="Arial,sans-serif" font-size="22" font-weight="700" letter-spacing="4">C'EST À TOI</text>
</svg>`
}

export default function PlayerCardReveal({ playerName, onDone }: Props) {
  const [message, setMessage] = useState('')
  const nameFontSize = getPlayerNameFontSize(playerName)

  function downloadCard() {
    const blob = new Blob([createCardSvg(playerName)], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `chicago-card-${playerName}.svg`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMessage('Carte téléchargée.')
  }

  async function shareCard() {
    if (!navigator.share) {
      setMessage('Le partage natif n’est pas disponible sur cet appareil. Télécharge la carte pour la partager.')
      return
    }
    try {
      await navigator.share({
        title: 'Ma carte Chicago Arcade',
        text: `Je viens de rejoindre Chicago Arcade avec @${playerName}.`,
        url: window.location.origin,
      })
      setMessage('Carte partagée.')
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      setMessage('Impossible de partager la carte pour le moment.')
    }
  }

  return (
    <main className="player-card-page" aria-labelledby="player-card-heading">
      <section className="player-card-panel">
        <p className="player-card-kicker">— COMPTE CRÉÉ —</p>
        <h1 id="player-card-heading">C’EST À TOI</h1>
        <p className="player-card-intro">Ta carte personnelle Chicago Arcade est prête.</p>

        <svg
          className="player-card-art"
          viewBox="0 0 1200 720"
          role="img"
          aria-label={`Carte Chicago Arcade de ${playerName}`}
        >
          <defs>
            <linearGradient id="player-card-fill" x1="0" y1="0" x2="1" y2="1">
              <stop stopColor="#292062" />
              <stop offset="1" stopColor="#100f2b" />
            </linearGradient>
            <pattern id="player-card-pixels" width="72" height="72" patternUnits="userSpaceOnUse">
              <rect x="4" y="4" width="30" height="30" fill="#8068ff" opacity=".10" />
              <rect x="40" y="40" width="25" height="25" fill="#8068ff" opacity=".12" />
            </pattern>
          </defs>
          <rect x="12" y="12" width="1176" height="696" rx="26" fill="url(#player-card-fill)" stroke="#ffda45" strokeWidth="4" />
          <rect x="30" y="30" width="1140" height="660" rx="18" fill="url(#player-card-pixels)" />
          <path d="M56 126V56h70M1144 594v70h-70" fill="none" stroke="#ffda45" strokeWidth="8" />
          <text x="78" y="112" fill="#d2caff" fontFamily="Arial, sans-serif" fontSize="26" fontWeight="700" letterSpacing="8">CHICAGO ARCADE</text>
          <text x="1120" y="112" textAnchor="end" fill="#aaa2d4" fontFamily="Arial, sans-serif" fontSize="18" letterSpacing="5">PLAYER CARD</text>
          <text x="600" y="355" textAnchor="middle" fill="#ffd93d" fontFamily="Arial, sans-serif" fontSize="44" fontWeight="700">@</text>
          <text x="600" y="445" textAnchor="middle" fill="#fff" fontFamily="Arial, sans-serif" fontSize={nameFontSize} fontWeight="800">{playerName}</text>
          <path d="M100 520h1000" stroke="#fff" strokeOpacity=".18" strokeWidth="2" />
          <text x="100" y="590" fill="#aaa2d4" fontFamily="Arial, sans-serif" fontSize="18" letterSpacing="5">IDENTITÉ</text>
          <text x="100" y="635" fill="#fff" fontFamily="Arial, sans-serif" fontSize="27" fontWeight="700" letterSpacing="4">MEMBRE CHICAGO ARCADE</text>
          <text x="1100" y="635" textAnchor="end" fill="#ffd93d" fontFamily="Arial, sans-serif" fontSize="22" fontWeight="700" letterSpacing="4">C’EST À TOI</text>
        </svg>

        <div className="player-card-actions">
          <button type="button" className="player-card-secondary" onClick={() => void shareCard()}>
            <Share2 size={19} aria-hidden="true" />
            Partager
          </button>
          <button type="button" className="player-card-secondary" onClick={downloadCard}>
            <Download size={19} aria-hidden="true" />
            Télécharger
          </button>
        </div>
        <p className="player-card-handle">@{playerName}</p>
        <button type="button" className="player-card-done" onClick={onDone}>Continuer</button>
        <p className="player-card-message" role="status" aria-live="polite">{message}</p>
      </section>
    </main>
  )
}
