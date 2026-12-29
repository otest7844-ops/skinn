import './ChicagoHomeScreen.css'
import { useEffect } from 'react'

export default function ChicagoHomeScreen({ onFinish }: { onFinish: () => void }) {
  useEffect(() => {
    const timeout = window.setTimeout(onFinish, 7000)
    return () => window.clearTimeout(timeout)
  }, [onFinish])

  return (
    <main
      className="chicago-home-screen"
      aria-label="Accueil Chicago"
      onClick={onFinish}
    >
      <div className="chicago-home-screen__artwork-frame">
        <img
          className="chicago-home-screen__artwork"
          src="/images/gemini-chicago-hero.jpeg"
          alt="Chicago Arcade"
          fetchPriority="high"
        />
      </div>
      <span className="chicago-home-screen__rays" aria-hidden="true" />
    </main>
  )
}
