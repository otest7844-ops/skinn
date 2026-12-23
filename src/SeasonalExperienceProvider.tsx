import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import {
  createMultiplayerSocket,
  deferMultiplayerSocketConnect,
  getMultiplayerUrl,
} from './multiplayer-url'
import { SeasonalExperienceContext } from './SeasonalExperienceContext'
import {
  createDefaultSeasonalEvents,
  isSeasonalEventList,
  SEASONAL_DECORATIONS,
  SEASONAL_KIND_COLORS,
  selectActiveSeasonalEvent,
  type SeasonalEvent,
  type SeasonalEventConfiguration,
} from './seasonal-events'
import './SeasonalExperience.css'

function isConfiguration(value: unknown): value is SeasonalEventConfiguration {
  if (value === null || typeof value !== 'object') return false
  const configuration = value as SeasonalEventConfiguration
  return (configuration.events === null || isSeasonalEventList(configuration.events))
    && (configuration.updatedAt === null || typeof configuration.updatedAt === 'string')
}

function SeasonalDecorations({ event }: { event: SeasonalEvent }) {
  const decorations = event.decorations
    .map((value) => SEASONAL_DECORATIONS.find((decoration) => decoration.value === value))
    .filter((decoration): decoration is (typeof SEASONAL_DECORATIONS)[number] => Boolean(decoration))
  if (decorations.length === 0) return null

  return (
    <div className="seasonal-decoration-layer" aria-hidden="true">
      {decorations.slice(0, 10).map((decoration, index) => (
        <span
          className="seasonal-decoration"
          key={`${decoration.value}-${index}`}
          style={{
            '--seasonal-left': `${(index + 1) * 9}%`,
            '--seasonal-delay': `${index * -1.4}s`,
          } as CSSProperties}
        >
          {decoration.symbol}
        </span>
      ))}
    </div>
  )
}

export default function SeasonalExperienceProvider({ children }: { children: ReactNode }) {
  const [events, setEvents] = useState(createDefaultSeasonalEvents)
  const [configurationError, setConfigurationError] = useState('')
  const [previewEvent, setPreviewEvent] = useState<SeasonalEvent | null>(null)
  const [now, setNow] = useState(() => new Date())

  const applyConfiguration = useCallback((value: unknown) => {
    if (!isConfiguration(value)) throw new Error('La configuration saisonnière reçue est invalide.')
    setEvents(value.events ?? createDefaultSeasonalEvents())
    setConfigurationError('')
  }, [])

  const refreshConfiguration = useCallback(async () => {
    try {
      const response = await fetch(`${getMultiplayerUrl()}/api/seasonal-events`)
      const configuration: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        const message = configuration !== null
          && typeof configuration === 'object'
          && 'error' in configuration
          && typeof configuration.error === 'string'
          ? configuration.error
          : 'Impossible de charger les événements saisonniers.'
        throw new Error(message)
      }
      applyConfiguration(configuration)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Impossible de charger les événements saisonniers.'
      setConfigurationError(message)
      throw error instanceof Error ? error : new Error(message)
    }
  }, [applyConfiguration])

  const applySocketConfiguration = useCallback((configuration: unknown) => {
    try {
      applyConfiguration(configuration)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Configuration saisonnière invalide.'
      setConfigurationError(message)
      console.error('Unable to apply seasonal event update:', error)
    }
  }, [applyConfiguration])

  const refreshOnSocketConnect = useCallback(() => {
    void refreshConfiguration().catch((error: unknown) => {
      console.error('Unable to load seasonal events:', error)
    })
  }, [refreshConfiguration])

  const reportSocketError = useCallback((error: Error) => {
    setConfigurationError(error.message || 'Impossible de se connecter aux événements saisonniers.')
  }, [])

  useEffect(() => {
    let active = true
    let socket: Awaited<ReturnType<typeof createMultiplayerSocket>> | null = null
    let cancelSocketConnect = () => {}
    const clock = window.setInterval(() => setNow(new Date()), 60_000)
    void createMultiplayerSocket(['websocket', 'polling']).then((createdSocket) => {
      if (!active) {
        createdSocket.disconnect()
        return
      }

      socket = createdSocket
      socket.on('connect', refreshOnSocketConnect)
      socket.on('connect_error', reportSocketError)
      socket.on('seasonal-events:updated', applySocketConfiguration)
      cancelSocketConnect = deferMultiplayerSocketConnect(socket)
    }).catch((error: unknown) => {
      if (!active) return
      const message = error instanceof Error ? error.message : 'Impossible de charger les événements saisonniers.'
      setConfigurationError(message)
      console.error('Unable to initialize seasonal event updates:', error)
    })

    return () => {
      active = false
      cancelSocketConnect()
      socket?.disconnect()
      window.clearInterval(clock)
    }
  }, [applySocketConfiguration, refreshOnSocketConnect, reportSocketError])

  const activeEvent = previewEvent ?? selectActiveSeasonalEvent(events, now)

  useEffect(() => {
    const { body } = document
    if (!activeEvent) {
      delete body.dataset.seasonalEvent
      body.style.removeProperty('--seasonal-accent')
      return
    }
    body.dataset.seasonalEvent = activeEvent.kind
    body.style.setProperty('--seasonal-accent', SEASONAL_KIND_COLORS[activeEvent.kind])
    return () => {
      delete body.dataset.seasonalEvent
      body.style.removeProperty('--seasonal-accent')
    }
  }, [activeEvent])

  const contextValue = useMemo(() => ({
    activeEvent,
    configurationError,
    previewEvent,
    acceptConfiguration: applyConfiguration,
    refreshConfiguration,
    setPreviewEvent,
  }), [activeEvent, configurationError, previewEvent, applyConfiguration, refreshConfiguration])

  return (
    <SeasonalExperienceContext.Provider value={contextValue}>
      {children}
      {activeEvent && <SeasonalDecorations event={activeEvent} />}
    </SeasonalExperienceContext.Provider>
  )
}
