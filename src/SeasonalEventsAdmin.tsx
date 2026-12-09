import { useEffect, useState } from 'react'
import { Plus, Save, Sparkles, Trash2 } from 'lucide-react'
import { getMultiplayerUrl } from './multiplayer-url'
import {
  createCustomSeasonalEvent,
  createDefaultSeasonalEvents,
  isSeasonalEventList,
  SEASONAL_DECORATIONS,
  SEASONAL_EVENT_KIND_LABELS,
  getSeasonalEventWindow,
  type SeasonalEvent,
  type SeasonalSchedule,
} from './seasonal-events'
import { useSeasonalExperience } from './SeasonalExperienceContext'
import './SeasonalEventsAdmin.css'

type Props = { adminToken: string }

type SavedConfiguration = { events: SeasonalEvent[] | null; updatedAt: string | null }

function isSavedConfiguration(value: unknown): value is SavedConfiguration {
  return value !== null
    && typeof value === 'object'
    && 'events' in value
    && (value.events === null || isSeasonalEventList(value.events))
    && 'updatedAt' in value
    && (value.updatedAt === null || typeof value.updatedAt === 'string')
}

function errorMessage(payload: unknown, fallback: string) {
  return payload !== null
    && typeof payload === 'object'
    && 'error' in payload
    && typeof payload.error === 'string'
    ? payload.error
    : fallback
}

function updateSchedule(event: SeasonalEvent, schedule: SeasonalSchedule): SeasonalEvent {
  return { ...event, schedule }
}

export default function SeasonalEventsAdmin({ adminToken }: Props) {
  const [events, setEvents] = useState<SeasonalEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const { acceptConfiguration, configurationError, previewEvent, setPreviewEvent } = useSeasonalExperience()

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(`${getMultiplayerUrl()}/api/admin/seasonal-events`, {
          headers: { Authorization: `Bearer ${adminToken}` },
          signal: controller.signal,
        })
        const payload: unknown = await response.json().catch(() => null)
        if (!response.ok) throw new Error(errorMessage(payload, 'Impossible de charger les événements saisonniers.'))
        if (!isSavedConfiguration(payload)) throw new Error('Le serveur a renvoyé une configuration saisonnière invalide.')
        setEvents(payload.events ?? createDefaultSeasonalEvents())
        setSavedAt(payload.updatedAt)
        setError('')
      } catch (caught) {
        if (controller.signal.aborted) return
        setError(caught instanceof Error ? caught.message : 'Impossible de charger les événements saisonniers.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => {
      controller.abort()
      setPreviewEvent(null)
    }
  }, [adminToken, setPreviewEvent])

  function updateEvent(id: string, update: (event: SeasonalEvent) => SeasonalEvent) {
    setEvents((current) => current.map((event) => event.id === id ? update(event) : event))
    if (previewEvent?.id === id) setPreviewEvent(null)
  }

  async function saveConfiguration() {
    setSaving(true)
    setError('')
    try {
      const response = await fetch(`${getMultiplayerUrl()}/api/admin/seasonal-events`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ events }),
      })
      const payload: unknown = await response.json().catch(() => null)
      if (!response.ok) throw new Error(errorMessage(payload, 'Impossible d’enregistrer la configuration saisonnière.'))
      if (!isSavedConfiguration(payload) || !payload.events) {
        throw new Error('Le serveur a renvoyé une configuration enregistrée invalide.')
      }
      setEvents(payload.events)
      setSavedAt(payload.updatedAt)
      setPreviewEvent(null)
      acceptConfiguration(payload)
      setError('')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Impossible d’enregistrer la configuration saisonnière.')
    } finally {
      setSaving(false)
    }
  }

  function addEvent() {
    setEvents((current) => [...current, createCustomSeasonalEvent()])
  }

  return (
    <div className="admin-content seasonal-admin">
      <header className="seasonal-admin-heading">
        <div>
          <span>CHICAGO SEASONAL EXPERIENCE</span>
          <h2>Événements saisonniers</h2>
          <p>Les thèmes et décorations sont partagés avec tous les joueurs. Les récompenses restent une configuration visuelle et ne créditent aucun portefeuille.</p>
        </div>
        <div className="seasonal-admin-actions">
          <button type="button" className="seasonal-add" onClick={addEvent}><Plus size={16} /> Ajouter</button>
          <button type="button" className="seasonal-save" onClick={() => void saveConfiguration()} disabled={loading || saving}>
            <Save size={16} /> {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </header>

      {configurationError && <p className="seasonal-admin-notice" role="status">Synchronisation publique : {configurationError}</p>}
      {error && <p className="seasonal-admin-error" role="alert">{error}</p>}
      {savedAt && !error && <p className="seasonal-admin-saved" role="status">Dernière sauvegarde : {new Date(savedAt).toLocaleString('fr-FR')}</p>}

      {loading ? (
        <p className="seasonal-admin-loading" role="status">Chargement de la configuration…</p>
      ) : events.length === 0 ? (
        <div className="seasonal-admin-empty">Aucun événement configuré. Ajoutez-en un pour commencer.</div>
      ) : (
        <div className="seasonal-admin-list">
          {events.map((event) => {
            const window = getSeasonalEventWindow(event)
            const isPreviewing = previewEvent?.id === event.id
            return (
              <article className={`seasonal-event-card${isPreviewing ? ' is-previewing' : ''}`} key={event.id}>
                <header className="seasonal-event-card-header">
                  <div>
                    <span className="seasonal-event-kind">{SEASONAL_EVENT_KIND_LABELS[event.kind]}</span>
                    <input
                      aria-label="Nom de l’événement"
                      maxLength={80}
                      value={event.title}
                      onChange={(change) => updateEvent(event.id, (current) => ({ ...current, title: change.target.value }))}
                    />
                    <small>{window ? `${window.startsAt.toLocaleDateString('fr-FR', { timeZone: 'UTC' })} – ${window.endsAt.toLocaleDateString('fr-FR', { timeZone: 'UTC' })}` : 'Sans période automatique'}</small>
                  </div>
                  <button type="button" className="seasonal-delete" aria-label={`Supprimer ${event.title}`} onClick={() => {
                    if (previewEvent?.id === event.id) setPreviewEvent(null)
                    setEvents((current) => current.filter((candidate) => candidate.id !== event.id))
                  }}>
                    <Trash2 size={16} />
                  </button>
                </header>

                <div className="seasonal-event-toggles">
                  <label><input type="checkbox" checked={event.enabled} onChange={(change) => updateEvent(event.id, (current) => ({ ...current, enabled: change.target.checked }))} /> Activé</label>
                  <label><input type="checkbox" checked={event.forceActive} onChange={(change) => updateEvent(event.id, (current) => ({ ...current, forceActive: change.target.checked }))} /> Forcer l’activation</label>
                  <label className="seasonal-priority">Priorité <input aria-label="Priorité" type="number" min="-1000" max="1000" value={event.priority} onChange={(change) => updateEvent(event.id, (current) => ({ ...current, priority: Number(change.target.value) }))} /></label>
                </div>

                <div className="seasonal-schedule">
                  <label>Programmation
                    <select value={event.schedule.type} onChange={(change) => {
                      const type = change.target.value
                      updateEvent(event.id, (current) => updateSchedule(current,
                        type === 'annual'
                          ? { type: 'annual', startMonthDay: '01-01', endMonthDay: '01-07' }
                          : type === 'easter'
                            ? { type: 'easter', startOffsetDays: -7, endOffsetDays: 1 }
                            : type === 'once'
                              ? createCustomSeasonalEvent().schedule
                              : { type: 'manual' }))
                    }}>
                      <option value="annual">Chaque année — dates fixes</option>
                      <option value="easter">Chaque année — autour de Pâques</option>
                      <option value="once">Période ponctuelle</option>
                      <option value="manual">Activation manuelle</option>
                    </select>
                  </label>
                  {event.schedule.type === 'annual' && (
                    <>
                      <label>Début (MM-JJ)<input value={event.schedule.startMonthDay} placeholder="12-01" pattern="[0-9]{2}-[0-9]{2}" onChange={(change) => updateEvent(event.id, (current) => current.schedule.type === 'annual'
                        ? { ...current, schedule: { ...current.schedule, startMonthDay: change.target.value } }
                        : current)} /></label>
                      <label>Fin (MM-JJ)<input value={event.schedule.endMonthDay} placeholder="12-26" pattern="[0-9]{2}-[0-9]{2}" onChange={(change) => updateEvent(event.id, (current) => current.schedule.type === 'annual'
                        ? { ...current, schedule: { ...current.schedule, endMonthDay: change.target.value } }
                        : current)} /></label>
                    </>
                  )}
                  {event.schedule.type === 'easter' && (
                    <>
                      <label>Jours avant Pâques<input type="number" min="-31" max="31" value={event.schedule.startOffsetDays} onChange={(change) => updateEvent(event.id, (current) => current.schedule.type === 'easter'
                        ? { ...current, schedule: { ...current.schedule, startOffsetDays: Number(change.target.value) } }
                        : current)} /></label>
                      <label>Jours après Pâques<input type="number" min="-31" max="31" value={event.schedule.endOffsetDays} onChange={(change) => updateEvent(event.id, (current) => current.schedule.type === 'easter'
                        ? { ...current, schedule: { ...current.schedule, endOffsetDays: Number(change.target.value) } }
                        : current)} /></label>
                    </>
                  )}
                  {event.schedule.type === 'once' && (
                    <>
                      <label>Début (UTC)<input type="datetime-local" value={event.schedule.startAt} onChange={(change) => updateEvent(event.id, (current) => current.schedule.type === 'once'
                        ? { ...current, schedule: { ...current.schedule, startAt: change.target.value } }
                        : current)} /></label>
                      <label>Fin (UTC)<input type="datetime-local" value={event.schedule.endAt} onChange={(change) => updateEvent(event.id, (current) => current.schedule.type === 'once'
                        ? { ...current, schedule: { ...current.schedule, endAt: change.target.value } }
                        : current)} /></label>
                    </>
                  )}
                </div>

                <fieldset className="seasonal-decoration-options">
                  <legend>Décorations</legend>
                  {SEASONAL_DECORATIONS.map((decoration) => (
                    <label key={decoration.value}>
                      <input
                        type="checkbox"
                        checked={event.decorations.includes(decoration.value)}
                        onChange={(change) => updateEvent(event.id, (current) => ({
                          ...current,
                          decorations: change.target.checked
                            ? [...current.decorations, decoration.value]
                            : current.decorations.filter((value) => value !== decoration.value),
                        }))}
                      />
                      <span>{decoration.symbol} {decoration.label}</span>
                    </label>
                  ))}
                </fieldset>

                <details className="seasonal-reward-settings">
                  <summary>Récompense affichée — aucun versement automatique</summary>
                  <label><input type="checkbox" checked={event.reward.enabled} onChange={(change) => updateEvent(event.id, (current) => ({ ...current, reward: { ...current.reward, enabled: change.target.checked } }))} /> Afficher une récompense</label>
                  <label>Libellé<input maxLength={120} value={event.reward.label} onChange={(change) => updateEvent(event.id, (current) => ({ ...current, reward: { ...current.reward, label: change.target.value } }))} /></label>
                  <label>Montant indicatif<input type="number" min="0" max="1000000000" value={event.reward.amount} onChange={(change) => updateEvent(event.id, (current) => ({ ...current, reward: { ...current.reward, amount: Number(change.target.value) } }))} /></label>
                </details>

                <footer className="seasonal-event-footer">
                  <span>{event.schedule.type === 'manual' && event.enabled && !event.forceActive ? 'Activation manuelle requise' : event.forceActive ? 'Activation forcée' : 'Activation selon le calendrier'}</span>
                  <button type="button" onClick={() => setPreviewEvent(isPreviewing ? null : event)}>
                    <Sparkles size={15} /> {isPreviewing ? 'Fermer l’aperçu' : 'Prévisualiser'}
                  </button>
                </footer>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
