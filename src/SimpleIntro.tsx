import { useEffect, useState } from 'react'
import { useLocalization } from './useLocalization'
import './SimpleIntro.css'

export default function SimpleIntro({ durationMs }: { durationMs: number }) {
  const { t } = useLocalization()
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    let startedAt: number | null = null
    let previousProgress = 0
    let frameId = 0
    const duration = Math.max(1, durationMs)

    const updateProgress = (timestamp: number) => {
      startedAt ??= timestamp
      const nextProgress = Math.min(7, Math.floor(((timestamp - startedAt) / duration) * 7))
      if (nextProgress !== previousProgress) {
        previousProgress = nextProgress
        setProgress(nextProgress)
      }
      if (nextProgress < 7) frameId = window.requestAnimationFrame(updateProgress)
    }

    frameId = window.requestAnimationFrame(updateProgress)
    return () => window.cancelAnimationFrame(frameId)
  }, [durationMs])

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
        aria-valuemax={7}
        aria-valuenow={progress}
      >
        {Array.from({ length: 7 }, (_, index) => (
          <span className={index < progress ? 'is-filled' : ''} key={index} aria-hidden="true" />
        ))}
      </div>
    </div>
  )
}
