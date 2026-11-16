import { useEffect, useRef, useState } from 'react'

type StrikerRoom = {
  code: string
  phase: string
  yourSlot: number
  teamSelections?: Array<string | null>
}

export default function StrikerArena({
  room,
  onAction,
}: {
  room: StrikerRoom | null
  onAction: (type: string, data?: object) => void
}) {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [portrait, setPortrait] = useState(false)
  const [orientationMessage, setOrientationMessage] = useState('')
  const onActionRef = useRef(onAction)
  const roomCode = room?.code
  const roomPhase = room?.phase
  const roomSlot = room?.yourSlot
  const teamSelections = room?.teamSelections

  useEffect(() => {
    onActionRef.current = onAction
  }, [onAction])

  useEffect(() => {
    const query = window.matchMedia('(pointer: coarse) and (orientation: portrait)')
    const updateOrientation = () => setPortrait(query.matches)
    updateOrientation()
    query.addEventListener('change', updateOrientation)
    return () => query.removeEventListener('change', updateOrientation)
  }, [])

  async function requestLandscape() {
    try {
      await window.screen.orientation.lock('landscape')
      setOrientationMessage('')
    } catch (error) {
      console.warn('Automatic landscape orientation is unavailable:', error)
      setOrientationMessage('Tournez votre téléphone en mode paysage pour jouer.')
    }
  }

  const src = room
    ? `/games/striker-3d/index.html?mode=multiplayer&slot=${room.yourSlot}&room=${encodeURIComponent(room.code)}`
    : '/games/striker-3d/index.html'

  useEffect(() => {
    function onWindowMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== frameRef.current?.contentWindow) return
      const message = event.data
      if (!message || message.channel !== 'chicago-striker') return
      if (message.type === 'input' && roomCode) {
        onActionRef.current('striker-3d:input', { input: message.input })
      } else if (message.type === 'team-select' && roomCode) {
        onActionRef.current('striker-3d:team-select', { team: message.team })
      } else if (message.type === 'finished' && roomCode && Array.isArray(message.scores)) {
        onActionRef.current('striker-3d:finished', { scores: message.scores })
      }
    }

    function onRemoteInput(event: Event) {
      const detail = (event as CustomEvent<{ slot: number; input: object }>).detail
      if (!roomCode || detail?.slot === roomSlot) return
      frameRef.current?.contentWindow?.postMessage({
        channel: 'chicago-striker',
        type: 'input',
        input: detail.input,
      }, window.location.origin)
    }

    window.addEventListener('message', onWindowMessage)
    window.addEventListener('chicago:striker-input', onRemoteInput)
    return () => {
      window.removeEventListener('message', onWindowMessage)
      window.removeEventListener('chicago:striker-input', onRemoteInput)
    }
  }, [roomCode, roomSlot])

  useEffect(() => {
    if (!roomCode || !roomPhase) return
    frameRef.current?.contentWindow?.postMessage({
      channel: 'chicago-striker',
      type: 'room-phase',
      phase: roomPhase,
    }, window.location.origin)
  }, [roomCode, roomPhase])

  useEffect(() => {
    if (!roomCode || !teamSelections) return
    frameRef.current?.contentWindow?.postMessage({
      channel: 'chicago-striker',
      type: 'teams',
      teamSelections,
    }, window.location.origin)
  }, [roomCode, teamSelections])

  return (
    <div className="striker-3d-shell">
      <iframe
        key={src}
        ref={frameRef}
        className="striker-3d-frame"
        src={src}
        title="Striker 3D"
        allow="fullscreen; gamepad; orientation-lock"
        onLoad={() => {
          if (!roomCode || !teamSelections) return
          frameRef.current?.contentWindow?.postMessage({
            channel: 'chicago-striker',
            type: 'teams',
            teamSelections,
          }, window.location.origin)
        }}
      />
      {portrait && (
        <div className="striker-3d-landscape-prompt" role="dialog" aria-label="Mode paysage">
          <div className="striker-3d-landscape-card">
            <span className="striker-3d-landscape-icon" aria-hidden="true">↻</span>
            <h2>Jouez en mode paysage</h2>
            <p>{orientationMessage || 'Tournez votre téléphone pour profiter du terrain et des commandes.'}</p>
            {!orientationMessage && (
              <button type="button" onClick={() => void requestLandscape()}>
                Activer le mode paysage
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
