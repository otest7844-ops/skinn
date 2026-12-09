const fallbackAvatar = '/images/extracted/avatar-light.png'
const maxAvatarLength = 256_000
const staticAvatarPattern = /^\/images\/[a-z0-9._/-]+\.(?:png|jpe?g|webp)$/i
const dataAvatarPattern = /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/]+={0,2}$/i

export function getSafeMatchmakingAvatar(value: unknown): string {
  if (typeof value !== 'string' || value.length > maxAvatarLength) return fallbackAvatar
  if (staticAvatarPattern.test(value) && !value.split('/').includes('..')) return value
  if (dataAvatarPattern.test(value)) return value
  return fallbackAvatar
}
