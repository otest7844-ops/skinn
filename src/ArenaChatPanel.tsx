import { useEffect, useRef, useState, type FormEvent } from 'react'
import { MessageCircle, Send, X } from 'lucide-react'
import type { Socket } from 'socket.io-client'
import { useLocalization } from './useLocalization'
import './ArenaChatPanel.css'

type ChatMessage = {
  id: string
  senderSlot: number
  senderName: string
  text: string
  createdAt: number
}

type ChatAck = { ok: boolean; error?: string; messages?: unknown[] }

type ArenaChatPanelProps = {
  socket: Socket
  roomCode: string
  playerSlot: number
  opponentName: string
  connected: boolean
  opponentConnected: boolean
}

function isChatMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const message = value as Record<string, unknown>
  return typeof message.id === 'string'
    && (message.senderSlot === 0 || message.senderSlot === 1)
    && typeof message.senderName === 'string'
    && typeof message.text === 'string'
    && typeof message.createdAt === 'number'
    && Number.isSafeInteger(message.createdAt)
    && message.createdAt >= 0
    && message.createdAt <= 8_640_000_000_000_000
}

function renderLinkedText(text: string) {
  return text.split(/(https?:\/\/[^\s]+)/gi).map((part, index) => {
    if (!/^https?:\/\//i.test(part)) return part
    try {
      const url = new URL(part)
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return part
      return <a key={`${index}-${part}`} href={url.href} target="_blank" rel="noopener noreferrer nofollow">{part}</a>
    } catch {
      return part
    }
  })
}

export default function ArenaChatPanel({
  socket,
  roomCode,
  playerSlot,
  opponentName,
  connected,
  opponentConnected,
}: ArenaChatPanelProps) {
  const { t } = useLocalization()
  const [isOpen, setIsOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [unread, setUnread] = useState(0)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const isOpenRef = useRef(isOpen)
  const logRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    isOpenRef.current = isOpen
  }, [isOpen])

  useEffect(() => {
    let mounted = true
    const onMessage = (payload: unknown) => {
      if (!mounted || !isChatMessage(payload)) return
      setMessages((current) => current.some((message) => message.id === payload.id)
        ? current
        : [...current, payload].slice(-50))
      if (!isOpenRef.current && payload.senderSlot !== playerSlot) setUnread((current) => current + 1)
    }
    socket.on('arena:chat:message', onMessage)
    socket.emit('arena:chat:history:request', {}, (result: ChatAck) => {
      if (!mounted) return
      if (!result?.ok || !Array.isArray(result.messages)) {
        setError(t('lobby.chatLoadError'))
        return
      }
      const history = result.messages.filter(isChatMessage).slice(-50)
      setMessages((current) => {
        const byId = new Map(current.map((message) => [message.id, message]))
        for (const message of history) byId.set(message.id, message)
        return [...byId.values()].sort((first, second) => first.createdAt - second.createdAt).slice(-50)
      })
    })
    return () => {
      mounted = false
      socket.off('arena:chat:message', onMessage)
    }
  }, [playerSlot, roomCode, socket, t])

  useEffect(() => {
    if (isOpen) logRef.current?.scrollTo({ top: logRef.current.scrollHeight })
  }, [isOpen, messages])

  function toggleChat() {
    setIsOpen((open) => {
      const next = !open
      isOpenRef.current = next
      if (next) setUnread(0)
      return next
    })
    setError('')
  }

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = draft.trim()
    if (!text || sending) return
    if (!connected || !opponentConnected) {
      setError(t('lobby.chatOpponentOffline'))
      return
    }
    setSending(true)
    setError('')
    socket.emit('arena:chat:send', { text }, (result: ChatAck) => {
      setSending(false)
      if (!result?.ok) {
        setError(t('lobby.chatSendError'))
        return
      }
      setDraft('')
    })
  }

  return (
    <aside className="arena-chat-dock" aria-label={t('lobby.chatTitle')}>
      <button
        type="button"
        className="arena-chat-toggle"
        aria-expanded={isOpen}
        aria-controls={isOpen ? `arena-chat-${roomCode}` : undefined}
        onClick={toggleChat}
      >
        {isOpen ? <X size={18} aria-hidden="true" /> : <MessageCircle size={18} aria-hidden="true" />}
        <span>{isOpen ? t('lobby.chatClose') : t('lobby.chatTitle')}</span>
        {!isOpen && unread > 0 && <span className="arena-chat-unread" aria-label={`${unread} ${t('lobby.chatUnread')}`}>{Math.min(unread, 9)}</span>}
      </button>
      {isOpen && (
        <section id={`arena-chat-${roomCode}`} className="arena-chat-panel" aria-label={`${t('lobby.chatTitle')} · ${opponentName}`}>
          <header className="arena-chat-header">
            <div>
              <strong>{t('lobby.chatTitle')}</strong>
              <span>{opponentName} · {opponentConnected ? t('lobby.online') : t('lobby.offline')}</span>
            </div>
            <button type="button" className="arena-chat-close" onClick={toggleChat} aria-label={t('lobby.chatClose')}>
              <X size={17} aria-hidden="true" />
            </button>
          </header>
          <div className="arena-chat-log" ref={logRef} role="log" aria-live="polite" aria-relevant="additions text">
            {messages.length === 0
              ? <p className="arena-chat-empty">{t('lobby.chatEmpty')}</p>
              : messages.map((message) => (
                <article key={message.id} className={`arena-chat-message${message.senderSlot === playerSlot ? ' is-own' : ''}`}>
                  <strong>{message.senderSlot === playerSlot ? t('lobby.chatYou') : message.senderName}</strong>
                  <p dir="auto">{renderLinkedText(message.text)}</p>
                  <time dateTime={new Date(message.createdAt).toISOString()}>
                    {new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(message.createdAt)}
                  </time>
                </article>
              ))}
          </div>
          <form className="arena-chat-compose" onSubmit={sendMessage}>
            <label className="arena-chat-sr-only" htmlFor={`arena-chat-input-${roomCode}`}>{t('lobby.chatInput')}</label>
            <input
              id={`arena-chat-input-${roomCode}`}
              value={draft}
              maxLength={500}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={t('lobby.chatInput')}
              disabled={!connected || !opponentConnected}
            />
            <button type="submit" disabled={!draft.trim() || sending || !connected || !opponentConnected} aria-label={t('lobby.chatSend')}>
              <Send size={17} aria-hidden="true" />
            </button>
          </form>
          {error && <p className="arena-chat-error" role="alert">{error}</p>}
        </section>
      )}
    </aside>
  )
}
