export const ARCADE_GAME_IDS = [
  'ping-pong',
  'basketball-stars',
  'ball-rush',
  'forest-bridge',
  'damned-maze',
  'princess-race',
  'grotte-aux-couteaux',
  'colonnes-du-canyon',
  'arena-helice',
  'duel-de-troncs',
  'chess-3d',
  'embuscade',
  'moto-taxi-afrique',
  'chemin-de-couleurs',
  'duel-de-cartes',
  'ghasaq',
  'counter-siege',
  'dashbot',
  'piaf-plume',
  'lave-montante',
  'mirror-run',
  'cube-2x2-chrono',
  'dino-duel',
  'kiko-quest',
  'snake-ia',
] as const

export type ArcadeGameId = typeof ARCADE_GAME_IDS[number]

const arcadeGameIdSet: ReadonlySet<string> = new Set(ARCADE_GAME_IDS)

export function isArcadeGameId(game: string): game is ArcadeGameId {
  return arcadeGameIdSet.has(game)
}
