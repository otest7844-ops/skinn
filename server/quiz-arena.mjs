import {
  QUIZ_TOPIC_CATEGORIES,
  QUIZ_TOPIC_QUESTIONS,
  validateQuizQuestionBank,
} from '../shared/quiz-questions.mjs'

export const QUIZ_DEFAULT_CONFIG = Object.freeze({
  questionTimeMs: 15_000,
  revealTimeMs: 5_000,
  questionCount: 15,
  startingJokers: 3,
})

const KNOWLEDGE_QUESTIONS = [
  { id: 'pasted-045', prompt: 'Quelle est la capitale du Sénégal ?', correct: 'Dakar', wrong: ['Thiès', 'Saint-Louis', 'Kaolack'], category: 'Pays et géographie', difficulty: 'Facile' },
  { prompt: 'Quel est le plus grand océan ?', correct: 'Le Pacifique', wrong: ['L’Atlantique', 'L’océan Indien', 'L’Arctique'], category: 'Culture' },
  { prompt: 'Quel élément a pour symbole chimique Au ?', correct: 'L’or', wrong: ['L’argent', 'Le cuivre', 'Le fer'], category: 'Sciences' },
  { prompt: 'Quelle planète est la plus chaude du système solaire ?', correct: 'Vénus', wrong: ['Mercure', 'Mars', 'Jupiter'], category: 'Sciences' },
  { prompt: 'Qui a écrit « Le Petit Prince » ?', correct: 'Antoine de Saint-Exupéry', wrong: ['Jules Verne', 'Victor Hugo', 'Albert Camus'], category: 'Littérature' },
  { prompt: 'Combien de mois ont au moins 28 jours ?', correct: '12', wrong: ['1', '2', '11'], category: 'Logique' },
  { prompt: 'Combien de côtés possède un hexagone ?', correct: '6', wrong: ['5', '7', '8'], category: 'Mathématiques' },
  { prompt: 'Quel animal est le plus rapide en piqué ?', correct: 'Le faucon pèlerin', wrong: ['L’aigle royal', 'Le martinet', 'Le colibri'], category: 'Nature' },
  { prompt: 'Quelle est la capitale du Japon ?', correct: 'Tokyo', wrong: ['Kyoto', 'Osaka', 'Hiroshima'], category: 'Géographie' },
  { prompt: 'Combien d’os compte le squelette adulte humain ?', correct: '206', wrong: ['201', '212', '198'], category: 'Sciences' },
  { id: 'pasted-047', prompt: 'Quel est le plus petit pays du monde ?', correct: 'Vatican', wrong: ['Monaco', 'Nauru', 'Malte'], category: 'Pays et géographie', difficulty: 'Facile' },
  { prompt: 'Quel métal est liquide à température ambiante ?', correct: 'Le mercure', wrong: ['Le fer', 'Le zinc', 'L’argent'], category: 'Sciences' },
  { prompt: 'En quelle année est tombé le mur de Berlin ?', correct: '1989', wrong: ['1987', '1990', '1991'], category: 'Histoire' },
  { prompt: 'Quelle est la racine carrée de 144 ?', correct: '12', wrong: ['10', '14', '16'], category: 'Calcul' },
  { prompt: 'Un fermier a 17 moutons. Tous sauf 9 meurent. Combien en reste-t-il ?', correct: '9', wrong: ['8', '17', '0'], category: 'Question piège' },
  { prompt: 'Quel est le symbole chimique du fer ?', correct: 'Fe', wrong: ['F', 'Ir', 'Fr'], category: 'Sciences' },
  { prompt: 'Quelle est la capitale du Cameroun ?', correct: 'Yaoundé', wrong: ['Douala', 'Bamenda', 'Garoua'], category: 'Géographie' },
  { prompt: 'Combien de secondes y a-t-il dans 3 minutes ?', correct: '180', wrong: ['120', '150', '240'], category: 'Calcul' },
  { prompt: 'Quel pays a pour capitale Canberra ?', correct: 'L’Australie', wrong: ['La Nouvelle-Zélande', 'Le Canada', 'L’Afrique du Sud'], category: 'Géographie' },
  { prompt: 'Quel est le plus grand désert du monde ?', correct: 'L’Antarctique', wrong: ['Le Sahara', 'Le Gobi', 'Le désert d’Arabie'], category: 'Géographie' },
  { prompt: 'Quel est le plus petit os du corps humain ?', correct: 'L’étrier', wrong: ['Le marteau', 'L’enclume', 'Le coccyx'], category: 'Sciences' },
  { prompt: 'Quel est le plus long fleuve d’Europe ?', correct: 'La Volga', wrong: ['Le Danube', 'Le Rhin', 'La Seine'], category: 'Géographie' },
  { prompt: 'Quelle est la vitesse de la lumière dans le vide ?', correct: '300 000 km/s', wrong: ['150 000 km/s', '30 000 km/s', '3 000 000 km/s'], category: 'Sciences' },
  { prompt: 'Quel est le seul mammifère capable de voler ?', correct: 'La chauve-souris', wrong: ['L’écureuil volant', 'Le pétauriste', 'Le lémurien'], category: 'Nature' },
  { prompt: 'Qui a découvert la pénicilline ?', correct: 'Alexander Fleming', wrong: ['Louis Pasteur', 'Robert Koch', 'Marie Curie'], category: 'Sciences' },
  { prompt: 'Qui a chanté « Billie Jean » ?', correct: 'Michael Jackson', wrong: ['Prince', 'Stevie Wonder', 'Lionel Richie'], category: 'Artistes' },
  { prompt: 'Qui a peint « Les Demoiselles d’Avignon » ?', correct: 'Picasso', wrong: ['Matisse', 'Braque', 'Dalí'], category: 'Artistes' },
  { prompt: 'Quel est le pays d’origine du chanteur Burna Boy ?', correct: 'Le Nigeria', wrong: ['Le Ghana', 'L’Afrique du Sud', 'Le Kenya'], category: 'Artistes' },
  { prompt: 'Qui a composé « Les Quatre Saisons » ?', correct: 'Vivaldi', wrong: ['Bach', 'Mozart', 'Haendel'], category: 'Artistes' },
  { prompt: 'Qui a sculpté « Le Penseur » ?', correct: 'Rodin', wrong: ['Camille Claudel', 'Michel-Ange', 'Giacometti'], category: 'Artistes' },
  { prompt: 'Qui a écrit « Germinal » ?', correct: 'Émile Zola', wrong: ['Stendhal', 'Victor Hugo', 'Balzac'], category: 'Littérature' },
  { prompt: 'Qui a écrit « Le Rouge et le Noir » ?', correct: 'Stendhal', wrong: ['Émile Zola', 'Camus', 'Flaubert'], category: 'Littérature' },
  { prompt: 'Qui a chanté « Waka Waka » pour la Coupe du monde 2010 ?', correct: 'Shakira', wrong: ['Beyoncé', 'Jennifer Lopez', 'Rihanna'], category: 'Artistes' },
  ...QUIZ_TOPIC_QUESTIONS,
]

const UNIQUE_STATIC_QUESTIONS = []
const UNIQUE_PROMPTS = new Set()
for (const question of [...KNOWLEDGE_QUESTIONS, ...QUIZ_TOPIC_QUESTIONS]) {
  const key = question.prompt.trim().toLocaleLowerCase('fr-FR')
  if (!UNIQUE_PROMPTS.has(key)) {
    UNIQUE_PROMPTS.add(key)
    UNIQUE_STATIC_QUESTIONS.push(question)
  }
}

export const QUIZ_BANK_VALIDATION = validateQuizQuestionBank(UNIQUE_STATIC_QUESTIONS)

if (!QUIZ_BANK_VALIDATION.ok) {
  throw new Error(`Banque Quiz Arena invalide:\n${QUIZ_BANK_VALIDATION.errors.join('\n')}`)
}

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

function formatNumber(value) {
  return value.toLocaleString('fr-FR')
}

function createNumericQuestion(random, level) {
  const generators = [
    () => {
      const a = 11 + Math.floor(random() * (50 + level * 3))
      const b = 3 + Math.floor(random() * (10 + level))
      return [`Combien font ${a} × ${b} ?`, a * b, 'Calcul']
    },
    () => {
      const a = 100 + Math.floor(random() * 900)
      const b = 100 + Math.floor(random() * 900)
      return [`Combien font ${formatNumber(a)} + ${formatNumber(b)} ?`, a + b, 'Calcul']
    },
    () => {
      const a = 500 + Math.floor(random() * 500)
      const b = 100 + Math.floor(random() * 400)
      return [`Combien font ${formatNumber(a)} − ${formatNumber(b)} ?`, a - b, 'Calcul']
    },
    () => {
      const percent = shuffle([5, 10, 15, 20, 25, 30, 40, 60, 75, 80, 90], random)[0]
      const amount = 20 * (1 + Math.floor(random() * 100))
      return [`Combien font ${percent} % de ${formatNumber(amount)} ?`, percent * amount / 100, 'Pourcentage']
    },
    () => {
      const start = 1 + Math.floor(random() * 60)
      const difference = 2 + Math.floor(random() * 28)
      return [`Suite : ${start}, ${start + difference}, ${start + 2 * difference}, ${start + 3 * difference}, … ?`, start + 4 * difference, 'Logique']
    },
    () => {
      const start = 2 + Math.floor(random() * 5)
      const ratio = 2 + Math.floor(random() * 3)
      return [`Suite : ${start}, ${start * ratio}, ${start * ratio ** 2}, ${start * ratio ** 3}, … ?`, start * ratio ** 4, 'Logique']
    },
    () => {
      const minutes = 11 + Math.floor(random() * 89)
      return [`Combien de secondes dans ${minutes} minutes ?`, minutes * 60, 'Conversion']
    },
    () => {
      const root = 11 + Math.floor(random() * 89)
      return [`Quelle est la racine carrée de ${formatNumber(root * root)} ?`, root, 'Calcul']
    },
  ]
  const [prompt, correct, category] = generators[Math.floor(random() * generators.length)]()
  const offsets = shuffle([1, -1, 2, -2, 10, -10, 100, -100, 5, -5, 11, -9, Math.round(correct * 0.1), -Math.round(correct * 0.1)], random)
  const wrong = [...new Set(offsets.map((offset) => correct + offset).filter((value) => value >= 0 && value !== correct))].slice(0, 3)
  while (wrong.length < 3) wrong.push(correct + wrong.length + 1)
  const formattedOptions = [...new Set([correct, ...wrong].map(formatNumber))]
  while (formattedOptions.length < 4) {
    const fallback = formatNumber(correct + formattedOptions.length + 1)
    if (!formattedOptions.includes(fallback)) formattedOptions.push(fallback)
  }
  const options = shuffle(formattedOptions.slice(0, 4), random)
  return { prompt, category, options, correctIndex: options.indexOf(formatNumber(correct)) }
}

function createQuestion(random, level, requiredCategory = null, usedPrompts = new Set()) {
  const difficulty = level % 3 === 0 ? 'Facile' : level % 3 === 1 ? 'Intermédiaire' : 'Difficile'
  const pools = []

  if (requiredCategory) {
    pools.push(KNOWLEDGE_QUESTIONS.filter((question) =>
      question.category === requiredCategory
      && (!question.difficulty || question.difficulty === difficulty)))
    pools.push(QUIZ_TOPIC_QUESTIONS.filter((question) =>
      question.category === requiredCategory
      && (!question.difficulty || question.difficulty === difficulty)))
  }

  if (!requiredCategory && !pools.some((pool) => pool.length > 0)) {
    pools.push(KNOWLEDGE_QUESTIONS.filter((question) =>
      !question.difficulty || question.difficulty === difficulty))
    pools.push(QUIZ_TOPIC_QUESTIONS.filter((question) =>
      !question.difficulty || question.difficulty === difficulty))
  }

  const numericChance = requiredCategory ? 0 : 0.25
  if (random() < numericChance) {
    const numeric = createNumericQuestion(random, level)
    return {
      ...numeric,
      difficulty,
    }
  }

  const isUnused = (question) =>
    !usedPrompts.has(question.prompt.trim().toLocaleLowerCase('fr-FR'))
  let compatible = pools.flat().filter(isUnused)
  if (requiredCategory && compatible.length === 0) {
    compatible = [...KNOWLEDGE_QUESTIONS, ...QUIZ_TOPIC_QUESTIONS]
      .filter((question) => question.category === requiredCategory && isUnused(question))
  }
  if (compatible.length === 0) {
    if (requiredCategory) return null
    const numeric = createNumericQuestion(random, level)
    return { ...numeric, difficulty }
  }

  const source = compatible[Math.floor(random() * compatible.length)]
  if (!source || typeof source.correct !== 'string'
    || !Array.isArray(source.wrong) || source.wrong.length !== 3) {
    if (requiredCategory) return null
    const numeric = createNumericQuestion(random, level)
    return { ...numeric, difficulty }
  }

  const options = shuffle([source.correct, ...source.wrong], random)
  return {
    id: source.id,
    prompt: source.prompt,
    category: source.category,
    difficulty,
    explanation: source.explanation,
    source: source.source,
    options,
    correctIndex: options.indexOf(source.correct),
  }
}

function finishRoundReveal(state, now) {
  state.phase = 'reveal'
  state.revealEndsAt = now + state.revealTimeMs
  state.roundDeadline = null
}

function finishMatch(state) {
  state.status = 'finished'
  state.phase = 'finished'
  state.winner = state.scores[0] === state.scores[1]
    ? null
    : state.scores[0] > state.scores[1] ? 0 : 1
}

export function createQuizArenaMatch(seed, now = Date.now(), options = {}) {
  const random = randomSource(seed)
  const questionTimeMs = Number.isFinite(options.questionTimeMs) && options.questionTimeMs > 0
    ? options.questionTimeMs
    : QUIZ_DEFAULT_CONFIG.questionTimeMs
  const revealTimeMs = Number.isFinite(options.revealTimeMs) && options.revealTimeMs > 0
    ? options.revealTimeMs
    : QUIZ_DEFAULT_CONFIG.revealTimeMs
  const questionCount = Number.isInteger(options.questionCount) && options.questionCount > 0
    ? options.questionCount
    : QUIZ_DEFAULT_CONFIG.questionCount
  const startingJokers = Number.isInteger(options.startingJokers) && options.startingJokers >= 0
    ? options.startingJokers
    : QUIZ_DEFAULT_CONFIG.startingJokers
  const categoryAvailable = typeof options.category === 'string'
    && [...KNOWLEDGE_QUESTIONS, ...QUIZ_TOPIC_QUESTIONS]
      .some((question) => question.category === options.category)
  const requestedCategory = categoryAvailable ? options.category : null
  const topicOrder = shuffle(
    requestedCategory && (QUIZ_TOPIC_CATEGORIES.includes(requestedCategory)
      || QUIZ_TOPIC_QUESTIONS.some((question) => question.category === requestedCategory))
      ? [requestedCategory]
      : QUIZ_TOPIC_CATEGORIES,
    random,
  )
  const usedPrompts = new Set()
  const questions = []
  const effectiveQuestionCount = requestedCategory
    ? Math.min(questionCount, [...KNOWLEDGE_QUESTIONS, ...QUIZ_TOPIC_QUESTIONS]
      .filter((question, index, all) =>
        question.category === requestedCategory
        && all.findIndex((candidate) => candidate.prompt.trim().toLocaleLowerCase('fr-FR')
          === question.prompt.trim().toLocaleLowerCase('fr-FR')) === index)
      .length)
    : questionCount

  for (let index = 0; index < effectiveQuestionCount; index += 1) {
    let question = null
    for (let attempt = 0; attempt < 12 && !question; attempt += 1) {
      const candidateCategory = requestedCategory || topicOrder[index % topicOrder.length]
      const candidate = createQuestion(random, index, candidateCategory, usedPrompts)
      if (!candidate) break
      const key = candidate.prompt.trim().toLocaleLowerCase('fr-FR')
      if (!usedPrompts.has(key)) question = candidate
    }
    if (!question && !requestedCategory) {
      const numeric = createNumericQuestion(random, index)
      question = { ...numeric, difficulty: index % 3 === 0 ? 'Facile' : index % 3 === 1 ? 'Intermédiaire' : 'Difficile' }
    }
    if (!question) continue
    usedPrompts.add(question.prompt.trim().toLocaleLowerCase('fr-FR'))
    questions.push(question)
  }

  return {
    status: 'playing',
    phase: 'question',
    round: 0,
    questions,
    questionCount: questions.length,
    questionTimeMs,
    revealTimeMs,
    scores: [0, 0],
    correctAnswers: [0, 0],
    wrongAnswers: [0, 0],
    answerHistory: [[], []],
    jokers: [startingJokers, startingJokers],
    submitted: [false, false],
    answers: [null, null],
    results: [null, null],
    eliminated: [[], []],
    roundDeadline: now + questionTimeMs,
    revealEndsAt: null,
    winner: null,
  }
}

export function quizArenaPlayerSnapshot(state, slot, now = Date.now()) {
  const question = state.questions[state.round]
  return {
    status: state.status,
    phase: state.phase,
    round: state.round,
    questionCount: state.questionCount ?? state.questions.length,
    correctAnswers: [...state.correctAnswers],
    wrongAnswers: [...state.wrongAnswers],
    answerHistory: state.answerHistory[slot].map((entry) => ({ ...entry })),
    ...(state.phase === 'reveal' || state.phase === 'finished'
      ? { result: state.results[slot], opponentResult: state.results[1 - slot] }
      : {}),
    question: question ? {
      prompt: question.prompt,
      category: question.category,
      difficulty: question.difficulty,
      options: [...question.options],
      ...(state.phase === 'reveal' || state.phase === 'finished'
        ? {
            correctIndex: question.correctIndex,
            explanation: question.explanation,
            source: question.source,
          }
        : {}),
    } : null,
    scores: [...state.scores],
    jokers: [...state.jokers],
    submitted: [...state.submitted],
    eliminated: [...state.eliminated[slot]],
    roundRemainingMs: state.phase === 'question' ? Math.max(0, state.roundDeadline - now) : 0,
    revealRemainingMs: state.phase === 'reveal' ? Math.max(0, state.revealEndsAt - now) : 0,
    winner: state.winner,
  }
}

export function submitQuizArenaAnswer(state, slot, answer, now = Date.now()) {
  if (!state || state.status !== 'playing' || state.phase !== 'question'
    || (slot !== 0 && slot !== 1) || !Number.isInteger(answer) || answer < 0 || answer > 3
    || state.submitted[slot] || now >= state.roundDeadline
    || state.eliminated[slot].includes(answer)) {
    return { ok: false, error: 'Cette réponse n’est plus disponible.' }
  }

  state.submitted[slot] = true
  state.answers[slot] = answer
  return { ok: true }
}

export function activateQuizArenaJoker(state, slot, now = Date.now()) {
  if (!state || state.status !== 'playing' || state.phase !== 'question'
    || (slot !== 0 && slot !== 1) || state.submitted[slot]
    || state.jokers[slot] <= 0 || now >= state.roundDeadline) {
    return { ok: false, error: 'Ce joker n’est plus disponible.' }
  }
  if (state.eliminated[slot].length > 0) {
    return { ok: false, error: 'Le joker a déjà été utilisé pour cette question.' }
  }

  const correctIndex = state.questions[state.round].correctIndex
  const wrongOptions = [0, 1, 2, 3].filter((index) => index !== correctIndex)
  const random = randomSource((state.round + 1) * 7919 + slot * 104729 + state.scores[slot])
  state.eliminated[slot] = shuffle(wrongOptions, random).slice(0, 2)
  state.jokers[slot] -= 1
  return { ok: true }
}

export const useQuizArenaJoker = activateQuizArenaJoker

export function tickQuizArenaMatch(state, now = Date.now()) {
  if (!state || state.status !== 'playing') return false

  if (state.phase === 'question' && now >= state.roundDeadline) {
    const correctIndex = state.questions[state.round].correctIndex
    state.answers.forEach((answer, slot) => {
      if (answer === null) {
        state.results[slot] = null
        state.wrongAnswers[slot] = (state.wrongAnswers[slot] ?? 0) + 1
        state.answerHistory[slot].push({
          round: state.round,
          prompt: state.questions[state.round].prompt,
          selectedIndex: null,
          correct: false,
          correctIndex,
          points: 0,
        })
        return
      }
      const correct = answer === correctIndex
      state.results[slot] = correct
      const points = correct ? 100 : 0
      if (correct) state.scores[slot] += points
      if (correct) {
        state.correctAnswers[slot] = (state.correctAnswers[slot] ?? 0) + 1
      } else {
        state.wrongAnswers[slot] = (state.wrongAnswers[slot] ?? 0) + 1
      }
      state.answerHistory[slot].push({
        round: state.round,
        prompt: state.questions[state.round].prompt,
        selectedIndex: answer,
        correct,
        correctIndex,
        points,
      })
    })
    finishRoundReveal(state, now)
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
  state.answers = [null, null]
  state.results = [null, null]
  state.eliminated = [[], []]
  state.roundDeadline = now + state.questionTimeMs
  state.revealEndsAt = null
  return true
}
