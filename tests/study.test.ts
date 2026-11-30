import { describe, expect, it } from 'vitest'
import seed from '../src/data/modules/module-02/knowledge_base.json'
import { makeTicket, prepareModule, registry, shuffled } from '../src/data'
import { graphStages } from '../src/maps'
import { decodeProgress, reviewPriority, scheduleCard, summarize, weakScores, type Activity } from '../src/progress'
import { metadataSchema, moduleSchema } from '../src/schema'
import { matches, normalize } from '../src/ui'

const meta = registry[0]
const module = prepareModule(meta, moduleSchema.parse(seed))
const progress = () => decodeProgress(JSON.stringify({ version: 1, theme: 'system', questions: {}, cards: {}, modules: {}, history: {} }))

describe('учебная база и формирование билетов', () => {
  it('выбирает по одному вопросу из четырёх заданных диапазонов', () => {
    for (let i = 0; i < 250; i++) {
      const ticket = makeTicket(module)
      expect(ticket.map(q => q.topic_id)).toEqual(['cell', 'inflammation', 'fever', 'allergy'])
      ticket.forEach((q, index) => {
        const [start, end] = meta.exam.pools[index].range!
        expect(q.number).toBeGreaterThanOrEqual(start)
        expect(q.number).toBeLessThanOrEqual(end)
      })
    }
  })

  it('поддерживает другую структуру модуля и совпадающие локальные ID', () => {
    const metadata = metadataSchema.parse({ id: 'module-local-test', number: 9, title: 'Проверка', description: 'Фикстура', exam: { minutes: 5, pools: [{ topic: 'cell', count: 2 }] } })
    const questions = seed.questions.filter(q => q.topic_id === 'cell').slice(0, 3)
    const fixture = prepareModule(metadata, moduleSchema.parse({ ...seed, topics: [{ ...seed.topics[0], question_ids: questions.map(q => q.id) }], questions, tables: [], flashcards: [], exercises: [], topic_maps: [], glossary: [], reference_sections: [] }))
    const state = progress()
    state.questions['module-02:Q01'] = { status: 'ready' }
    expect(summarize(fixture, state).ready).toBe(0)
    expect(summarize(module, state).ready).toBe(1)
    expect(makeTicket(fixture, () => .5)).toHaveLength(2)
    expect(makeTicket(fixture, () => .5, q => q.number)[0].number).toBe(3)
  })

  it('сохраняет ID вариантов и последовательностей при перемешивании', () => {
    for (const quiz of module.quizzes) expect(shuffled(quiz.choices).find(choice => choice.id === quiz.correct_choice_id)).toBeDefined()
    for (const ordering of module.orderings) expect(new Set(shuffled(ordering.steps).map(step => step.id))).toEqual(new Set(ordering.correct_order))
  })

  it('собирает цикл целиком и сохраняет параллельные ветви', () => {
    const ids = ['start', 'a', 'b', 'c', 'stop']
    const edges = [['start', 'a'], ['start', 'c'], ['a', 'b'], ['b', 'a'], ['b', 'stop'], ['c', 'stop']]
    expect(graphStages({ kind: 'directed_graph', nodes: ids.map(id => ({ id, label: id })), edges: edges.map(([source, target]) => ({ source, target, label: 'связь' })) }))
      .toEqual([[['start']], [['a', 'b'], ['c']], [['stop']]])
  })

  it('нормализует буквенные варианты и обозначения', () => {
    expect(normalize('ПЕЧЁНЬ')).toBe('печень')
    expect(matches('ФНО-α', 'TNF-alpha')).toBe(true)
    expect(matches('АТФ', 'ATP')).toBe(true)
    expect(matches('Ca²⁺', 'кальций')).toBe(true)
  })
})

describe('локальный прогресс', () => {
  it('не засчитывает просмотр в изученные', () => {
    const state = progress()
    state.questions['module-02:Q01'] = { status: 'unseen', viewedAt: 123 }
    expect(summarize(module, state)).toMatchObject({ viewed: 1, learned: 0 })
  })

  it('назначает интервалы повторения, учитывает прошлый интервал и ошибки', () => {
    const time = Date.UTC(2026, 10, 30)
    const first = scheduleCard(undefined, 2, time)
    expect(first.dueAt).toBe(time + 3 * 86_400_000)
    const next = scheduleCard(first, 3, first.dueAt)
    expect(next.interval).toBe(9 * 86_400_000)
    const wrong = scheduleCard(next, 0, next.dueAt)
    expect(wrong.errors).toEqual([next.dueAt])
    expect(wrong.repetitions).toBe(3)
    expect(wrong.interval).toBe(600_000)
  })

  it('учитывает последнее задание и ставит выраженные пробелы в начало', () => {
    const state = progress()
    const now = 100_000_000_000
    const attempt = (id: string, score: number): Activity => ({ id, kind: 'quiz', at: now, results: [{ questionId: 'Q01', itemId: 'test', score }] })
    state.history['module-02'] = [attempt('new', 1), attempt('old', 0)]
    state.questions['module-02:Q05'] = { status: 'review' }
    expect(weakScores(module, state, now).get('Q01')).toBeUndefined()
    expect(reviewPriority(module, state, now)[0].question.id).toBe('Q05')
  })

  it('отклоняет чужую версию резервной копии и неверные значения', () => {
    expect(() => decodeProgress(JSON.stringify({ ...progress(), version: 2 }))).toThrow()
    expect(() => decodeProgress(JSON.stringify({ ...progress(), questions: { 'module-02:Q01': { status: 'bad' } } }))).toThrow()
    expect(decodeProgress(JSON.stringify(progress()))).toEqual(progress())
  })
})
