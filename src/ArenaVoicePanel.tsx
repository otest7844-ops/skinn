import { useCallback, useEffect, useRef, useState } from 'react'
import { LoaderCircle, Mic, MicOff, PhoneOff, Volume2 } from 'lucide-react'
import type { Socket } from 'socket.io-client'
import { useLocalization } from './useLocalization'
import './ArenaVoicePanel.css'

type VoiceDescription = { type: 'offer' | 'answer'; sdp: string }
type VoiceSignal =
  | { kind: 'description'; description: VoiceDescription }
  | { kind: 'candidate'; candidate: RTCIceCandidateInit }
  | { kind: 'hangup' }
type VoiceEnvelope = { senderSlot: number; signal: VoiceSignal }
type VoiceAck = { ok: boolean; error?: string }
type VoiceStatus = 'idle' | 'requesting' | 'connecting' | 'connected' | 'error'

type ArenaVoicePanelProps = {
  socket: Socket
  playerSlot: number
  opponentName: string
  connected: boolean
  opponentConnected: boolean
}

function isVoiceSignal(value: unknown): value is VoiceSignal {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const signal = value as Record<string, unknown>
  if (signal.kind === 'hangup') return true

  if (signal.kind === 'description') {
    const description = signal.description
    if (!description || typeof description !== 'object' || Array.isArray(description)) return false
    const candidate = description as Record<string, unknown>
    return (candidate.type === 'offer' || candidate.type === 'answer')
      && typeof candidate.sdp === 'string'
      && candidate.sdp.length > 0 && candidate.sdp.length <= 16_000
  }

  if (signal.kind === 'candidate') {
    const candidate = signal.candidate
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return false
    const item = candidate as Record<string, unknown>
    return typeof item.candidate === 'string' && item.candidate.length <= 2048
      && (item.sdpMid === null || typeof item.sdpMid === 'string' && item.sdpMid.length <= 256)
      && (item.sdpMLineIndex === null || typeof item.sdpMLineIndex === 'number'
        && Number.isInteger(item.sdpMLineIndex) && item.sdpMLineIndex >= 0 && item.sdpMLineIndex <= 65_535)
      && (item.usernameFragment === undefined || item.usernameFragment === null
        || typeof item.usernameFragment === 'string' && item.usernameFragment.length <= 256)
  }

  return false
}

function isVoiceEnvelope(value: unknown): value is VoiceEnvelope {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const envelope = value as Record<string, unknown>
  return (envelope.senderSlot === 0 || envelope.senderSlot === 1)
    && isVoiceSignal(envelope.signal)
}

export default function ArenaVoicePanel({
  socket,
  playerSlot,
  opponentName,
  connected,
  opponentConnected,
}: ArenaVoicePanelProps) {
  const { t } = useLocalization()
  const [status, setStatus] = useState<VoiceStatus>('idle')
  const [microphoneEnabled, setMicrophoneEnabled] = useState(false)
  const [voiceOpen, setVoiceOpen] = useState(false)
  const [error, setError] = useState('')
  const audioRef = useRef<HTMLAudioElement>(null)
  const peerRef = useRef<RTCPeerConnection | null>(null)
  const localStreamRef = useRef<MediaStream | null>(null)
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([])
  const makingOfferRef = useRef(false)
  const ignoreOfferRef = useRef(false)
  const settingRemoteAnswerPendingRef = useRef(false)
  const mediaRequestIdRef = useRef(0)
  const mountedRef = useRef(false)

  const sendSignal = useCallback((signal: VoiceSignal) => {
    if (!mountedRef.current) return
    if (!socket.connected) {
      setError(t('lobby.voiceSignalError'))
      setStatus('error')
      return
    }

    socket.emit('arena:voice:signal', signal, (result: VoiceAck) => {
      if (mountedRef.current && !result?.ok) {
        setError(t('lobby.voiceSignalError'))
        setStatus('error')
      }
    })
  }, [socket, t])

  const disposeVoice = useCallback(() => {
    mediaRequestIdRef.current += 1
    peerRef.current?.close()
    peerRef.current = null
    localStreamRef.current?.getTracks().forEach((track) => track.stop())
    localStreamRef.current = null
    pendingCandidatesRef.current = []
    makingOfferRef.current = false
    ignoreOfferRef.current = false
    settingRemoteAnswerPendingRef.current = false
    if (audioRef.current) audioRef.current.srcObject = null
  }, [])

  const closeVoice = useCallback((notifyOpponent = true) => {
    const peer = peerRef.current
    if (notifyOpponent && peer && socket.connected) sendSignal({ kind: 'hangup' })
    disposeVoice()
    setMicrophoneEnabled(false)
    setVoiceOpen(false)
    setStatus('idle')
    setError('')
  }, [disposeVoice, sendSignal, socket])

  const ensurePeerConnection = useCallback(() => {
    if (peerRef.current) return peerRef.current

    const peer = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    })
    peerRef.current = peer
    setVoiceOpen(true)
    setStatus('connecting')

    peer.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal({ kind: 'candidate', candidate: event.candidate.toJSON() })
      }
    }

    peer.ontrack = (event) => {
      const audio = audioRef.current
      if (!audio) return
      audio.srcObject = event.streams[0] ?? new MediaStream([event.track])
      void audio.play().catch(() => {
        if (mountedRef.current) setError(t('lobby.voicePlaybackError'))
      })
    }

    peer.onconnectionstatechange = () => {
      if (!mountedRef.current) return
      if (peer.connectionState === 'connected') {
        setStatus('connected')
        setError('')
      } else if (peer.connectionState === 'failed') {
        closeVoice(false)
        setStatus('error')
        setError(t('lobby.voiceConnectionError'))
      } else if (peer.connectionState === 'disconnected') {
        setStatus('connecting')
      }
    }

    peer.onnegotiationneeded = async () => {
      if (peerRef.current !== peer) return
      try {
        makingOfferRef.current = true
        await peer.setLocalDescription()
        if (!mountedRef.current || peerRef.current !== peer) return
        const description = peer.localDescription
        if (!description || (description.type !== 'offer' && description.type !== 'answer') || !description.sdp) {
          throw new Error('A valid local WebRTC description was not created.')
        }
        sendSignal({
          kind: 'description',
          description: { type: description.type, sdp: description.sdp },
        })
      } catch {
        if (mountedRef.current) {
          setStatus('error')
          setError(t('lobby.voiceSignalError'))
        }
      } finally {
        makingOfferRef.current = false
      }
    }

    const stream = localStreamRef.current
    stream?.getAudioTracks().forEach((track) => peer.addTrack(track, stream))
    return peer
  }, [closeVoice, sendSignal, t])

  const handleVoiceSignal = useCallback(async (value: unknown) => {
    if (!mountedRef.current) return
    if (!isVoiceEnvelope(value) || value.senderSlot === playerSlot) return
    if (value.signal.kind === 'hangup') {
      closeVoice(false)
      return
    }

    try {
      const peer = ensurePeerConnection()
      if (value.signal.kind === 'candidate') {
        if (!peer.remoteDescription) {
          pendingCandidatesRef.current.push(value.signal.candidate)
        } else if (!ignoreOfferRef.current) {
          await peer.addIceCandidate(value.signal.candidate)
        }
        return
      }

      const { description } = value.signal
      const readyForOffer = !makingOfferRef.current
        && (peer.signalingState === 'stable' || settingRemoteAnswerPendingRef.current)
      const offerCollision = description.type === 'offer' && !readyForOffer
      ignoreOfferRef.current = playerSlot === 0 && offerCollision
      if (ignoreOfferRef.current) return

      settingRemoteAnswerPendingRef.current = description.type === 'answer'
      await peer.setRemoteDescription(description)
      if (!mountedRef.current || peerRef.current !== peer) return
      settingRemoteAnswerPendingRef.current = false
      ignoreOfferRef.current = false

      const queuedCandidates = pendingCandidatesRef.current.splice(0)
      for (const candidate of queuedCandidates) {
        await peer.addIceCandidate(candidate)
      }

      if (description.type === 'offer') {
        await peer.setLocalDescription()
        if (!mountedRef.current || peerRef.current !== peer) return
        const answer = peer.localDescription
        if (!answer?.sdp || answer.type !== 'answer') {
          throw new Error('A valid local WebRTC answer was not created.')
        }
        sendSignal({
          kind: 'description',
          description: { type: answer.type, sdp: answer.sdp },
        })
      }
    } catch {
      if (mountedRef.current) {
        setStatus('error')
        setError(t('lobby.voiceSignalError'))
      }
    }
  }, [closeVoice, ensurePeerConnection, playerSlot, sendSignal, t])

  const startMicrophone = useCallback(async () => {
    if (!connected || !opponentConnected) {
      setError(t('lobby.voiceOffline'))
      return
    }
    if (!window.isSecureContext) {
      setError(t('lobby.voiceSecureContext'))
      setStatus('error')
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(t('lobby.voiceUnsupported'))
      setStatus('error')
      return
    }

    const requestId = ++mediaRequestIdRef.current
    setStatus('requesting')
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      })
      if (requestId !== mediaRequestIdRef.current || !mountedRef.current || !socket.connected || !opponentConnected) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }

      localStreamRef.current = stream
      const peer = ensurePeerConnection()
      const existingTrackIds = new Set(peer.getSenders().flatMap((sender) => sender.track ? [sender.track.id] : []))
      stream.getAudioTracks().forEach((track) => {
        if (!existingTrackIds.has(track.id)) peer.addTrack(track, stream)
      })
      setMicrophoneEnabled(true)
      setStatus(peer.connectionState === 'connected' ? 'connected' : 'connecting')
    } catch (captureError) {
      if (requestId !== mediaRequestIdRef.current || !mountedRef.current) return
      setStatus('error')
      setError(captureError instanceof DOMException && captureError.name === 'NotAllowedError'
        ? t('lobby.voicePermissionDenied')
        : t('lobby.voiceUnsupported'))
    }
  }, [connected, ensurePeerConnection, opponentConnected, socket, t])

  function toggleMicrophone() {
    const stream = localStreamRef.current
    if (!stream) {
      void startMicrophone()
      return
    }

    const enable = stream.getAudioTracks().some((track) => !track.enabled)
    stream.getAudioTracks().forEach((track) => { track.enabled = enable })
    setMicrophoneEnabled(enable)
  }

  useEffect(() => {
    mountedRef.current = true
    const onSignal = (payload: unknown) => { void handleVoiceSignal(payload) }
    const onDisconnect = () => {
      closeVoice(false)
      setStatus('error')
      setError(t('lobby.voiceSignalError'))
    }
    socket.on('arena:voice:signal', onSignal)
    socket.on('disconnect', onDisconnect)
    return () => {
      socket.off('arena:voice:signal', onSignal)
      socket.off('disconnect', onDisconnect)
    }
  }, [closeVoice, handleVoiceSignal, socket, t])

  useEffect(() => {
    return () => {
      mountedRef.current = false
      disposeVoice()
    }
  }, [disposeVoice])

  useEffect(() => {
    if (!opponentConnected) closeVoice(false)
  }, [closeVoice, opponentConnected])

  const statusText = status === 'connected'
    ? t('lobby.voiceConnected')
    : status === 'requesting' || status === 'connecting'
      ? t('lobby.voiceConnecting')
      : status === 'error'
        ? t('lobby.voiceSignalError')
        : opponentConnected ? t('lobby.voiceReady') : t('lobby.voiceOffline')

  return (
    <aside className="arena-voice-dock" aria-label={t('lobby.voiceTitle')}>
      <section className="arena-voice-panel">
        <header className="arena-voice-header">
          <div className="arena-voice-heading">
            <Volume2 size={17} aria-hidden="true" />
            <div>
              <strong>{t('lobby.voiceTitle')}</strong>
              <span>{opponentName}</span>
            </div>
          </div>
          <span className={`arena-voice-status is-${status}`} role="status" aria-live="polite">
            {status === 'requesting' ? <LoaderCircle className="arena-voice-spinner" size={14} aria-hidden="true" /> : null}
            {statusText}
          </span>
        </header>
        <div className="arena-voice-controls">
          <button
            type="button"
            className="arena-voice-button arena-voice-button--primary"
            onClick={toggleMicrophone}
            disabled={!connected || !opponentConnected || status === 'requesting'}
          >
            {microphoneEnabled ? <MicOff size={17} aria-hidden="true" /> : <Mic size={17} aria-hidden="true" />}
            <span>{microphoneEnabled ? t('lobby.voiceMute') : t('lobby.voiceActivate')}</span>
          </button>
          {voiceOpen && (
            <button
              type="button"
              className="arena-voice-button arena-voice-button--end"
              onClick={() => closeVoice()}
            >
              <PhoneOff size={16} aria-hidden="true" />
              <span>{t('lobby.voiceEnd')}</span>
            </button>
          )}
        </div>
        {error && <p className="arena-voice-error" role="alert">{error}</p>}
        <audio ref={audioRef} autoPlay playsInline aria-label={`${t('lobby.voiceTitle')} · ${opponentName}`} />
      </section>
    </aside>
  )
}
