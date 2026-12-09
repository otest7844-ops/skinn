import { lazy, Suspense, useState } from 'react'
import { Bot } from 'lucide-react'

const CasinoRobotAssistant = lazy(() => import('./CasinoRobotAssistant'))

export default function CasinoAssistantLauncher() {
  const [shouldLoadAssistant, setShouldLoadAssistant] = useState(false)

  if (shouldLoadAssistant) {
    return (
      <Suspense
        fallback={
          <div className="ios-assistant-launch ios-assistant-loading" role="status">
            Chargement de NOX…
          </div>
        }
      >
        <CasinoRobotAssistant />
      </Suspense>
    )
  }

  return (
    <button
      type="button"
      className="ios-assistant-launch"
      aria-label="Ouvrir l’assistant NOX"
      title="Ouvrir l’assistant NOX"
      onClick={() => setShouldLoadAssistant(true)}
    >
      <Bot size={21} aria-hidden="true" />
    </button>
  )
}
