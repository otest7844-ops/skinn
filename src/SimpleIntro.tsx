import { useEffect } from 'react'
import { useLocalization } from './useLocalization'

const INTRO_DURATION_MS = 3_900

export default function SimpleIntro({ onEnter }: { onEnter: () => void }) {
  const { t } = useLocalization()
  useEffect(() => {
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 700
      : INTRO_DURATION_MS
    const timer = window.setTimeout(onEnter, duration)
    return () => window.clearTimeout(timer)
  }, [onEnter])

  return (
    <div className="chrome-intro fixed inset-0 z-[150] flex flex-col items-center justify-center overflow-hidden">
      <svg
        className="chicago-ink-scene"
        viewBox="350 70 650 300"
        role="img"
        aria-label="Chicago écrit à l’encre"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="intro-ink" x1="0" x2="1" y1="0" y2="1">
            <stop stopColor="#ffffff" />
            <stop offset=".48" stopColor="#d4d4d8" />
            <stop offset="1" stopColor="#ffffff" />
          </linearGradient>
          <filter id="intro-ink-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <text
          className="intro-ink-word"
          x="675"
          y="235"
          textAnchor="middle"
          textLength="545"
          lengthAdjust="spacingAndGlyphs"
          fill="url(#intro-ink)"
          stroke="#ffffff"
          strokeWidth="1.25"
          paintOrder="stroke"
          fontFamily="'Segoe Script', 'Brush Script MT', 'URW Chancery L', cursive"
          fontSize="156"
          fontStyle="italic"
        >
          Chicago
        </text>
        <text className="intro-arabic-name" x="680" y="323" textAnchor="middle" direction="rtl">
          شيكاغو
        </text>

      </svg>

      <div className="chrome-intro-caption">
        <span className="chrome-intro-rule" />
        <span>{t('intro.caption')}</span>
        <span className="chrome-intro-rule" />
      </div>
      <div className="chrome-loading-dots" role="status" aria-label={t('intro.loading')}>
        {Array.from({ length: 5 }, (_, index) => (
          <span
            key={index}
            className="chrome-loading-dot"
            style={{ animationDelay: `${index * 120}ms` }}
          />
        ))}
      </div>
    </div>
  )
}
