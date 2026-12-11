import { lazy, Suspense } from 'react'
import { Bot } from 'lucide-react'

const CasinoRobotAssistant = lazy(() => import('./CasinoRobotAssistant'))

export default function CasinoAssistantLauncher() {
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
