import rawRegistry from './data/modules/registry.json'
import { metadataSchema, moduleSchema, type Knowledge, type Metadata, type Question, type Topic } from './schema'

export const registry = rawRegistry.map(value => metadataSchema.parse(value)).sort((a, b) => a.number - b.number)
const imports = import.meta.glob('./data/modules/*/knowledge_base.json', { import: 'default' })

export function prepareModule(meta: Metadata, data: Knowledge) {
  const questions = [...data.questions].sort((a, b) => a.number - b.number)
  return {
    ...data, meta, questions,
    questionById: new Map(questions.map(q => [q.id, q])),
    topicById: new Map(data.topics.map(topic => [topic.id, topic])),
    tableById: new Map(data.tables.map(table => [table.id, table])),
    sourceById: new Map(data.sources.map(source => [source.id, source])),
    quizzes: data.exercises.filter(x => x.kind === 'single_choice'),
    orderings: data.exercises.filter(x => x.kind === 'ordering'),
    cases: data.exercises.filter(x => x.kind === 'case'),
  }
}

export type StudyModule = ReturnType<typeof prepareModule>
const modules = new Map<string, Promise<StudyModule>>()

export function loadModule(id: string) {
  const existing = modules.get(id)
  if (existing) return existing
  const meta = registry.find(value => value.id === id)
  const load = imports[`./data/modules/${id}/knowledge_base.json`]
  if (!meta || !load) return Promise.reject(new Error('В реестре нет базы этого модуля.'))
  const promise = load().then(raw => prepareModule(meta, moduleSchema.parse(raw))).catch(error => {
    modules.delete(id)
    throw error
  })
  modules.set(id, promise)
  return promise
}

export const modulePath = (moduleId: string, page = '') => `/m/${moduleId}${page ? '/' + page : ''}`
export const questionPath = (data: StudyModule, id: string) => modulePath(data.meta.id, `q/${id}`)
export const itemKey = (moduleId: string, id: string) => `${moduleId}:${id}`

export function topicInfo(data: StudyModule, topic: Topic) {
  const display = data.meta.topics[topic.id]
  return { ...display, title: display?.title ?? topic.title, accent: display?.accent ?? 'indigo' }
}

export function shuffled<T>(items: readonly T[], random = Math.random): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export function makeTicket(data: StudyModule, random = Math.random, priority?: (q: Question) => number) {
  return data.meta.exam.pools.flatMap(({ topic, count, range }) => {
    const pool = shuffled(data.questions.filter(q => q.topic_id === topic && (!range || (q.number >= range[0] && q.number <= range[1]))), random)
    if (pool.length < count) throw new Error('В теме недостаточно вопросов для билета.')
    if (priority) pool.sort((a, b) => priority(b) - priority(a))
    return pool.slice(0, count)
  })
}
