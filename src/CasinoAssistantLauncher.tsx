import { useState, type ComponentType } from 'react'
import NoxRobotFigure from './NoxRobotFigure'

type AssistantProps = { initiallyOpen?: boolean }

export default function CasinoAssistantLauncher() {
  const [Assistant, setAssistant] = useState<ComponentType<AssistantProps> | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [openAfterLoad, setOpenAfterLoad] = useState(false)

  function loadAssistant() {
    setLoading(true)
    setLoadError('')
    setOpenAfterLoad(true)
    void import('./CasinoRobotAssistant')
      .then((module) => setAssistant(() => module.default))
      .catch((error: unknown) => {
        console.error('Unable to load the NOX assistant.', error)
        setLoadError('Impossible de charger NOX. Appuie pour réessayer.')
      })
      .finally(() => setLoading(false))
  }

  if (Assistant) return <Assistant initiallyOpen={openAfterLoad} />

  return (
    <div
      className="casino-assistant-float"
      style={{
        top: 'auto',
        right: 'max(16px, env(safe-area-inset-right, 0px))',
        bottom: 'max(16px, env(safe-area-inset-bottom, 0px))',
        left: 'auto',
      }}
    >
      <button
        type="button"
        className="casino-assistant-toggle"
        aria-label={loading ? 'Chargement du robot NOX' : loadError || 'Ouvrir l’assistant NOX'}
        aria-busy={loading}
        title={loadError || 'Ouvrir l’assistant NOX'}
        disabled={loading}
        onClick={loadAssistant}
      >
        <span className="casino-assistant-robot" aria-hidden="true">
          <NoxRobotFigure />
        </span>
      </button>
    </div>
  )
}
