const QUESTION_TIME_MS = 15_000
const REVEAL_TIME_MS = 3_000
const LOGO_QUIZ_QUESTION_COUNT = 12

const LOGOS = [
  { id: 'solara', answer: 'Solara', aliases: [] },
  { id: 'orbita', answer: 'Orbita', aliases: ['Orbital'] },
  { id: 'verdelle', answer: 'Verdelle', aliases: ['Verdel'] },
  { id: 'tidewell', answer: 'Tidewell', aliases: ['Tide Well'] },
  { id: 'cindrel', answer: 'Cindrel', aliases: ['Cinderel'] },
  { id: 'auralis', answer: 'Auralis', aliases: ['Aurelis'] },
  { id: 'petalune', answer: 'Petalune', aliases: ['Petal Moon'] },
  { id: 'mistral', answer: 'Mistral', aliases: [] },
  { id: 'coralia', answer: 'Coralia', aliases: ['Coral'] },
  { id: 'nivelle', answer: 'Nivelle', aliases: ['Nivella'] },
  { id: 'vespera', answer: 'Vespera', aliases: ['Vesper'] },
  { id: 'rocana', answer: 'Rocana', aliases: ['Rocca'] },
]

function randomSource(seed) {
  let state = (seed >>> 0) || 1
  return () => {
    state = (1664525 * state + 1013904223) >>> 0
    return state / 0x100000000
  }
}

function shuffle(values, random) {
  const shuffled = values.slice()
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1))
    ;[shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]]
  }
  return shuffled
}

function normalizeAnswer(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

function enterReveal(state, now) {
  state.phase = 'reveal'
  state.revealEndsAt = now + REVEAL_TIME_MS
  state.roundDeadline = null
}

function finishMatch(state) {
  state.status = 'finished'
  state.phase = 'finished'
  state.winner = state.scores[0] === state.scores[1]
    ? null
    : state.scores[0] > state.scores[1] ? 0 : 1
}

export function createLogoQuizMatch(seed, now = Date.now()) {
  const logos = shuffle(LOGOS, randomSource(seed)).slice(0, LOGO_QUIZ_QUESTION_COUNT)
  return {
    status: 'playing',
    phase: 'question',
    round: 0,
    questions: logos,
    scores: [0, 0],
    submitted: [false, false],
    results: [null, null],
    roundDeadline: now + QUESTION_TIME_MS,
    revealEndsAt: null,
    winner: null,
  }
}

export function logoQuizPlayerSnapshot(state, slot, now = Date.now()) {
  const question = state.questions[state.round]
  return {
    status: state.status,
    phase: state.phase,
    round: state.round,
    questionCount: state.questions.length,
    question: question ? {
      logoId: question.id,
      ...(state.phase === 'reveal' || state.phase === 'finished'
        ? { answer: question.answer }
        : {}),
    } : null,
    scores: [...state.scores],
    submitted: [...state.submitted],
    answerResult: state.results[slot],
    roundRemainingMs: state.phase === 'question' ? Math.max(0, state.roundDeadline - now) : 0,
    revealRemainingMs: state.phase === 'reveal' ? Math.max(0, state.revealEndsAt - now) : 0,
    winner: state.winner,
  }
}

export function submitLogoQuizAnswer(state, slot, answer, now = Date.now()) {
  if (!state || state.status !== 'playing' || state.phase !== 'question'
    || (slot !== 0 && slot !== 1) || typeof answer !== 'string'
    || answer.trim().length === 0 || answer.length > 80 || state.submitted[slot]
    || now >= state.roundDeadline) {
    return { ok: false, error: 'Cette réponse n’est plus disponible.' }
  }

  const question = state.questions[state.round]
  const normalized = normalizeAnswer(answer)
  const correct = [question.answer, ...question.aliases]
    .some((candidate) => normalizeAnswer(candidate) === normalized)
  state.submitted[slot] = true
  state.results[slot] = correct ? 'correct' : 'wrong'
  if (correct) {
    state.scores[slot] += 100 + Math.ceil((state.roundDeadline - now) / 1000) * 10
  }
  if (state.submitted.every(Boolean)) enterReveal(state, now)
  return { ok: true }
}

export function tickLogoQuizMatch(state, now = Date.now()) {
  if (!state || state.status !== 'playing') return false

  if (state.phase === 'question' && now >= state.roundDeadline) {
    state.results = state.results.map((result) => result ?? 'timeout')
    enterReveal(state, now)
    return true
  }

  if (state.phase !== 'reveal' || now < state.revealEndsAt) return false
  if (state.round >= state.questions.length - 1) {
    finishMatch(state)
    return true
  }

  state.round += 1
  state.phase = 'question'
  state.submitted = [false, false]
  state.results = [null, null]
  state.roundDeadline = now + QUESTION_TIME_MS
  state.revealEndsAt = null
  return true
}
