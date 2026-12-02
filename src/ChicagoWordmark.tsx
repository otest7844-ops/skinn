type ChicagoWordmarkProps = {
  className?: string
}

export default function ChicagoWordmark({ className = '' }: ChicagoWordmarkProps) {
  return (
    <span className={`chicago-monogram ${className}`.trim()} role="img" aria-label="Chicago">
      <img
        className="chicago-monogram-art"
        src="/images/chicago-monogram.png"
        alt=""
        width={672}
        height={337}
        decoding="async"
        draggable={false}
      />
    </span>
  )
}
