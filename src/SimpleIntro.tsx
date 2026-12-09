import { useEffect, useRef, useState } from 'react'
import { useLocalization } from './useLocalization'
import './SimpleIntro.css'

const INTRO_DURATION_MS = 2600
const REDUCED_MOTION_DURATION_MS = 250

export default function SimpleIntro({ onEnter }: { onEnter: () => void }) {
  const { t } = useLocalization()
  const onEnterRef = useRef(onEnter)
  const [reducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [progress, setProgress] = useState(1)

  useEffect(() => {
    onEnterRef.current = onEnter
  }, [onEnter])

  useEffect(() => {
    const duration = reducedMotion ? REDUCED_MOTION_DURATION_MS : INTRO_DURATION_MS
    const progressTimer = window.setInterval(
      () => setProgress((current) => Math.min(current + 1, 5)),
      duration / 5,
    )
    const timer = window.setTimeout(
      () => {
        setProgress(5)
        onEnterRef.current()
      },
      duration,
    )
    return () => {
      window.clearInterval(progressTimer)
      window.clearTimeout(timer)
    }
  }, [reducedMotion])

  return (
    <div className="spider-intro" role="status" aria-label={t('intro.loading')}>
      <div className="spider-intro-emblem" aria-hidden="true">
        <span className="spider-intro-rays" />
        <div className="spider-intro-seal">
          <img
            className="spider-intro-logo"
            src="/images/chicago-tribal-red-gold.webp"
            alt="Chicago"
            width={1024}
            height={683}
            fetchPriority="high"
          />
        </div>
      </div>
      <div
        className="spider-intro-progress"
        role="progressbar"
        aria-label={t('intro.loading')}
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={progress}
      >
        {Array.from({ length: 5 }, (_, index) => (
          <span className={index < progress ? 'is-filled' : ''} key={index} aria-hidden="true" />
        ))}
      </div>
    </div>
  )
}
