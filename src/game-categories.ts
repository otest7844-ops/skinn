export type GameShelfId = 'arcade' | 'duel' | 'puzzle'

export const gameShelves: Array<{ id: GameShelfId; label: string }> = [
  { id: 'arcade', label: 'Arcade' },
  { id: 'duel', label: 'Duels' },
  { id: 'puzzle', label: 'Casse-tête' },
]

const duelGames = new Set(['quantum-duel', 'tap-tape-arena', 'snake-ia', 'quiz-arena'])
const puzzleGames = new Set(['memo-5x5', 'word-search', 'chess-3d', 'cube-2x2-chrono'])

export function getGameShelfId(gameId: string): GameShelfId {
  if (duelGames.has(gameId)) return 'duel'
  if (puzzleGames.has(gameId)) return 'puzzle'
  return 'arcade'
}
