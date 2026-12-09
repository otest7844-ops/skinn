import { useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import ChicagoWordmark from './ChicagoWordmark'
import AppearanceThemeToggle from './AppearanceThemeToggle'
import { getMultiplayerUrl } from './multiplayer-url'
import './LoginScreen.css'

type Props = {
  onUserLogin: (name: string, id: string) => void
  onAccountCreated: (name: string, id: string) => void
  onAdminLogin: (token: string) => void
}

export default function LoginScreen({ onUserLogin, onAccountCreated, onAdminLogin }: Props) {
  const [mode, setMode] = useState<'login' | 'signup'>('signup')
  const [id, setId] = useState('')
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (mode === 'login' && id.trim() === '2008') {
        const response = await fetch(`${getMultiplayerUrl()}/api/admin/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: id.trim(), password }),
        })
        const result = await response.json().catch(() => null) as { error?: string; token?: string } | null
        if (!response.ok) {
          throw new Error(result?.error ?? 'Accès administrateur refusé.')
        }
        if (typeof result?.token !== 'string') throw new Error('Réponse de connexion administrateur invalide.')
        onAdminLogin(result.token)
        return
      }
      if (mode === 'signup') {
        const cleanId = id.trim()
        if (!/^[A-Za-z0-9_-]{4,20}$/.test(cleanId)) throw new Error('Utilisez un identifiant de 4 à 20 caractères.')
        const cleanEmail = email.trim().toLowerCase()
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('Saisissez une adresse e-mail valide.')
        if (password.length < 4) throw new Error('Le mot de passe doit contenir au moins 4 caractères.')
        if (password !== confirmPassword) throw new Error('Les mots de passe ne correspondent pas.')
        const saved = JSON.parse(window.localStorage.getItem('chicago-user-accounts') ?? '{}') as Record<string, {
          password: string
          name: string
          email?: string
          playerCard?: { displayName: string; issuedAt: string }
        }>
        if (saved[cleanId]) throw new Error('Cet identifiant existe déjà.')
        saved[cleanId] = {
          password,
          name: cleanId,
          email: cleanEmail,
          playerCard: { displayName: cleanId, issuedAt: new Date().toISOString() },
        }
        window.localStorage.setItem('chicago-user-accounts', JSON.stringify(saved))
        onAccountCreated(cleanId, cleanId)
        return
      }
      if (id.trim() === '20008' && password.trim() === '20088') {
        onUserLogin('Joueur 20008', id.trim())
        return
      }
      const saved = JSON.parse(window.localStorage.getItem('chicago-user-accounts') ?? '{}') as Record<string, { password: string; name: string; email?: string }>
      const account = saved[id.trim()]
      if (!account || account.password !== password.trim()) throw new Error('Identifiant ou mot de passe incorrect.')
      onUserLogin(account.name, id.trim())
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Connexion impossible.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-screen auth-screen--spider">
      <AppearanceThemeToggle className="appearance-theme-toggle appearance-theme-toggle--auth" />
      <header className="auth-brand-panel">
        <ChicagoWordmark className="auth-brand-mark" />
      </header>
      <section className="auth-panel" aria-label="Connexion et inscription Chicago Arcade">
        <div className="auth-panel-inner">
          <h1 className="auth-sr-only">{mode === 'signup' ? 'Créer un compte' : 'Se connecter'}</h1>
          <div className="auth-mode-switch" role="group" aria-label="Choisir une action">
            <button
              type="button"
              className={mode === 'login' ? 'is-active' : ''}
              aria-pressed={mode === 'login'}
              onClick={() => { setMode('login'); setError('') }}
            >
              Se connecter
            </button>
            <button
              type="button"
              className={mode === 'signup' ? 'is-active' : ''}
              aria-pressed={mode === 'signup'}
              onClick={() => { setMode('signup'); setError('') }}
            >
              S’inscrire
            </button>
          </div>
          <form onSubmit={handleSubmit} className="auth-form">
            <label className="auth-field">
              <span>Nom d’utilisateur</span>
              <input
                value={id}
                onChange={(event) => setId(event.target.value)}
                autoComplete="username"
                minLength={mode === 'signup' ? 4 : undefined}
                maxLength={mode === 'signup' ? 20 : undefined}
                required
              />
            </label>
            {mode === 'signup' && (
              <label className="auth-field">
                <span>E-mail</span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  required
                />
              </label>
            )}
            <label className="auth-field">
              <span>Mot de passe</span>
              <div className="auth-password">
                <input
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  minLength={mode === 'signup' ? 4 : undefined}
                  required
                />
                <button
                  className="auth-visibility"
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            {mode === 'signup' && (
              <label className="auth-field">
                <span>Confirmer le mot de passe</span>
                <input
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={4}
                  required
                />
              </label>
            )}
            {error && <div className="auth-error" role="alert">{error}</div>}
            <button className="auth-submit" type="submit" disabled={loading}>
              {loading ? 'Veuillez patienter…' : mode === 'signup' ? 'Créer mon compte' : 'Se connecter'}
            </button>
          </form>
        </div>
      </section>
    </main>
  )
}
