import { useState, type FormEvent } from 'react'
import { Apple, ArrowLeft, Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react'
import { getAuthApiBaseUrl } from './multiplayer-url'
import './WelcomeLoginPage.css'

type Account = {
  id: string
  name: string
  country: string
}

function isAccount(value: unknown): value is Account {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && 'id' in value && typeof value.id === 'string'
    && 'name' in value && typeof value.name === 'string'
    && 'country' in value && typeof value.country === 'string'
}

function parseLoginResponse(body: string, status: number): { account?: Account; error?: string } {
  if (!body.trim()) {
    throw new Error(`Le serveur de connexion n’a renvoyé aucune réponse (HTTP ${status}).`)
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(body)
  } catch {
    throw new Error(`Le serveur de connexion a renvoyé une réponse invalide (HTTP ${status}).`)
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`Le serveur de connexion a renvoyé une réponse invalide (HTTP ${status}).`)
  }

  return {
    account: 'account' in parsed && isAccount(parsed.account) ? parsed.account : undefined,
    error: 'error' in parsed && typeof parsed.error === 'string' ? parsed.error : undefined,
  }
}

const socialProviders = ['Facebook', 'Google', 'Apple'] as const

export default function WelcomeLoginPage({
  onAuthenticated,
}: {
  onAuthenticated: (account: Account) => void
}) {
  const [view, setView] = useState<'welcome' | 'login'>('welcome')
  const [id, setId] = useState('17')
  const [password, setPassword] = useState('2008')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 10_000)

    try {
      const response = await fetch(`${getAuthApiBaseUrl()}/api/auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: id.trim(), password }),
        signal: controller.signal,
      })
      const result = parseLoginResponse(await response.text(), response.status)
      if (!response.ok) throw new Error(result.error ?? 'La connexion a échoué.')
      if (!result.account) throw new Error('Le serveur n’a pas confirmé le compte.')
      onAuthenticated(result.account)
    } catch (requestError) {
      setError(controller.signal.aborted
        ? 'Le serveur de connexion ne répond pas. Réessayez.'
        : requestError instanceof TypeError
          ? 'Impossible de joindre le serveur de connexion.'
          : requestError instanceof Error
            ? requestError.message
            : 'La connexion a échoué. Réessayez.')
    } finally {
      window.clearTimeout(timeout)
      setBusy(false)
    }
  }

  function openLogin() {
    setError('')
    setNotice('')
    setView('login')
  }

  return (
    <main className="welcome-login-page">
      <div className="welcome-login-orbit welcome-login-orbit-one" aria-hidden="true" />
      <div className="welcome-login-orbit welcome-login-orbit-two" aria-hidden="true" />
      <section className="welcome-login-device" aria-label="Chicago Arcade">
        <div className="welcome-login-status" aria-hidden="true">
          <span>9:41</span>
          <span className="welcome-login-status-icons"><i /><i /><i /></span>
        </div>

        <div className="welcome-login-art" aria-hidden="true">
          <span className="welcome-login-art-ribbon welcome-login-art-ribbon-left" />
          <span className="welcome-login-art-ribbon welcome-login-art-ribbon-right" />
          <span className="welcome-login-toy toy-one">🧸</span>
          <span className="welcome-login-toy toy-two">🎮</span>
          <span className="welcome-login-toy toy-three">🐰</span>
          <span className="welcome-login-toy toy-four">🎲</span>
          <span className="welcome-login-toy toy-five">🏆</span>
          <span className="welcome-login-toy toy-six">🦊</span>
          <span className="welcome-login-toy toy-seven">⚽</span>
          <span className="welcome-login-toy toy-eight">✨</span>
          <span className="welcome-login-art-glow" />
        </div>

        {view === 'welcome' ? (
          <div className="welcome-login-content welcome-login-content-home">
            <p className="welcome-login-brand">CHICAGO</p>
            <h1 id="welcome-login-title">WELCOME</h1>
            <p className="welcome-login-subtitle">Jouez · Gagnez · Profitez</p>

            <div className="welcome-login-actions">
              <button
                type="button"
                className="welcome-login-submit welcome-login-signup"
                onClick={() => setNotice('La création de compte n’est pas activée dans cette démo.')}
              >
                SIGN UP
              </button>
              <button
                type="button"
                className="welcome-login-submit welcome-login-login"
                onClick={openLogin}
              >
                LOGIN
              </button>
            </div>

            {notice && <p className="welcome-login-notice" role="status">{notice}</p>}

            <div className="welcome-login-social-heading">
              <span />
              <span>Or login with</span>
              <span />
            </div>
            <div className="welcome-login-socials" aria-label="Autres options de connexion">
              {socialProviders.map((provider) => (
                <button
                  type="button"
                  className="welcome-login-social"
                  key={provider}
                  aria-label={`Continuer avec ${provider}`}
                  onClick={() => setNotice(`La connexion ${provider} n’est pas configurée dans cette démo.`)}
                >
                  {provider === 'Facebook'
                    ? <span className="welcome-login-facebook" aria-hidden="true">f</span>
                    : provider === 'Google'
                      ? <span className="welcome-login-google" aria-hidden="true">G</span>
                      : <Apple size={19} fill="currentColor" aria-hidden="true" />}
                </button>
              ))}
            </div>
            <p className="welcome-login-existing">
              Already have an account?{' '}
              <button type="button" onClick={openLogin}>Login</button>
            </p>
          </div>
        ) : (
          <div className="welcome-login-content welcome-login-content-form">
            <button type="button" className="welcome-login-back" onClick={() => setView('welcome')}>
              <ArrowLeft size={17} aria-hidden="true" />
              Retour
            </button>
            <h1 id="welcome-login-title">LOGIN</h1>
            <p className="welcome-login-subtitle">Accès temporaire à la démo</p>

            <form onSubmit={submit}>
              <label className="welcome-login-label" htmlFor="welcome-login-id">Identifiant</label>
              <div className="welcome-login-input-wrap">
                <UserRound size={18} aria-hidden="true" />
                <input
                  autoComplete="username"
                  id="welcome-login-id"
                  inputMode="numeric"
                  value={id}
                  onChange={(event) => setId(event.target.value)}
                  required
                />
              </div>

              <label className="welcome-login-label" htmlFor="welcome-login-password">Mot de passe</label>
              <div className="welcome-login-input-wrap">
                <LockKeyhole size={18} aria-hidden="true" />
                <input
                  autoComplete="current-password"
                  id="welcome-login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button
                  type="button"
                  className="welcome-login-reveal"
                  aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              {error && <p className="welcome-login-error" role="alert">{error}</p>}

              <button className="welcome-login-submit welcome-login-login" type="submit" disabled={busy}>
                {busy ? 'Connexion…' : 'LOGIN'}
              </button>
            </form>

            <p className="welcome-login-existing">
              New to Chicago?{' '}
              <button
                type="button"
                onClick={() => setNotice('La création de compte n’est pas activée dans cette démo.')}
              >
                Sign up
              </button>
            </p>
            {notice && <p className="welcome-login-notice" role="status">{notice}</p>}
          </div>
        )}
      </section>
    </main>
  )
}
