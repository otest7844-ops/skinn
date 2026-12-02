import { useEffect, useRef, useState } from 'react'
import { useLocalization } from './useLocalization'
import './SimpleIntro.css'

const INTRO_DURATION_MS = 2_800
const REDUCED_MOTION_DURATION_MS = 700

export default function SimpleIntro({ onEnter }: { onEnter: () => void }) {
  const { t } = useLocalization()
  const onEnterRef = useRef(onEnter)
  const [reducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    onEnterRef.current = onEnter
  }, [onEnter])

  useEffect(() => {
    const timer = window.setTimeout(
      () => onEnterRef.current(),
      reducedMotion ? REDUCED_MOTION_DURATION_MS : INTRO_DURATION_MS,
    )
    return () => window.clearTimeout(timer)
  }, [reducedMotion])

  return (
    <div className="spider-intro" role="status" aria-label={t('intro.loading')}>
      <img
        className="spider-intro-image"
        src="/images/spider-drop-logo.jpg"
        alt=""
        aria-hidden="true"
      />
      <span className="spider-intro-brand" aria-hidden="true">CHICAGO ARCADE</span>
    </div>
  )
}
