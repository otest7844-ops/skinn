import { useId } from 'react'

type ChicagoMascotLogoProps = {
  animateEyes?: boolean
  className?: string
}

export default function ChicagoMascotLogo({
  animateEyes = false,
  className = '',
}: ChicagoMascotLogoProps) {
  const maskId = `chicago-mascot-${useId().replace(/:/g, '')}`

  return (
    <svg
      className={`chicago-mascot-logo ${animateEyes ? 'chicago-mascot-logo--blinking' : ''} ${className}`.trim()}
      viewBox="0 0 600 560"
      width="600"
      height="560"
      role="presentation"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="600" height="560">
          <rect width="600" height="560" fill="white" />
          <g className="chicago-mascot-logo__eyes" fill="black">
            <path d="M151 365 Q194 337 239 374 Q199 369 151 365Z" />
            <path d="m356 357 13 19 23-11-9 24 20 17-26-5-14 22-3-26-24-11 25-4Z" />
          </g>
          <path
            d="m166 344 39 42m-19-52 40 42"
            fill="none"
            stroke="black"
            strokeLinecap="round"
            strokeWidth="8"
          />
        </mask>
      </defs>
      <path
        d="M70 72 300 239 530 72 481 356 455 420 300 532 145 420 119 356Z"
        fill="currentColor"
        mask={`url(#${maskId})`}
      />
      <path
        d="m417 433 12-13 12 13m-20 8h16m-8-8v17"
        fill="none"
        stroke="var(--chicago-mascot-mark, #20d89c)"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="5"
      />
    </svg>
  )
}
