import ChicagoMascotLogo from './ChicagoMascotLogo'

type ChicagoWordmarkProps = {
  className?: string
}

export default function ChicagoWordmark({ className = '' }: ChicagoWordmarkProps) {
  return (
    <span className={`chicago-monogram ${className}`.trim()} role="img" aria-label="Chicago">
      <ChicagoMascotLogo className="chicago-monogram-art" />
    </span>
  )
}
