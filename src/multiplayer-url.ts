import type { Socket } from 'socket.io-client'

export function getMultiplayerUrl() {
  if (import.meta.env.DEV) return window.location.origin
  const configuredUrl = import.meta.env.VITE_MULTIPLAYER_URL?.trim()
  if (!configuredUrl) return `${window.location.protocol}//${window.location.hostname}:3001`
  if (/^https?:\/\//i.test(configuredUrl)) return configuredUrl
  return `${window.location.protocol}//${configuredUrl}`
}

export function getAuthApiBaseUrl() {
  if (import.meta.env.DEV) return ''
  return import.meta.env.VITE_MULTIPLAYER_URL?.trim() ? getMultiplayerUrl() : window.location.origin
}

export function getMultiplayerSocketOptions(
  preferred: ('polling' | 'websocket')[] = ['polling', 'websocket'],
): { transports: ('polling' | 'websocket')[]; autoConnect?: boolean; upgrade?: boolean } {
  return import.meta.env.DEV
    ? { transports: ['polling'], autoConnect: false, upgrade: false }
    : { transports: preferred }
}

export async function createMultiplayerSocket(
  preferred?: ('polling' | 'websocket')[],
): Promise<Socket> {
  const { io } = await import('socket.io-client')
  return io(getMultiplayerUrl(), {
    withCredentials: true,
    ...getMultiplayerSocketOptions(preferred),
  })
}

export function deferMultiplayerSocketConnect(socket: { connect: () => unknown }): () => void {
  if (!import.meta.env.DEV) return () => {}

  const timer = window.setTimeout(() => socket.connect(), 0)
  return () => window.clearTimeout(timer)
}
