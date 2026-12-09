import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { getAuthApiBaseUrl } from './multiplayer-url'
import { useLocalization } from './useLocalization'
import './PerformanceDashboard.css'

type PlayerStats = {
  rank: number | null
  played: number
  wins: number
  losses: number
  draws: number
}

type LeaderboardPlayer = PlayerStats & {
  rank: number
  name: string
}

type MatchHistoryItem = {
  id: string
  game: string
  opponent: string
  outcome: 'win' | 'loss' | 'draw'
  netAmount: number
  playedAt: string
}

type PerformanceData = {
  netGains: number
  peakNetGains: number
  player: PlayerStats
  leaderboard: LeaderboardPlayer[]
  history: MatchHistoryItem[]
  historyHasMore: boolean
}

type PerformanceState =
  | { status: 'loading' }
  | { status: 'ready'; data: PerformanceData; isDemo: boolean }

type LeaderboardView = 'all' | 'mine'

const podiumTrophyImages: Record<number, string> = {
  1: '/images/trophies/trophy-gold.jpg',
  2: '/images/trophies/trophy-silver.jpg',
  3: '/images/trophies/trophy-bronze.jpg',
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function isPlayerStats(value: unknown): value is PlayerStats {
  if (!isRecord(value)) return false
  return (value.rank === null || (isCount(value.rank) && value.rank > 0))
    && isCount(value.played)
    && isCount(value.wins)
    && isCount(value.losses)
    && isCount(value.draws)
}

function isLeaderboardPlayer(value: unknown): value is LeaderboardPlayer {
  return isRecord(value) && typeof value.name === 'string'
    && isPlayerStats(value) && value.rank !== null && isCount(value.rank)
}

function isMatchHistoryItem(value: unknown): value is MatchHistoryItem {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.game === 'string'
    && typeof value.opponent === 'string'
    && (value.outcome === 'win' || value.outcome === 'loss' || value.outcome === 'draw')
    && typeof value.netAmount === 'number'
    && Number.isSafeInteger(value.netAmount)
    && typeof value.playedAt === 'string'
    && Number.isFinite(Date.parse(value.playedAt))
}

function parsePerformanceData(value: unknown): PerformanceData {
  if (!isRecord(value)
    || typeof value.netGains !== 'number'
    || !Number.isSafeInteger(value.netGains)
    || !isCount(value.peakNetGains)
    || !isPlayerStats(value.player)
    || !Array.isArray(value.leaderboard)
    || !value.leaderboard.every(isLeaderboardPlayer)
    || !Array.isArray(value.history)
    || !value.history.every(isMatchHistoryItem)
    || typeof value.historyHasMore !== 'boolean') {
    throw new Error('Invalid performance response.')
  }
  return {
    netGains: value.netGains,
    peakNetGains: value.peakNetGains,
    player: value.player,
    leaderboard: value.leaderboard,
    history: value.history,
    historyHasMore: value.historyHasMore,
  }
}

async function readPerformanceData(response: Response, errorMessage: string): Promise<PerformanceData> {
  const contentType = response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase()
  if (contentType !== 'application/json' && !contentType?.endsWith('+json')) {
    throw new Error(errorMessage)
  }

  try {
    return parsePerformanceData(await response.json())
  } catch {
    throw new Error(errorMessage)
  }
}

function gameFallback(game: string) {
  const titles: Record<string, string> = {
    'tic-tac-toe': 'Tic-tac-toe',
    'word-search': 'Word Search',
    'quiz-arena': 'Quiz Arena',
    'logo-quiz': 'Logo Quiz',
    'tap-tape-arena': 'Tap-Tape Arena',
    'chess-3d': '3D Chess',
    'head-football': 'Head Football',
    'football-19': 'Football 19',
    'striker-3d': 'Striker 3D',
    'ball-rush': 'Ball Rush',
  }
  return titles[game] ?? game
}

function createDemoPerformanceData(playerName: string): PerformanceData {
  const player: PlayerStats = { rank: 4, played: 23, wins: 15, losses: 6, draws: 2 }
  const playedMinutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()

  return {
    netGains: 8_450,
    peakNetGains: 11_200,
    player,
    leaderboard: [
      { rank: 1, name: 'Nova', played: 33, wins: 26, losses: 5, draws: 2 },
      { rank: 2, name: 'Orion', played: 29, wins: 22, losses: 5, draws: 2 },
      { rank: 3, name: 'Atlas', played: 25, wins: 18, losses: 5, draws: 2 },
      { ...player, rank: 4, name: playerName },
      { rank: 5, name: 'Luna', played: 22, wins: 14, losses: 6, draws: 2 },
    ],
    history: [
      { id: 'demo-1', game: 'quiz-arena', opponent: 'Nova', outcome: 'win', netAmount: 1_250, playedAt: playedMinutesAgo(25) },
      { id: 'demo-2', game: 'word-search', opponent: 'Orion', outcome: 'loss', netAmount: -450, playedAt: playedMinutesAgo(95) },
      { id: 'demo-3', game: 'tic-tac-toe', opponent: 'Atlas', outcome: 'win', netAmount: 800, playedAt: playedMinutesAgo(220) },
      { id: 'demo-4', game: 'logo-quiz', opponent: 'Luna', outcome: 'draw', netAmount: 0, playedAt: playedMinutesAgo(390) },
      { id: 'demo-5', game: 'tap-tape-arena', opponent: 'Nova', outcome: 'win', netAmount: 600, playedAt: playedMinutesAgo(620) },
    ],
    historyHasMore: false,
  }
}

type PerformanceDashboardProps = {
  profileName?: string
  profileImage?: string | null
}

export default function PerformanceDashboard({ profileName, profileImage }: PerformanceDashboardProps) {
  const { t, gameTitle, formatAccountAmount, language } = useLocalization()
  const [state, setState] = useState<PerformanceState>({ status: 'loading' })
  const [retryCount, setRetryCount] = useState(0)
  const [loadingMore, setLoadingMore] = useState(false)
  const [historyError, setHistoryError] = useState(false)
  const [leaderboardView, setLeaderboardView] = useState<LeaderboardView>('all')

  useEffect(() => {
    const controller = new AbortController()
    let disposed = false
    let timedOut = false
    const timeoutId = window.setTimeout(() => {
      timedOut = true
      controller.abort()
    }, 8_000)

    async function loadPerformance() {
      try {
        const response = await fetch(`${getAuthApiBaseUrl()}/api/auth/performance`, {
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
        })
        if (response.status === 401) {
          setState({
            status: 'ready',
            data: createDemoPerformanceData(profileName?.trim() || t('performance.demoPlayer')),
            isDemo: true,
          })
          return
        }
        if (!response.ok) throw new Error(t('performance.requestError'))
        const data = await readPerformanceData(response, t('performance.requestError'))
        if (data.player.played === 0 && data.history.length === 0 && data.netGains === 0 && data.peakNetGains === 0) {
          setState({
            status: 'ready',
            data: createDemoPerformanceData(profileName?.trim() || t('performance.demoPlayer')),
            isDemo: true,
          })
          return
        }
        setState({ status: 'ready', data, isDemo: false })
      } catch {
        if (disposed || (controller.signal.aborted && !timedOut)) return
        setState({
          status: 'ready',
          data: createDemoPerformanceData(profileName?.trim() || t('performance.demoPlayer')),
          isDemo: true,
        })
      } finally {
        window.clearTimeout(timeoutId)
      }
    }

    void loadPerformance()
    return () => {
      disposed = true
      window.clearTimeout(timeoutId)
      controller.abort()
    }
  }, [profileName, retryCount, t])

  async function loadEarlierMatches() {
    if (state.status !== 'ready' || loadingMore || !state.data.historyHasMore) return
    setLoadingMore(true)
    setHistoryError(false)
    try {
      const response = await fetch(
        `${getAuthApiBaseUrl()}/api/auth/performance?offset=${state.data.history.length}`,
        { credentials: 'include', cache: 'no-store' },
      )
      if (response.status === 401) {
        setHistoryError(true)
        return
      }
      if (!response.ok) throw new Error(t('performance.historyError'))
      const nextData = await readPerformanceData(response, t('performance.historyError'))
      setState((current) => current.status === 'ready'
        ? {
          status: 'ready',
          data: {
            ...current.data,
            history: [...current.data.history, ...nextData.history],
            historyHasMore: nextData.historyHasMore,
          },
          isDemo: current.isDemo,
        }
        : current)
    } catch {
      setHistoryError(true)
    } finally {
      setLoadingMore(false)
    }
  }

  function retry() {
    setState({ status: 'loading' })
    setRetryCount((count) => count + 1)
  }

  const playerName = profileName?.trim() || t('performance.demoPlayer')
  const currentPlayer = state.status === 'ready' && state.data.player.rank !== null
    ? { ...state.data.player, rank: state.data.player.rank, name: playerName }
    : null
  const leaderboardPlayers = state.status === 'ready'
    ? [
      ...state.data.leaderboard.filter((player) => player.rank !== currentPlayer?.rank),
      ...(currentPlayer ? [currentPlayer] : []),
    ].sort((first, second) => first.rank - second.rank)
    : []
  const podiumPlayers = leaderboardPlayers.filter((player) => player.rank <= 3)
  const visibleLeaderboardPlayers = leaderboardView === 'mine'
    ? currentPlayer ? [currentPlayer] : []
    : leaderboardPlayers
  const leader = leaderboardPlayers[0]

  return (
    <div className="desktop-page performance-page performance-page--arcade">
      <header className="performance-page-heading">
        <h1>
          <span className="performance-heading-mark" aria-hidden="true">
            <span>◆</span>
          </span>
          {t('nav.performance')}
        </h1>
      </header>

      {state.status === 'loading' && (
        <p className="performance-loading" role="status">
          <RefreshCw size={16} aria-hidden="true" />
          {t('performance.loading')}
        </p>
      )}

      {state.status === 'ready' && (
        <>
          <section className="performance-leaderboard" aria-labelledby="performance-leaderboard-title">
            <header className="performance-leaderboard-heading">
              <div>
                <p className="leaderboard-eyebrow">
                  {state.isDemo ? t('performance.leaderboardDemo') : t('performance.rankingRule')}
                </p>
                <h2 id="performance-leaderboard-title">{t('performance.leaderboard')}</h2>
              </div>
            </header>

            <div className="performance-leaderboard-tabs" role="group" aria-label={t('performance.leaderboard')}>
              <button
                className="performance-leaderboard-tab"
                type="button"
                aria-pressed={leaderboardView === 'all'}
                onClick={() => setLeaderboardView('all')}
              >
                {t('performance.leaderboardAll')}
              </button>
              <button
                className="performance-leaderboard-tab"
                type="button"
                aria-pressed={leaderboardView === 'mine'}
                onClick={() => setLeaderboardView('mine')}
              >
                {t('performance.leaderboardMine')}
              </button>
            </div>

            <dl className="performance-leaderboard-stats">
              <div className="performance-leaderboard-stat">
                <dt>{t('performance.leaderboardPlayersShown')}</dt>
                <dd>{leaderboardPlayers.length}</dd>
              </div>
              <div className="performance-leaderboard-stat">
                <dt>{t('performance.myRank')}</dt>
                <dd>{state.data.player.rank === null ? '—' : `#${state.data.player.rank}`}</dd>
              </div>
              <div className="performance-leaderboard-stat">
                <dt>{t('performance.leaderboardRecord')}</dt>
                <dd>{formatAccountAmount(state.data.peakNetGains)}</dd>
              </div>
              <div className="performance-leaderboard-stat">
                <dt>{t('performance.leaderboardToBeat')}</dt>
                <dd>{leader ? leader.wins : '—'}</dd>
              </div>
            </dl>

            {podiumPlayers.length > 0 && (
              <ol className="performance-leaderboard-podium" aria-label={t('performance.leaderboard')}>
                {podiumPlayers.map((player) => (
                  <li className={`performance-podium-player is-rank-${player.rank}`} key={player.rank}>
                    <span className="performance-podium-medal" aria-hidden="true">
                      <img
                        src={podiumTrophyImages[player.rank]}
                        alt=""
                        width={48}
                        height={68}
                        loading="lazy"
                        decoding="async"
                      />
                    </span>
                    <strong className="performance-podium-name">{player.name}</strong>
                    <span className="performance-podium-score">
                      {player.wins} {t('performance.wins')}
                    </span>
                    <div className="performance-podium-step" aria-hidden="true">{player.rank}</div>
                  </li>
                ))}
              </ol>
            )}

            <div className="performance-leaderboard-list-heading">
              <h3>
                {leaderboardView === 'all'
                  ? t('performance.leaderboardAll')
                  : t('performance.leaderboardMine')}
              </h3>
            </div>

            {visibleLeaderboardPlayers.length > 0 ? (
              <ol className="performance-leaderboard-list">
                {visibleLeaderboardPlayers.map((player) => {
                  const isCurrentPlayer = player.rank === state.data.player.rank
                  return (
                    <li
                      className={`performance-leaderboard-row${isCurrentPlayer ? ' is-current' : ''}`}
                      key={player.rank}
                    >
                      <span className={`performance-leaderboard-rank is-rank-${player.rank}`}>
                        {player.rank}
                      </span>
                      <span className="performance-leaderboard-avatar" aria-hidden="true">
                        {player.name.charAt(0).toUpperCase()}
                      </span>
                      <span className="performance-leaderboard-player">
                        <strong>
                          {player.name}
                          {isCurrentPlayer && <span className="performance-leaderboard-you">{t('performance.leaderboardMe')}</span>}
                        </strong>
                        <small>
                          {player.wins} {t('performance.wins')} · {player.played} {t('performance.matches')}
                        </small>
                      </span>
                      <span className="performance-leaderboard-score">
                        <strong>{player.wins}</strong>
                        <small>{t('performance.wins')}</small>
                      </span>
                    </li>
                  )
                })}
              </ol>
            ) : (
              <p className="performance-leaderboard-empty">
                {leaderboardView === 'mine'
                  ? t('performance.leaderboardNoRank')
                  : t('performance.leaderboardEmpty')}
              </p>
            )}
          </section>

          <div className="performance-dashboard-layout">
            <div className="performance-dashboard-left">
              <section className="performance-player-summary" aria-labelledby="performance-my-rank-title">
                <div className="performance-player-heading">
                  <div className="performance-rank-overview">
                    <span>{t('performance.myRank')}</span>
                    <strong id="performance-my-rank-title">
                      {state.data.player.rank === null ? '—' : `#${state.data.player.rank}`}
                    </strong>
                  </div>
                  <div className="performance-profile">
                    <span className="performance-profile-avatar">
                      {profileImage
                        ? <img src={profileImage} alt="" />
                        : <span aria-hidden="true">{playerName.charAt(0).toUpperCase()}</span>}
                    </span>
                    <strong>{playerName}</strong>
                  </div>
                </div>

                <div
                  className="performance-record-bar"
                  role="img"
                  aria-label={`${state.data.player.wins} ${t('performance.wins')}, ${state.data.player.losses} ${t('performance.losses')}, ${state.data.player.draws} ${t('performance.draws')}, ${state.data.player.played} ${t('performance.matches')}`}
                >
                  <span
                    className="is-win"
                    style={{ width: `${state.data.player.played ? state.data.player.wins / state.data.player.played * 100 : 0}%` }}
                  />
                  <span
                    className="is-loss"
                    style={{ width: `${state.data.player.played ? state.data.player.losses / state.data.player.played * 100 : 0}%` }}
                  />
                  <span
                    className="is-draw"
                    style={{ width: `${state.data.player.played ? state.data.player.draws / state.data.player.played * 100 : 0}%` }}
                  />
                </div>
                <p className="performance-record-equation">
                  <strong className="is-win">{state.data.player.wins}</strong>
                  <span>+</span>
                  <strong className="is-loss">{state.data.player.losses}</strong>
                  <span>+</span>
                  <strong className="is-draw">{state.data.player.draws}</strong>
                  <span>=</span>
                  <strong>{state.data.player.played}</strong>
                </p>
                <p className="performance-record-labels">
                  {t('performance.wins')} + {t('performance.losses')} + {t('performance.draws')} = {t('performance.matches')}
                </p>
              </section>

            </div>

            <section className="performance-history" aria-labelledby="performance-history-title">
              <header className="performance-history-heading">
                <div>
                  <p className="leaderboard-eyebrow">
                    {state.isDemo ? t('performance.demoHistoryNote') : t('performance.recordedHistoryNote')}
                  </p>
                  <h2 id="performance-history-title">{t('performance.history')}</h2>
                </div>
                <div className="performance-history-actions">
                  <strong>{state.data.player.played} <span>{t('performance.matches')}</span></strong>
                  {state.isDemo && (
                    <button
                      className="performance-history-retry"
                      type="button"
                      aria-label={t('performance.retry')}
                      title={t('performance.retry')}
                      onClick={retry}
                    >
                      <RefreshCw size={14} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </header>
              {state.data.history.length > 0 ? (
                <>
                  <ol className="performance-history-list">
                    {state.data.history.map((match) => {
                      const signedAmount = match.netAmount > 0
                        ? `+${formatAccountAmount(match.netAmount)}`
                        : formatAccountAmount(match.netAmount)
                      const outcomeLabel = match.outcome === 'win'
                        ? t('performance.win')
                        : match.outcome === 'loss'
                          ? t('performance.loss')
                          : t('performance.draw')
                      return (
                        <li className={`performance-history-row is-${match.outcome}`} key={match.id}>
                          <div className="performance-history-copy">
                            <strong>{gameTitle(match.game, gameFallback(match.game))}</strong>
                            <span>{t('performance.opponent')}: {match.opponent}</span>
                            <time dateTime={match.playedAt}>
                              {new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(match.playedAt))}
                            </time>
                          </div>
                          <div className="performance-history-amount">
                            <span>{outcomeLabel}</span>
                            <strong>{signedAmount}</strong>
                          </div>
                        </li>
                      )
                    })}
                  </ol>
                  {historyError && <p className="performance-history-error" role="alert">{t('performance.historyError')}</p>}
                  {state.data.historyHasMore && (
                    <button
                      className="performance-history-more"
                      type="button"
                      onClick={() => void loadEarlierMatches()}
                      disabled={loadingMore}
                    >
                      {loadingMore ? t('performance.historyLoading') : t('performance.historyMore')}
                    </button>
                  )}
                </>
              ) : (
                <p className="performance-history-empty">{t('performance.historyEmpty')}</p>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}
