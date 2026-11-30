import { useSyncExternalStore } from 'react'
import { z } from 'zod'
import { itemKey, type StudyModule } from './data'

export const statuses = ['unseen', 'learning', 'review', 'understand', 'ready'] as const
export type Status = typeof statuses[number]
export const statusLabel: Record<Status, string> = {
  unseen: 'Не изучен', learning: 'Изучаю', review: 'Повторить', understand: 'Понимаю', ready: 'Готов к устному ответу',
}
const time = z.number().int().nonnegative()
const count = z.number().int().nonnegative()
const grade = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)])
export type Grade = z.infer<typeof grade>
const questionState = z.object({ status: z.enum(statuses), viewedAt: time.optional(), assessedAt: time.optional(), favorite: z.boolean().optional() })
const cardState = z.object({ repetitions: count, lastGrade: grade, lastAt: time, dueAt: time, interval: time, errors: z.array(time), favorite: z.boolean().optional() })
const activity = z.object({
  id: z.string(), kind: z.enum(['quiz', 'ordering', 'oral', 'card', 'case', 'recall']), at: time,
  results: z.array(z.object({ questionId: z.string(), itemId: z.string().optional(), score: z.number().min(0).max(1) })).min(1),
})
const quizDraft = z.object({ ids: z.array(z.string()).min(1), choices: z.record(z.string(), z.array(z.string())), answers: z.record(z.string(), z.string()), index: count, mode: z.enum(['learn', 'exam']), started: z.string() })
const cardDraft = z.object({ ids: z.array(z.string()).min(1), index: count })
const orderDraft = z.object({ id: z.string(), order: z.array(z.string()) })
const record = <T extends z.ZodType>(value: T) => z.record(z.string().regex(/^[\w-]+:[\w.-]+$/), value)
const moduleState = z.object({
  lastQuestion: z.string().optional(), lastOral: z.array(z.string()).optional(),
  quiz: quizDraft.optional(), cards: cardDraft.optional(), ordering: orderDraft.optional(),
})
const progressSchema = z.object({
  version: z.literal(1), theme: z.enum(['system', 'light', 'dark']),
  questions: record(questionState), cards: record(cardState),
  modules: z.record(z.string().regex(/^[\w-]+$/), moduleState),
  history: z.record(z.string().regex(/^[\w-]+$/), z.array(activity)),
})

type Progress = z.infer<typeof progressSchema>
export type Activity = z.infer<typeof activity>
export type CardState = z.infer<typeof cardState>
export type QuizDraft = z.infer<typeof quizDraft>
export type ModuleState = z.infer<typeof moduleState>
const empty = (): Progress => ({ version: 1, theme: 'system', questions: {}, cards: {}, modules: {}, history: {} })
const key = 'pathophysiology-study:v1'
const listeners = new Set<() => void>()
let storageNotice = ''

function readProgress(): Progress {
  try {
    const raw = localStorage.getItem(key)
    return raw ? decodeProgress(raw) : empty()
  } catch {
    storageNotice = 'Локальные данные не удалось прочитать. Можно импортировать резервную копию в настройках.'
    return empty()
  }
}
let state = typeof window === 'undefined' ? empty() : readProgress()

export function decodeProgress(raw: string): Progress {
  if (raw.length > 10_000_000) throw new Error('Файл прогресса слишком большой.')
  return progressSchema.parse(JSON.parse(raw))
}

function emit() { listeners.forEach(listener => listener()) }
function commit(next: Progress) {
  state = next
  try {
    localStorage.setItem(key, JSON.stringify(state))
    storageNotice = ''
  } catch {
    storageNotice = 'Браузер не смог сохранить изменения. Экспортируйте прогресс перед закрытием страницы.'
  }
  emit()
}
if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) {
      state = readProgress()
      emit()
    }
  })
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export const useProgress = () => useSyncExternalStore(subscribe, () => state)
export const getStorageNotice = () => storageNotice
export const getProgress = () => state
export const importProgress = (raw: string) => commit(decodeProgress(raw))
export const resetProgress = () => commit({ ...empty(), theme: state.theme })
export const setTheme = (theme: Progress['theme']) => commit({ ...state, theme })

export function setModule(moduleId: string, patch: Partial<ModuleState>) {
  commit({ ...state, modules: { ...state.modules, [moduleId]: { ...state.modules[moduleId], ...patch } } })
}
export function setQuestion(moduleId: string, id: string, patch: Partial<z.infer<typeof questionState>>) {
  const key = itemKey(moduleId, id)
  const questions = { ...state.questions, [key]: { ...(state.questions[key] ?? { status: 'unseen' }), ...patch } }
  const modules = patch.viewedAt
    ? { ...state.modules, [moduleId]: { ...state.modules[moduleId], lastQuestion: id } }
    : state.modules
  commit({ ...state, questions, modules })
}

const day = 86_400_000
export function scheduleCard(previous: CardState | undefined, rating: Grade, now: number): CardState {
  const prior = previous?.interval ?? 0
  const interval = [
    10 * 60_000,
    Math.max(day, Math.round(prior * 1.2)),
    Math.max(3 * day, Math.round(prior * 2)),
    Math.max(7 * day, Math.round(prior * 3)),
  ][rating]
  const capped = Math.min(interval, 180 * day)
  return {
    repetitions: (previous?.repetitions ?? 0) + 1, lastGrade: rating, lastAt: now,
    interval: capped, dueAt: now + capped, favorite: previous?.favorite,
    errors: rating < 2 ? [...(previous?.errors ?? []), now] : previous?.errors ?? [],
  }
}
export function favoriteCard(moduleId: string, id: string) {
  const key = itemKey(moduleId, id)
  const previous = state.cards[key] ?? { repetitions: 0, lastGrade: 0, lastAt: 0, dueAt: 0, interval: 0, errors: [] }
  commit({ ...state, cards: { ...state.cards, [key]: { ...previous, favorite: !previous.favorite } } })
}

function historyWith(current: Progress, moduleId: string, entry: Activity) {
  const history = current.history[moduleId] ?? []
  return history.some(old => old.id === entry.id) ? current.history : { ...current.history, [moduleId]: [entry, ...history] }
}
export function logActivity(moduleId: string, kind: Activity['kind'], results: Activity['results'], id: string = crypto.randomUUID()) {
  commit({ ...state, history: historyWith(state, moduleId, { id, kind, results, at: Date.now() }) })
}
export function rateCard(moduleId: string, id: string, questionId: string, rating: Grade, next: ModuleState['cards']) {
  const key = itemKey(moduleId, id)
  const at = Date.now()
  const entry: Activity = { id: crypto.randomUUID(), kind: 'card', at, results: [{ questionId, itemId: id, score: rating / 3 }] }
  commit({
    ...state, cards: { ...state.cards, [key]: scheduleCard(state.cards[key], rating, at) },
    history: historyWith(state, moduleId, entry), modules: { ...state.modules, [moduleId]: { ...state.modules[moduleId], cards: next } },
  })
}
export function finishExercise(moduleId: string, draft: 'quiz' | 'ordering', results: Activity['results'], id: string = crypto.randomUUID()) {
  commit({
    ...state, modules: { ...state.modules, [moduleId]: { ...state.modules[moduleId], [draft]: undefined } },
    history: historyWith(state, moduleId, { id, kind: draft, at: Date.now(), results }),
  })
}

export function studied(status?: Status) { return status === 'understand' || status === 'ready' }
export function summarize(data: StudyModule, progress: Progress, ids = data.questions.map(q => q.id)) {
  const items = ids.map(id => progress.questions[itemKey(data.meta.id, id)])
  return {
    total: ids.length, viewed: items.filter(item => item?.viewedAt).length,
    learned: items.filter(item => studied(item?.status)).length,
    review: items.filter(item => item?.status === 'review').length,
    ready: items.filter(item => item?.status === 'ready').length,
  }
}
export function weakScores(data: StudyModule, progress: Progress, now = Date.now()) {
  const moduleId = data.meta.id
  const weights = { quiz: 3, ordering: 3, oral: 4, card: 2, case: 2, recall: 2 }
  const scores = new Map<string, number>()
  const add = (id: string, score: number) => scores.set(id, (scores.get(id) ?? 0) + score)
  const latest = new Set<string>()
  for (const q of data.questions) {
    if (progress.questions[itemKey(moduleId, q.id)]?.status === 'review') add(q.id, 4)
  }
  for (const session of progress.history[moduleId] ?? []) {
    for (const result of session.results) {
      const signature = `${session.kind}:${result.questionId}:${result.itemId ?? ''}`
      if (latest.has(signature)) continue
      latest.add(signature)
      const recency = now - session.at > 30 * day ? 0.5 : 1
      if (result.score < 0.75) add(result.questionId, (1 - result.score) * weights[session.kind] * recency)
    }
  }
  for (const card of data.flashcards) {
    const entry = progress.cards[itemKey(moduleId, card.id)]
    if (entry?.repetitions && entry.dueAt <= now) add(card.question_id, 1)
  }
  return scores
}
export function reviewPriority(data: StudyModule, progress: Progress, now = Date.now()) {
  const weak = weakScores(data, progress, now)
  return data.questions.map(q => {
    const entry = progress.questions[itemKey(data.meta.id, q.id)]
    const last = entry?.assessedAt ?? entry?.viewedAt
    return { question: q, weakness: weak.get(q.id) ?? 0, delay: last ? Math.min((now - last) / day / 14, 2) : 1 }
  }).sort((a, b) => (b.weakness + b.delay) - (a.weakness + a.delay) || a.question.number - b.question.number)
}
