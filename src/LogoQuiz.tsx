import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Sparkles } from 'lucide-react'
import type { ArenaRoomView, LogoQuizId } from './ArenaRoom'
import { useLocalization } from './useLocalization'
import './LogoQuiz.css'

type LogoQuizProps = {
  room: ArenaRoomView | null
  onClose: () => void
  onAction: (type: string, data?: object) => void
}

function LogoArtwork({ logoId }: { logoId: LogoQuizId }) {
  const paths: Record<LogoQuizId, ReactNode> = {
    solara: <><circle cx="50" cy="50" r="15" /><path d="M50 8v17M50 75v17M8 50h17M75 50h17M20 20l12 12M68 68l12 12M80 20 68 32M32 68 20 80" /></>,
    orbita: <><circle cx="50" cy="50" r="9" /><ellipse cx="50" cy="50" rx="39" ry="17" transform="rotate(-32 50 50)" /><path d="m75 22 3-9 3 9 9 3-9 3-3 9-3-9-9-3z" /></>,
    verdelle: <><path d="M18 72C20 37 43 15 82 18c-2 39-24 62-59 64" /><path d="M24 76c15-19 31-34 51-49M44 56l-2-19M57 44l19 2" /></>,
    tidewell: <><path d="M12 38c10-11 20-11 30 0s20 11 30 0 20-11 30 0M12 57c10-11 20-11 30 0s20 11 30 0 20-11 30 0M12 76c10-11 20-11 30 0s20 11 30 0 20-11 30 0" /></>,
    cindrel: <><path d="M53 12c5 20-12 22-4 38 4-7 11-11 13-21 17 18 22 32 14 48-6 12-18 17-31 13-19-5-26-23-18-40 4-9 12-17 13-29 5 5 9 12 9 20" /></>,
    auralis: <><path d="m10 78 24-37 16 22 13-17 27 32z" /><path d="m28 50 6-9 7 10M57 57l6-11 8 12" /><path d="M13 86h74" /></>,
    petalune: <><ellipse cx="50" cy="29" rx="10" ry="20" /><ellipse cx="50" cy="71" rx="10" ry="20" /><ellipse cx="29" cy="50" rx="20" ry="10" /><ellipse cx="71" cy="50" rx="20" ry="10" /><circle cx="50" cy="50" r="8" /></>,
    mistral: <><path d="M14 35h43c17 0 17-20 3-20-7 0-11 5-11 11M14 51h60c18 0 18 22 2 22-8 0-12-5-12-11M14 67h26" /><path d="M15 83h35" /></>,
    coralia: <><path d="M50 14c-22 0-34 17-34 36 0 22 15 36 34 36s34-14 34-36c0-19-12-36-34-36z" /><path d="M50 18v64M50 30 32 23M50 42 23 37M50 55 18 54M50 68 25 72M50 30l18-7M50 42l27-5M50 55l32-1M50 68l25 4" /></>,
    nivelle: <><path d="M50 12v76M17 31l66 38M17 69l66-38M42 20l8-8 8 8M42 80l8 8 8-8M21 39l-4-8 11 1M72 68l11 1-4-8M28 66l-11 3 4-10M72 34l11-3-4 10" /></>,
    vespera: <><path d="M68 15c-8 5-13 14-13 25 0 17 14 31 31 31 4 0 8-1 12-2-6 13-20 22-36 22-22 0-40-18-40-40 0-21 16-38 36-40 4 0 7 1 10 4z" /></>,
    rocana: <><path d="m50 12 32 18v40L50 88 18 70V30z" /><path d="M34 63 50 35l17 28zM42 63l8-13 9 13" /></>,
  }
  const shape = paths[logoId]

  return (
    <svg viewBox="0 0 100 100" className={`logo-quiz-art logo-quiz-art--${logoId}`} aria-hidden="true">
      {shape}
    </svg>
  )
}

export default function LogoQuiz({ room, onClose, onAction }: LogoQuizProps) {
  const { t } = useLocalization()
  const [answer, setAnswer] = useState('')
  const game = room?.gameState?.logoQuiz ?? null
  const question = game?.question ?? null

  useEffect(() => {
    setAnswer('')
  }, [game?.round])

  if (!room || !game || !question) {
    return <main className="logo-quiz-game" role="status">{t('game.loading')}</main>
  }

  const secondsRemaining = Math.ceil(game.roundRemainingMs / 1000)
  const canAnswer = game.phase === 'question' && !game.submitted[room.yourSlot]
  const result = game.phase === 'finished'
    ? game.winner === null
      ? t('logoQuiz.draw')
      : game.winner === room.yourSlot ? t('logoQuiz.win') : t('logoQuiz.loss')
    : null
  const feedback = game.answerResult === 'correct'
    ? t('logoQuiz.correct')
    : game.answerResult === 'wrong'
      ? t('logoQuiz.wrong')
      : game.answerResult === 'timeout'
        ? t('logoQuiz.timeout')
        : game.submitted[room.yourSlot]
          ? t('logoQuiz.waiting')
          : ''

  function submitAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canAnswer || !answer.trim()) return
    onAction('logo-quiz:answer', { answer })
  }

  return (
    <main className="logo-quiz-game">
      <div className="logo-quiz-shell">
        <div className="logo-quiz-scoreboard" aria-label={t('logoQuiz.score')}>
          {room.players.map((player) => (
            <div className={`logo-quiz-player${player.you ? ' is-you' : ''}`} key={player.slot}>
              <span>{player.name}</span>
              <strong>{game.scores[player.slot] ?? 0}</strong>
            </div>
          ))}
          <div className="logo-quiz-round">
            {t('logoQuiz.round')} <strong>{Math.min(game.round + 1, game.questionCount)}/{game.questionCount}</strong>
          </div>
        </div>

        {result ? (
          <section className="logo-quiz-result" aria-live="polite">
            <Sparkles size={38} aria-hidden="true" />
            <h1>{result}</h1>
            <p>{t('logoQuiz.score')}: {game.scores[room.yourSlot]} — {game.scores[room.yourSlot === 0 ? 1 : 0]}</p>
            <button type="button" className="logo-quiz-submit" onClick={() => onAction('rematch')}>
              {t('logoQuiz.rematch')}
            </button>
            <button type="button" className="logo-quiz-exit" onClick={onClose}>{t('game.back')}</button>
          </section>
        ) : (
          <>
            <div className="logo-quiz-timer-row">
              <span>{t('logoQuiz.timeLeft')}</span>
              <strong className={secondsRemaining <= 5 && game.phase === 'question' ? 'is-urgent' : ''}>
                {game.phase === 'question' ? `${secondsRemaining}s` : '…'}
              </strong>
            </div>
            <div
              className="logo-quiz-timer-track"
              role="progressbar"
              aria-label={t('logoQuiz.timeLeft')}
              aria-valuemin={0}
              aria-valuemax={15}
              aria-valuenow={game.phase === 'question' ? secondsRemaining : 0}
            >
              <span style={{ transform: `scaleX(${game.phase === 'question' ? Math.max(0, game.roundRemainingMs / 15_000) : 0})` }} />
            </div>

            <section className="logo-quiz-challenge" aria-label={t('logoQuiz.prompt')}>
              <div className={`logo-quiz-logo-card${game.answerResult === 'correct' ? ' is-correct' : ''}${game.answerResult === 'wrong' || game.answerResult === 'timeout' ? ' is-wrong' : ''}`}>
                <span className="logo-quiz-card-glint" aria-hidden="true" />
                <div className="logo-quiz-medallion" role="img" aria-label={t('logoQuiz.logoAlt')}>
                  <LogoArtwork logoId={question.logoId} />
                </div>
                <span className="logo-quiz-card-stamp" aria-hidden="true">?</span>
              </div>
              <h1>{t('logoQuiz.prompt')}</h1>
              <p className="logo-quiz-note">{t('logoQuiz.originalLogos')}</p>
              <form className="logo-quiz-answer-form" onSubmit={submitAnswer}>
                <label className="visually-hidden" htmlFor="logo-quiz-answer">{t('logoQuiz.prompt')}</label>
                <input
                  id="logo-quiz-answer"
                  value={answer}
                  maxLength={80}
                  autoComplete="off"
                  disabled={!canAnswer}
                  onChange={(event) => setAnswer(event.target.value)}
                  placeholder={t('logoQuiz.placeholder')}
                />
                <button className="logo-quiz-submit" type="submit" disabled={!canAnswer || !answer.trim()}>
                  {t('logoQuiz.submit')}
                </button>
              </form>
              <p className={`logo-quiz-feedback${game.answerResult ? ` is-${game.answerResult}` : ''}`} aria-live="polite">
                {feedback}
              </p>
              {question.answer && (
                <p className="logo-quiz-reveal" aria-live="polite">
                  {t('logoQuiz.answer')}: <strong>{question.answer}</strong>
                </p>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  )
}
