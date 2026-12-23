import { isArcadeGameId } from './arcade-game-ids'

const ROOM_GAME_IDS = new Set([
  'tic-tac-toe',
  'football-19',
  'head-football',
  'striker-3d',
  'tap-tape-arena',
  'memo-5x5',
  'click-color',
  'word-search',
  'dictation-duel',
  'quiz-arena',
  'logo-quiz',
])

export type ArenaInvite = { game: string; code: string; stake: number }

export function createArenaInviteUrl(currentUrl: string, invite: ArenaInvite) {
  const url = new URL(currentUrl)
  url.search = ''
  url.hash = ''
  url.searchParams.set('duelGame', invite.game)
  url.searchParams.set('duelRoom', invite.code)
  url.searchParams.set('duelStake', String(invite.stake))
  return url.toString()
}

export function parseArenaInvite(search: string): ArenaInvite | null {
  const params = new URLSearchParams(search)
  const game = params.get('duelGame')
  const code = params.get('duelRoom')
  const stakeValue = params.get('duelStake')
  const stake = Number(stakeValue)
  const supportedGame = game !== null && (ROOM_GAME_IDS.has(game) || isArcadeGameId(game))

  if (!supportedGame || !code || !/^[A-HJ-NP-Z2-9]{6}$/.test(code)
    || stakeValue === null || !Number.isSafeInteger(stake) || stake < 0) return null

  return { game, code, stake }
}
