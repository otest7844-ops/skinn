type ChicagoWordmarkProps = {
  className?: string
}

export default function ChicagoWordmark({ className = '' }: ChicagoWordmarkProps) {
  return (
    <span className={`chicago-monogram ${className}`.trim()} role="img" aria-label="Chicago">
      <img
        className="chicago-monogram-art chicago-monogram-art--gemini"
        src="/images/gemini-chicago-hero.jpeg"
        alt=""
      />
    </span>
  )
}
