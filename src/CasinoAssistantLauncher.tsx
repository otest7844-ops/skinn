import { lazy, Suspense, useEffect, useState } from 'react'
import { Bot } from 'lucide-react'

const CasinoRobotAssistant = lazy(() => import('./CasinoRobotAssistant'))

export default function CasinoAssistantLauncher() {
  const [shouldLoadAssistant, setShouldLoadAssistant] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setShouldLoadAssistant(true), 1200)
    return () => window.clearTimeout(timer)
  }, [])

  if (!shouldLoadAssistant) {
    return (
      <button
        type="button"
        className="ios-assistant-launch"
        aria-label="Ouvrir l’assistant NOX"
        title="Ouvrir l’assistant NOX"
        onClick={() => setShouldLoadAssistant(true)}
      >
        <Bot size={24} aria-hidden="true" />
      </button>
    )
  }

  return (
    <Suspense
      fallback={
        <div className="ios-assistant-launch ios-assistant-loading" role="status" aria-label="Chargement de NOX">
          <Bot size={28} aria-hidden="true" />
        </div>
      }
    >
      <CasinoRobotAssistant />
    </Suspense>
  )
}
