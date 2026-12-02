type SafariMascotProps = {
  className?: string
}

export default function SafariMascot({ className }: SafariMascotProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 120 120"
      role="img"
      aria-label="Mascotte safari"
    >
      <path d="M22 48 13 34l18 5M98 48l9-14-18 5" fill="#e88d24" stroke="#8a541d" strokeWidth="3" strokeLinejoin="round" />
      <path d="M18 61c0-25 18-43 42-43s42 18 42 43c0 25-18 43-42 43S18 86 18 61Z" fill="#f9a826" stroke="#8a541d" strokeWidth="3" />
      <path d="M32 68c3-10 12-15 28-15s25 5 28 15c-1 16-11 27-28 27S33 84 32 68Z" fill="#fff3d6" stroke="#d88b2d" strokeWidth="2" />
      <ellipse cx="43" cy="57" rx="4" ry="5" fill="#2b4a12" />
      <ellipse cx="77" cy="57" rx="4" ry="5" fill="#2b4a12" />
      <path d="m53 68 7-5 7 5-7 5z" fill="#e84f78" stroke="#a72e52" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M60 73v6m-8 2q8 8 16 0" fill="none" stroke="#8a541d" strokeWidth="2.5" strokeLinecap="round" />
      <path d="m27 48 7 3m59-3-7 3M41 25l5 8m28-8-5 8" fill="none" stroke="#d28320" strokeWidth="4" strokeLinecap="round" />
      <path d="M37 24c3-12 13-19 23-19s20 7 23 19H37Z" fill="#ef5b83" stroke="#a72e52" strokeWidth="3" strokeLinejoin="round" />
      <ellipse cx="60" cy="25" rx="34" ry="8" fill="#ef5b83" stroke="#a72e52" strokeWidth="3" />
    </svg>
  )
}
