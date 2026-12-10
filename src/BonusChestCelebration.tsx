import { useEffect, useRef } from 'react'
import { Gift, X } from 'lucide-react'

type Props = {
  playerName: string
  campaignName: string
  amountPoints: number
  onClose: () => void
}

export default function BonusChestCelebration({
  playerName,
  campaignName,
  amountPoints,
  onClose,
}: Props) {
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    closeButtonRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      } else if (event.key === 'Tab') {
        event.preventDefault()
        closeButtonRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      previousFocus?.focus()
    }
  }, [onClose])

  return (
    <div className="bonus-chest-overlay">
      <section className="bonus-chest-celebration" role="dialog" aria-modal="true" aria-labelledby="bonus-chest-title">
        <button ref={closeButtonRef} className="bonus-chest-close" type="button" onClick={onClose} aria-label="Fermer la récompense">
          <X size={19} aria-hidden="true" />
        </button>
        <p className="bonus-chest-kicker">UNE SURPRISE POUR TOI</p>
        <div className="bonus-chest-scene" aria-hidden="true">
          <div className="bonus-reward-card">
            <span className="bonus-reward-seal"><Gift size={22} /></span>
            <small>{campaignName}</small>
            <strong>+{new Intl.NumberFormat('fr-FR').format(amountPoints)}</strong>
            <span>POINTS BONUS</span>
          </div>
          <div className="bonus-chest">
            <div className="bonus-chest-lid" />
            <div className="bonus-chest-base"><i /></div>
          </div>
          <span className="bonus-chest-glow" />
        </div>
        <h2 id="bonus-chest-title">Bonus reçu, {playerName} !</h2>
        <p className="bonus-chest-description">
          {new Intl.NumberFormat('fr-FR').format(amountPoints)} points ont été ajoutés à ton solde bonus.
        </p>
      </section>
    </div>
  )
}
