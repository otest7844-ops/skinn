import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Zap } from 'lucide-react'
import type { ArenaRoomView } from './ArenaRoom'
import './QuizArena.css'

type QuizArenaProps = {
  room: ArenaRoomView | null
  onClose: () => void
  onAction: (type: string, data?: object) => void
}

export default function QuizArena({ room, onClose, onAction }: QuizArenaProps) {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const submittedRoundRef = useRef<number | null>(null)
  const [selection, setSelection] = useState<{ round: number; answer: number } | null>(null)
  const round = room?.gameState?.round ?? -1
  const selectedAnswer = selection?.round === round ? selection.answer : null

  useEffect(() => {
    if (room) return
    function handleMessage(event: MessageEvent) {
      if (
        event.origin === window.location.origin
        && event.source === frameRef.current?.contentWindow
        && event.data?.type === 'quiz-arena:close'
      ) {
        onClose()
      }
    }

    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [onClose, room])

  if (room?.gameState) {
    const gameState = room.gameState
    const questionActive = room.phase === 'running' && gameState.phase === 'question'
    const hasAnswered = gameState.submitted?.[room.yourSlot] ?? false
    const remaining = gameState.roundRemainingMs ?? 0
    const revealRemaining = gameState.revealRemainingMs ?? 0
    const isRevealing = gameState.phase === 'reveal' || gameState.phase === 'finished'
    const opponentName = room.players.find((player) => player.slot !== room.yourSlot)?.name ?? 'Adversaire'
    const questionNumber = (gameState.round ?? 0) + 1
    const questionCount = gameState.questionCount ?? 15

    return (
      <main className="quiz-arena-online">
        <header className="quiz-arena-online-header">
          <button type="button" className="quiz-arena-back" onClick={onClose} aria-label="Quitter le quiz">
            <ArrowLeft size={22} />
          </button>
          <span className="quiz-arena-question-count">QUESTION {questionNumber}/{questionCount}</span>
          <span className="quiz-arena-mode-mark" aria-label="Duel multijoueur">⚔️</span>
        </header>
        <section className="quiz-arena-online-card">
          <div className="quiz-arena-online-meta">
            <span>{gameState.question?.category ?? 'Quiz Arène'}</span>
            <span>{isRevealing ? 'Bonne réponse révélée' : hasAnswered || selectedAnswer !== null ? 'Réponse enregistrée' : 'À vous de jouer'}</span>
          </div>
          <div className="quiz-arena-progress" aria-label={`${Math.ceil((questionActive ? remaining : revealRemaining) / 1000)} secondes restantes`}>
            <span style={{ width: `${Math.min(100, questionActive ? remaining / 150 : revealRemaining / 50)}%` }} />
          </div>
          <strong className="quiz-arena-timer" aria-live="off">
            {questionActive ? Math.ceil(remaining / 1000) : gameState.phase === 'reveal' ? Math.ceil(revealRemaining / 1000) : '—'}
          </strong>
          <div className="quiz-arena-question-box">
            <h1>{gameState.question?.prompt ?? 'En attente de la question…'}</h1>
          </div>
          <div className="quiz-arena-vs" aria-label="Scores des joueurs">
            <div className="is-you"><span>Vous</span><b>{gameState.scores?.[room.yourSlot] ?? 0}</b></div>
            <div className="is-opponent"><span>{opponentName}</span><b>{gameState.scores?.[1 - room.yourSlot] ?? 0}</b></div>
          </div>
          <div className="quiz-arena-options">
            {(gameState.question?.options ?? []).map((option, index) => {
              const correct = isRevealing && gameState.question?.correctIndex === index
              const incorrectChoice = isRevealing && selectedAnswer === index && !correct
              const className = [
                correct ? 'is-correct' : '',
                incorrectChoice ? 'is-wrong' : '',
                !isRevealing && selectedAnswer === index ? 'is-selected' : '',
              ].filter(Boolean).join(' ')
              return (
                <button
                  type="button"
                  key={`${gameState.round}-${index}`}
                  className={className}
                  aria-pressed={selectedAnswer === index}
                  disabled={!questionActive || hasAnswered || selectedAnswer !== null || gameState.eliminated?.includes(index)}
                  onClick={() => {
                    if (submittedRoundRef.current === round) return
                    submittedRoundRef.current = round
                    setSelection({ round, answer: index })
                    onAction('quiz:answer', { answer: index })
                  }}
                >
                  <b>{'ABCD'[index]}</b>
                  <span className="quiz-arena-option-text">{option}</span>
                </button>
              )
            })}
          </div>
          <div className="quiz-arena-online-footer">
            <button
              type="button"
              className="quiz-arena-joker"
              disabled={!questionActive || hasAnswered || (gameState.jokers?.[room.yourSlot] ?? 0) < 1 || (gameState.eliminated?.length ?? 0) > 0}
              onClick={() => onAction('quiz:joker')}
            >
              <Zap size={21} fill="currentColor" /> Joker 50/50
              <b>{gameState.jokers?.[room.yourSlot] ?? 0}</b>
            </button>
          </div>
          {gameState.phase === 'reveal' && (
            <p className="quiz-arena-feedback" role="status">
              {gameState.result === true ? 'Bonne réponse ! +100 points.' : gameState.result === false ? 'Réponse incorrecte.' : 'Temps écoulé.'}
              {gameState.question?.explanation ? ` ${gameState.question.explanation}` : ''}
            </p>
          )}
          {hasAnswered && gameState.phase === 'question' && (
            <p className="quiz-arena-feedback" role="status">Réponse enregistrée. Le chrono continue jusqu’à la fin de la question.</p>
          )}
          {gameState.phase === 'finished' && (
            <div className="quiz-arena-feedback" role="status">
              <strong>{gameState.winner === null ? 'Égalité !' : gameState.winner === room.yourSlot ? 'Victoire !' : 'Défaite.'}</strong>
              <span>{gameState.correctAnswers?.[room.yourSlot] ?? 0} bonnes réponses · {gameState.wrongAnswers?.[room.yourSlot] ?? 0} mauvaises réponses</span>
            </div>
          )}
        </section>
      </main>
    )
  }

  return (
    <iframe
      ref={frameRef}
      className="quiz-arena-frame"
      src="/games/quiz-arene.html"
      title="Quiz Arène"
      allow="autoplay"
    />
  )
}
