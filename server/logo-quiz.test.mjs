import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createLogoQuizMatch,
  logoQuizPlayerSnapshot,
  submitLogoQuizAnswer,
  tickLogoQuizMatch,
} from './logo-quiz.mjs'

test('logo quiz questions hide the answer and give each player private feedback', () => {
  const state = createLogoQuizMatch(42, 1000)
  const answer = state.questions[0].answer

  assert.equal(state.questions.length, 12)
  assert.equal(state.roundDeadline, 16_000)
  assert.equal('answer' in logoQuizPlayerSnapshot(state, 0, 1000).question, false)
  assert.deepEqual(submitLogoQuizAnswer(state, 0, `  ${answer.toUpperCase()}  `, 2000), { ok: true })
  assert.equal(logoQuizPlayerSnapshot(state, 0, 2000).answerResult, 'correct')
  assert.equal(logoQuizPlayerSnapshot(state, 1, 2000).answerResult, null)
  assert.equal(state.scores[0], 240)
  assert.equal(submitLogoQuizAnswer(state, 0, answer, 2100).ok, false)
})

test('logo quiz marks unanswered players on timeout and reveals the name', () => {
  const state = createLogoQuizMatch(7, 0)
  const answer = state.questions[0].answer

  submitLogoQuizAnswer(state, 0, 'not this logo', 1000)
  assert.equal(tickLogoQuizMatch(state, 15_000), true)
  assert.equal(state.phase, 'reveal')
  assert.equal(logoQuizPlayerSnapshot(state, 0, 15_000).answerResult, 'wrong')
  assert.equal(logoQuizPlayerSnapshot(state, 1, 15_000).answerResult, 'timeout')
  assert.equal(logoQuizPlayerSnapshot(state, 1, 15_000).question.answer, answer)
  assert.equal(tickLogoQuizMatch(state, 17_999), false)
  assert.equal(tickLogoQuizMatch(state, 18_000), true)
  assert.equal(state.round, 1)
  assert.equal(state.phase, 'question')
})
