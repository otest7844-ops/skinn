import './ChicagoHomeScreen.css'

export default function ChicagoHomeScreen() {
  return (
    <main className="chicago-home-screen" aria-label="Accueil Chicago">
      <div className="chicago-home-screen__artwork-frame">
        <img
          className="chicago-home-screen__artwork"
          src="/images/chicago-home-screen.webp"
          alt="Chicago Arcade"
          fetchPriority="high"
        />
      </div>
      <span className="chicago-home-screen__rays" aria-hidden="true" />
    </main>
  )
}
