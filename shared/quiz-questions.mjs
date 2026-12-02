export { QUIZ_TOPIC_CATEGORIES, QUIZ_TOPIC_QUESTIONS } from '../public/games/quiz-question-data.js'

export function validateQuizQuestionBank(bank) {
  const errors = []
  const prompts = new Set()
  const ids = new Set()

  if (!Array.isArray(bank)) {
    return { ok: false, errors: ['La banque de questions doit être un tableau.'], validCount: 0 }
  }

  bank.forEach((question, index) => {
    const label = `Question ${index + 1}`
    if (!question || typeof question !== 'object') {
      errors.push(`${label}: données invalides.`)
      return
    }
    if (typeof question.prompt !== 'string' || !question.prompt.trim()) {
      errors.push(`${label}: prompt manquant.`)
    } else if (prompts.has(question.prompt.trim().toLocaleLowerCase('fr-FR'))) {
      errors.push(`${label}: question dupliquée.`)
    } else {
      prompts.add(question.prompt.trim().toLocaleLowerCase('fr-FR'))
    }
    if (typeof question.correct !== 'string' || !question.correct.trim()) {
      errors.push(`${label}: bonne réponse manquante.`)
    }
    if (!Array.isArray(question.wrong) || question.wrong.length !== 3) {
      errors.push(`${label}: exactement trois mauvaises réponses sont requises.`)
    } else {
      const options = [question.correct, ...question.wrong].filter((value) => typeof value === 'string')
      if (new Set(options.map((value) => value.trim().toLocaleLowerCase('fr-FR'))).size !== 4) {
        errors.push(`${label}: propositions dupliquées.`)
      }
      if (typeof question.correct === 'string' && question.wrong.some((value) =>
        typeof value === 'string'
        && value.trim().toLocaleLowerCase('fr-FR') === question.correct.trim().toLocaleLowerCase('fr-FR'))) {
        errors.push(`${label}: la bonne réponse apparaît aussi parmi les mauvaises.`)
      }
    }
    if (typeof question.category !== 'string' || !question.category.trim()) {
      errors.push(`${label}: catégorie manquante.`)
    }
    if (question.id !== undefined) {
      if (typeof question.id !== 'string' || !question.id.trim()) {
        errors.push(`${label}: identifiant invalide.`)
      } else if (ids.has(question.id)) {
        errors.push(`${label}: identifiant dupliqué.`)
      } else {
        ids.add(question.id)
      }
    }
    if (question.difficulty !== undefined
      && !['Facile', 'Intermédiaire', 'Difficile'].includes(question.difficulty)) {
      errors.push(`${label}: difficulté invalide.`)
    }
  })

  return { ok: errors.length === 0, errors, validCount: bank.length - errors.length }
}
