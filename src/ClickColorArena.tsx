import { useEffect, useRef, useState } from 'react'
import type { ArenaRoomView } from './ArenaRoom'

type ClickColorArenaProps = {
  room: ArenaRoomView | null
  solo: boolean
  onClose: () => void
  onAction: (type: string, data?: object) => void
}

export default function ClickColorArena({ room, solo, onClose, onAction }: ClickColorArenaProps) {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const actionRef = useRef(onAction)
  const [frameReady, setFrameReady] = useState(false)
  const enabledRoomRef = useRef('')

  useEffect(() => {
    actionRef.current = onAction
  }, [onAction])

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== frameRef.current?.contentWindow) return
      if (event.data?.type === 'click-color:tap' && Number.isInteger(event.data.cell)) {
        actionRef.current('click-color:tap', { cell: event.data.cell })
      } else if (event.data?.type === 'click-color:exit') {
        onClose()
      }
    }

    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [onClose])

  useEffect(() => {
    const frame = frameRef.current?.contentWindow
    if (!frameReady || !frame) return

    if (solo) {
      frame.postMessage({ type: 'click-color:solo' }, window.location.origin)
      return
    }
    if (!room) return

    const roundKey = `${room.code}-${room.round}`
    if (room.phase === 'running' && enabledRoomRef.current !== roundKey) {
      enabledRoomRef.current = roundKey
      frame.postMessage({ type: 'click-color:enable', slot: room.yourSlot }, window.location.origin)
    }
    if (room.gameState?.clickColor) {
      frame.postMessage({
        type: 'click-color:state',
        state: room.gameState.clickColor,
        slot: room.yourSlot,
      }, window.location.origin)
    }
  }, [frameReady, room, solo])

  return (
    <iframe
      ref={frameRef}
      className="click-color-arena-frame"
      src="/games/click-color.html"
      title="Clique Couleur"
      onLoad={() => setFrameReady(true)}
    />
  )
}
