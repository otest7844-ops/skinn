import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { Archive, Clock3, Gift, Link2, LoaderCircle, Search, ShieldAlert, Trash2, UserRound, UsersRound, X } from 'lucide-react'
import { getMultiplayerUrl } from './multiplayer-url'

type BranchUser = {
  id: string
  name: string
  createdAt: string
  gender: string | null
  age: number | null
  avatar: string | null
  active: boolean
  suspended: boolean
  netGains: number
  gamesPlayed: number
  gamesWon: number
  gamesLost: number
  bonusBalance: number
  totalBonusAwarded: number
  registrationDayTopGame: string | null
  withdrawalCount: number | null
  walletBalance: number | null
}

type BonusCampaign = {
  id: string
  name: string
  amountPoints: number
  enabled: boolean
  createdAt: string
}

type BonusLink = {
  id: string
  accountId: string
  accountName: string
  accountAvatar: string | null
  campaignId: string
  campaignName: string
  amountPoints: number
  createdAt: string
  expiresAt: string | null
  status: 'active' | 'expired' | 'disconnected'
}

type AuditEvent = {
  id: string
  action: string
  targetId: string | null
  details: Record<string, unknown>
  createdAt: string
}

type BranchState = {
  users: BranchUser[]
  campaigns: BonusCampaign[]
  links: BonusLink[]
  audit: AuditEvent[]
  totalUsers: number
}

type Props = { adminToken: string }
type PendingAction =
  | { kind: 'award'; userId: string; campaignId: string }
  | { kind: 'suspend'; userId: string }

const durationOptions = [
  { label: 'Sans expiration', value: '' },
  { label: '10 secondes', value: '10' },
  { label: '1 minute', value: '60' },
  { label: '1 heure', value: '3600' },
  { label: '24 heures', value: '86400' },
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isBranchState(value: unknown): value is BranchState {
  return isRecord(value)
    && Array.isArray(value.users)
    && Array.isArray(value.campaigns)
    && Array.isArray(value.links)
    && Array.isArray(value.audit)
    && typeof value.totalUsers === 'number'
}

function formatPoints(value: number) {
  return `${new Intl.NumberFormat('fr-FR').format(value)} pts`
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })
}

export default function AdminBranches({ adminToken }: Props) {
  const [state, setState] = useState<BranchState | null>(null)
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [campaignName, setCampaignName] = useState('')
  const [campaignPoints, setCampaignPoints] = useState('500')
  const [duration, setDuration] = useState('')
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [busy, setBusy] = useState(false)
  const [trashOpen, setTrashOpen] = useState(false)
  const actionDialogRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!pendingAction) return
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    actionDialogRef.current?.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus()
    const keepFocusInDialog = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const buttons = actionDialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])')
      if (!buttons?.length) return
      const first = buttons[0]
      const last = buttons[buttons.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first?.focus()
      }
    }
    window.addEventListener('keydown', keepFocusInDialog)
    return () => {
      window.removeEventListener('keydown', keepFocusInDialog)
      previousFocus?.focus()
    }
  }, [pendingAction])

  const refresh = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch(`${getMultiplayerUrl()}/api/admin/branches`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      cache: 'no-store',
      signal,
    })
    const payload: unknown = await response.json().catch(() => null)
    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Le serveur actif ne connaît pas encore la fonction Branches. Redémarre le serveur API, puis reconnecte-toi.')
      }
      throw new Error(isRecord(payload) && typeof payload.error === 'string'
        ? payload.error
        : 'Impossible de charger le graphe.')
    }
    if (!isBranchState(payload)) throw new Error('Données de branches invalides.')
    setState(payload)
    setSelectedUserId((current) => current && payload.users.some((user) => user.id === current)
      ? current
      : payload.users.find((user) => !user.suspended)?.id ?? payload.users[0]?.id ?? null)
  }, [adminToken])

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    const load = async () => {
      try {
        await refresh(controller.signal)
        if (active) setError('')
      } catch (reason) {
        if (active && !controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : 'Impossible de charger le graphe.')
        }
      } finally {
        if (active && !controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    const interval = window.setInterval(() => void load(), 30_000)
    return () => {
      active = false
      controller.abort()
      window.clearInterval(interval)
    }
  }, [refresh, reloadKey])

  const filteredUsers = useMemo(() => {
    if (!state) return []
    const query = search.trim().toLocaleLowerCase('fr-FR')
    return state.users.filter((user) => !user.suspended
      && (!query || user.name.toLocaleLowerCase('fr-FR').includes(query) || user.id.includes(query)))
  }, [search, state])
  const suspendedUsers = state?.users.filter((user) => user.suspended) ?? []
  const selectedUser = state?.users.find((user) => user.id === selectedUserId) ?? null
  const activeLinks = state?.links.filter((link) => link.status === 'active') ?? []
  const wires = activeLinks.map((link, index) => {
    const userIndex = filteredUsers.findIndex((user) => user.id === link.accountId)
    const campaignIndex = state?.campaigns.findIndex((campaign) => campaign.id === link.campaignId) ?? -1
    const y1 = 44 + ((Math.max(0, userIndex) + index) % Math.max(1, filteredUsers.length)) * 18
    const y2 = 44 + ((Math.max(0, campaignIndex) + index) % Math.max(1, state?.campaigns.length ?? 1)) * 36
    return { link, y1: Math.min(410, y1), y2: Math.min(410, y2) }
  })

  async function sendAdminRequest(path: string, method: 'POST', body: unknown) {
    const response = await fetch(`${getMultiplayerUrl()}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })
    const payload: unknown = response.status === 204 ? null : await response.json().catch(() => null)
    if (!response.ok) {
      throw new Error(isRecord(payload) && typeof payload.error === 'string'
        ? payload.error
        : 'L’opération administrateur a échoué.')
    }
    return payload
  }

  async function createCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await sendAdminRequest('/api/admin/branches/bonuses', 'POST', {
        name: campaignName,
        amountPoints: Number(campaignPoints),
      })
      setCampaignName('')
      setSuccess('Bonus créé. Glisse-le sur un profil pour l’attribuer.')
      await refresh()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible de créer le bonus.')
    } finally {
      setBusy(false)
    }
  }

  async function awardBonus(userId: string, campaignId: string) {
    if (busy) return
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await sendAdminRequest('/api/admin/branches/links', 'POST', {
        accountId: userId,
        campaignId,
        durationSeconds: duration ? Number(duration) : null,
      })
      const campaign = state?.campaigns.find((item) => item.id === campaignId)
      const user = state?.users.find((item) => item.id === userId)
      setSuccess(`${campaign?.name ?? 'Bonus'} attribué à ${user?.name ?? 'ce profil'}.`)
      setPendingAction(null)
      await refresh()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible d’attribuer le bonus.')
    } finally {
      setBusy(false)
    }
  }

  async function setSuspended(userId: string, suspended: boolean) {
    if (busy) return
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await sendAdminRequest(`/api/admin/branches/users/${encodeURIComponent(userId)}/suspension`, 'POST', { suspended })
      setSuccess(suspended ? 'Profil placé en suspension.' : 'Profil restauré dans les joueurs actifs.')
      setPendingAction(null)
      setTrashOpen(false)
      await refresh()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible de modifier la suspension.')
    } finally {
      setBusy(false)
    }
  }

  async function disconnectLink(linkId: string) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await sendAdminRequest(`/api/admin/branches/links/${encodeURIComponent(linkId)}/disconnect`, 'POST', {})
      setSuccess('Liaison rompue. Les points déjà attribués restent acquis.')
      await refresh()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible de rompre la liaison.')
    } finally {
      setBusy(false)
    }
  }

  function onProfileDragStart(event: DragEvent<HTMLButtonElement>, userId: string) {
    event.dataTransfer.setData('text/plain', userId)
    event.dataTransfer.effectAllowed = 'move'
    setSelectedUserId(userId)
  }

  function onBonusDrop(event: DragEvent<HTMLElement>, campaignId: string) {
    event.preventDefault()
    const userId = event.dataTransfer.getData('text/plain')
    if (userId) setPendingAction({ kind: 'award', userId, campaignId })
  }

  function onTrashDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault()
    setTrashOpen(false)
    const userId = event.dataTransfer.getData('text/plain')
    if (userId) setPendingAction({ kind: 'suspend', userId })
  }

  return (
    <div className="admin-branches">
      <header className="admin-branches-intro">
        <div>
          <span className="admin-eyebrow">AUTOMATISATIONS VISUELLES</span>
          <h2>Branches de liaison</h2>
          <p>Relie un profil à un bonus; les points sont crédités une seule fois et journalisés.</p>
        </div>
        <span className="admin-branches-total"><UsersRound size={17} />{state?.totalUsers ?? 0} profils</span>
      </header>

      {error && state && <p className="admin-branch-message is-error" role="alert">{error}</p>}
      {success && state && <p className="admin-branch-message is-success" role="status">{success}</p>}

      {!state ? (
        loading ? (
          <div className="admin-loading" role="status"><LoaderCircle size={18} /> Chargement des profils…</div>
        ) : (
          <div className="admin-branch-load-error" role="alert">
            <p className="admin-branch-message is-error">{error || 'Impossible de charger le graphe.'}</p>
            <button
              type="button"
              onClick={() => {
                setError('')
                setLoading(true)
                setReloadKey((current) => current + 1)
              }}
            >
              Réessayer
            </button>
          </div>
        )
      ) : (
        <>
          <section className="admin-branch-canvas" aria-label="Graphe des profils et bonus">
            <svg className="admin-branch-wires" viewBox="0 0 1000 460" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id="admin-branch-wire" x1="0" x2="1">
                  <stop offset="0" stopColor="#f6c52f" />
                  <stop offset="1" stopColor="#45c99a" />
                </linearGradient>
              </defs>
              {wires.map(({ link, y1, y2 }) => (
                <path key={link.id} d={`M 410 ${y1} C 470 ${y1}, 530 ${y2}, 590 ${y2}`} />
              ))}
            </svg>

            <section className="admin-branch-zone admin-branch-zone--profiles" aria-labelledby="admin-branch-profiles-title">
              <header>
                <div><UsersRound size={17} /><h3 id="admin-branch-profiles-title">Profils</h3></div>
                <span>{filteredUsers.length}{search ? ` / ${state.totalUsers}` : ''}</span>
              </header>
              <label className="admin-branch-search">
                <Search size={15} aria-hidden="true" />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Chercher pseudo ou ID" />
              </label>
              <div className="admin-profile-orbit">
                {filteredUsers.length ? filteredUsers.map((user) => (
                  <button
                    type="button"
                    key={user.id}
                    draggable
                    className={`admin-branch-user${selectedUserId === user.id ? ' is-selected' : ''}${user.active ? ' is-online' : ''}`}
                    aria-label={`Sélectionner ${user.name}, ${user.active ? 'en ligne' : 'hors ligne'}`}
                    aria-pressed={selectedUserId === user.id}
                    onClick={() => setSelectedUserId(user.id)}
                    onDragStart={(event) => onProfileDragStart(event, user.id)}
                  >
                    <span className="admin-branch-avatar">
                      {user.avatar ? <img src={user.avatar} alt="" /> : <UserRound size={18} aria-hidden="true" />}
                    </span>
                    <small>{user.name}</small>
                  </button>
                )) : <p className="admin-branch-empty">Aucun profil correspondant.</p>}
              </div>
              <p className="admin-branch-hint">Glisse un profil vers un bonus ou la corbeille.</p>
            </section>

            <section className="admin-branch-zone admin-branch-zone--bonuses" aria-labelledby="admin-branch-bonuses-title">
              <header>
                <div><Gift size={17} /><h3 id="admin-branch-bonuses-title">Bonus</h3></div>
                <span>{state.campaigns.length} offres</span>
              </header>
              <div className="admin-bonus-orbit">
                {state.campaigns.filter((campaign) => campaign.enabled).map((campaign) => (
                  <button
                    type="button"
                    key={campaign.id}
                    className="admin-branch-bonus"
                    onClick={() => selectedUser && !selectedUser.suspended
                      ? setPendingAction({ kind: 'award', userId: selectedUser.id, campaignId: campaign.id })
                      : setError('Sélectionne d’abord un profil actif.')}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => onBonusDrop(event, campaign.id)}
                    aria-label={`Relier ${campaign.name}, valeur ${formatPoints(campaign.amountPoints)}`}
                  >
                    <span className="admin-branch-gift-icon"><Gift size={18} aria-hidden="true" /></span>
                    <strong>{campaign.name}</strong>
                    <small>{formatPoints(campaign.amountPoints)}</small>
                  </button>
                ))}
                {state.campaigns.length === 0 && <p className="admin-branch-empty">Crée ton premier bonus ci-dessous.</p>}
              </div>
              <p className="admin-branch-hint">Clique sur un cadeau après avoir sélectionné un profil, ou dépose un profil ici.</p>
            </section>
          </section>

          <section className="admin-branch-detail-grid">
            <article className="admin-panel admin-branch-profile-detail">
              <header className="admin-panel-heading">
                <div><span>Détails du profil</span><small>Informations conservées sur le serveur</small></div>
                {selectedUser?.suspended && <span className="admin-branch-status is-suspended">Suspendu</span>}
              </header>
              {selectedUser ? (
                <>
                  <div className="admin-branch-identity">
                    <span className="admin-branch-detail-avatar">
                      {selectedUser.avatar ? <img src={selectedUser.avatar} alt="" /> : <UserRound size={24} aria-hidden="true" />}
                    </span>
                    <div><strong>{selectedUser.name}</strong><small>ID {selectedUser.id} · {selectedUser.active ? 'En ligne' : 'Hors ligne'}</small></div>
                  </div>
                  <dl className="admin-branch-stats">
                    <div><dt>Inscription</dt><dd>{formatDate(selectedUser.createdAt)}</dd></div>
                    <div><dt>Âge / genre</dt><dd>{selectedUser.age ? `${selectedUser.age} ans` : 'Non renseigné'} · {selectedUser.gender ?? 'Non renseigné'}</dd></div>
                    <div><dt>Jeu le + joué le jour d’inscription</dt><dd>{selectedUser.registrationDayTopGame ?? 'Aucune partie enregistrée ce jour-là'}</dd></div>
                    <div><dt>Parties · gagnées / perdues</dt><dd>{selectedUser.gamesPlayed} · {selectedUser.gamesWon} / {selectedUser.gamesLost}</dd></div>
                    <div><dt>Bénéfice net de jeu</dt><dd>{formatPoints(selectedUser.netGains)}</dd></div>
                    <div><dt>Points bonus · attribués au total</dt><dd>{formatPoints(selectedUser.bonusBalance)} · {formatPoints(selectedUser.totalBonusAwarded)}</dd></div>
                    <div><dt>Solde portefeuille / retraits</dt><dd>{selectedUser.walletBalance === null ? 'Non suivis côté serveur' : formatPoints(selectedUser.walletBalance)} · {selectedUser.withdrawalCount === null ? 'Non suivis' : selectedUser.withdrawalCount}</dd></div>
                  </dl>
                  <button
                    type="button"
                    className="admin-branch-suspend-button"
                    onClick={() => selectedUser.suspended
                      ? void setSuspended(selectedUser.id, false)
                      : setPendingAction({ kind: 'suspend', userId: selectedUser.id })}
                  >
                    {selectedUser.suspended ? <Archive size={16} /> : <ShieldAlert size={16} />}
                    {selectedUser.suspended ? 'Restaurer le profil' : 'Placer en corbeille'}
                  </button>
                </>
              ) : <p className="admin-branch-empty">Sélectionne un profil dans le cercle.</p>}
            </article>

            <article className="admin-panel admin-branch-create-panel">
              <header className="admin-panel-heading">
                <div><span>Créer un cadeau bonus</span><small>Points virtuels non convertibles</small></div>
                <Gift size={18} aria-hidden="true" />
              </header>
              <form className="admin-branch-create-form" onSubmit={(event) => void createCampaign(event)}>
                <label>Nom du cadeau<input value={campaignName} onChange={(event) => setCampaignName(event.target.value)} maxLength={60} required /></label>
                <label>Montant en points<input type="number" min="1" max="1000000" step="1" value={campaignPoints} onChange={(event) => setCampaignPoints(event.target.value)} required /></label>
                <label><Clock3 size={15} aria-hidden="true" />Durée du lien
                  <select value={duration} onChange={(event) => setDuration(event.target.value)}>
                    {durationOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
                  </select>
                </label>
                <p>Le délai rompt la liaison et arrête les futurs versements. Les points déjà crédités ne sont jamais retirés.</p>
                <button type="submit" disabled={busy}><Gift size={16} />Créer le bonus</button>
              </form>
            </article>
          </section>

          <section className={`admin-panel admin-branch-trash${trashOpen ? ' is-open' : ''}`}
            onDragOver={(event) => { event.preventDefault(); setTrashOpen(true) }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setTrashOpen(false)
            }}
            onDrop={onTrashDrop}
          >
            <div className="admin-branch-trash-visual" aria-hidden="true"><Trash2 size={22} /></div>
            <div className="admin-branch-trash-copy">
              <strong>Corbeille · profils suspendus</strong>
              <small>Dépose un profil ici pour bloquer ses prochaines connexions. Les sessions ouvertes restent actives.</small>
            </div>
            <span className="admin-branch-trash-count">{suspendedUsers.length}</span>
            {suspendedUsers.length > 0 && (
              <div className="admin-branch-suspended-list" aria-label="Profils suspendus">
                {suspendedUsers.map((user) => (
                  <button
                    type="button"
                    key={user.id}
                    disabled={busy}
                    onClick={() => {
                      setSelectedUserId(user.id)
                      setTrashOpen(false)
                      void setSuspended(user.id, false)
                    }}
                  >
                    <span className="admin-branch-avatar">{user.avatar ? <img src={user.avatar} alt="" /> : <UserRound size={17} />}</span>
                    {user.name}<span>Restaurer</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="admin-panel admin-branch-links-panel">
            <header className="admin-panel-heading"><div><span>Liaisons et historique</span><small>Les crédits restent acquis quand une liaison est rompue</small></div><Link2 size={18} /></header>
            {state.links.length === 0 && <p className="admin-branch-empty">Aucune liaison bonus enregistrée.</p>}
            {state.links.map((link) => (
              <div className="admin-branch-link-row" key={link.id}>
                <span className={`admin-branch-link-state is-${link.status}`}><Link2 size={14} />{link.status === 'active' ? 'Active' : link.status === 'expired' ? 'Terminée' : 'Rompu'}</span>
                <strong>{link.accountName}</strong><span>→</span><span>{link.campaignName} · {formatPoints(link.amountPoints)}</span>
                <small>{link.expiresAt ? `Jusqu’au ${formatDate(link.expiresAt)}` : 'Sans expiration'}</small>
                {link.status === 'active' && <button type="button" onClick={() => void disconnectLink(link.id)} disabled={busy}>Rompre</button>}
              </div>
            ))}
          </section>

          <section className="admin-panel admin-branch-audit">
            <header className="admin-panel-heading"><div><span>Journal administrateur</span><small>50 dernières opérations</small></div><Archive size={18} /></header>
            {state.audit.length === 0 ? <p className="admin-branch-empty">Aucune opération enregistrée.</p> : state.audit.map((event) => (
              <div className="admin-branch-audit-row" key={event.id}>
                <span>{event.action.replaceAll('_', ' ')}</span><code>{event.targetId ?? '—'}</code><time>{formatDate(event.createdAt)}</time>
                {typeof event.details.amountPoints === 'number' && <strong>{formatPoints(event.details.amountPoints)}</strong>}
              </div>
            ))}
          </section>
        </>
      )}

      {pendingAction && state && (
        <div className="admin-branch-dialog-backdrop">
          <section ref={actionDialogRef} className="admin-branch-dialog" role="alertdialog" aria-modal="true" aria-labelledby="admin-branch-dialog-title">
            <button type="button" className="admin-branch-dialog-close" onClick={() => setPendingAction(null)} aria-label="Annuler"><X size={18} /></button>
            {pendingAction.kind === 'award' ? (
              <>
                <span className="admin-branch-dialog-icon"><Gift size={23} /></span>
                <h3 id="admin-branch-dialog-title">Confirmer l’attribution</h3>
                <p>{state.users.find((user) => user.id === pendingAction.userId)?.name} recevra <strong>{formatPoints(state.campaigns.find((campaign) => campaign.id === pendingAction.campaignId)?.amountPoints ?? 0)}</strong> de bonus. Un même profil ne peut recevoir qu’une fois le même cadeau.</p>
                <div><button type="button" onClick={() => setPendingAction(null)} disabled={busy}>Annuler</button><button type="button" disabled={busy} onClick={() => void awardBonus(pendingAction.userId, pendingAction.campaignId)}>Attribuer</button></div>
              </>
            ) : (
              <>
                <span className="admin-branch-dialog-icon is-danger"><Trash2 size={23} /></span>
                <h3 id="admin-branch-dialog-title">Suspendre ce profil ?</h3>
                <p>{state.users.find((user) => user.id === pendingAction.userId)?.name} ne pourra plus se connecter. Les sessions déjà ouvertes continueront jusqu’à leur expiration.</p>
                <div><button type="button" onClick={() => setPendingAction(null)} disabled={busy}>Annuler</button><button type="button" disabled={busy} onClick={() => void setSuspended(pendingAction.userId, true)}>Suspendre</button></div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
