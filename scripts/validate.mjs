import { readFile } from 'node:fs/promises'
import { metadataSchema, moduleSchema } from '../src/schema.ts'

const root = new URL('../src/data/modules/', import.meta.url)
const read = async relative => JSON.parse(await readFile(new URL(relative, root), 'utf8'))
const registry = (await read('registry.json')).map(value => metadataSchema.parse(value))
const errors = []
const warnings = []
const externalChecks = []
const require = (condition, message) => { if (!condition) errors.push(message) }
const warn = (condition, message) => { if (!condition) warnings.push(message) }
function unique(values, name) {
  const found = new Set()
  for (const value of values) {
    require(!found.has(value), `${name}: повтор ${value}`)
    found.add(value)
  }
  return found
}
function links(values, valid, name) {
  for (const value of values) require(valid.has(value), `${name}: неизвестная ссылка ${value}`)
}
function graph(value, name) {
  const nodes = unique(value.nodes.map(n => n.id), `${name}: узлы`)
  require(nodes.size > 0, `${name}: нет узлов`)
  unique(value.edges.map(e => JSON.stringify([e.source, e.target, e.label])), `${name}: рёбра`)
  for (const edge of value.edges) links([edge.source, edge.target], nodes, `${name}: ребро ${edge.label}`)
}

require(registry.length > 0, 'Реестр пуст')
unique(registry.map(meta => meta.id), 'Реестр ID')
unique(registry.map(meta => meta.number), 'Реестр номеров')
for (const meta of registry) {
  const data = moduleSchema.parse(await read(`${meta.id}/knowledge_base.json`))
  const { questions, topics, exercises, tables, sources, flashcards, topic_maps, glossary, reference_sections } = data
  const prefix = meta.id
  const topicIds = unique(topics.map(topic => topic.id), `${prefix}: темы`)
  const questionIds = unique(questions.map(q => q.id), `${prefix}: вопросы`)
  unique(questions.map(q => q.number), `${prefix}: номера вопросов`)
  const tableIds = unique(tables.map(table => table.id), `${prefix}: таблицы`)
  const sourceIds = unique(sources.map(source => source.id), `${prefix}: источники`)
  for (const source of sources) {
    const url = source.alternate_url ?? source.url
    if (url) externalChecks.push({ id: source.id, url })
  }
  const questionById = new Map(questions.map(q => [q.id, q]))
  const counts = { topics: topics.length, questions: questions.length, tables: tables.length, flashcards: flashcards.length, topic_maps: topic_maps.length, glossary: glossary.length, reference_sections: reference_sections.length, graphs: questions.filter(q => q.graph).length }
  for (const kind of ['ordering', 'single_choice', 'case', 'short_answer']) counts[kind] = exercises.filter(item => item.kind === kind).length
  for (const [key, count] of Object.entries(meta.expectedCounts ?? {})) require(counts[key] === count, `${prefix}: ${key}: ожидалось ${count}, найдено ${counts[key]}`)

  for (const [name, list] of Object.entries({ exercises, flashcards, topic_maps, reference_sections })) {
    unique(list.map(item => item.id), `${prefix}: ${name}`)
  }
  unique(glossary.map(item => item.term.toLowerCase()), `${prefix}: словарь`)
  const assigned = unique(topics.flatMap(topic => topic.question_ids), `${prefix}: распределение вопросов`)
  links(questionIds, assigned, `${prefix}: вне тем`)
  for (const topic of topics) {
    links(topic.question_ids, questionIds, `${prefix}/${topic.id}`)
    for (const id of topic.question_ids) require(questionById.get(id)?.topic_id === topic.id, `${prefix}: тема ${id} расходится с каталогом`)
  }
  for (const q of questions) {
    const name = `${prefix}/${q.id}`
    links([q.topic_id], topicIds, name)
    links(q.related_question_ids, questionIds, name)
    links(q.table_ids, tableIds, name)
    links(q.source_ids, sourceIds, name)
    warn(Boolean(q.source_note || q.source_ids.length), `${name}: нет источников`)
    for (const mechanism of [q.graph, q.expanded_graph].filter(Boolean)) {
      graph(mechanism, name)
      warn(Boolean(q.pathogenesis_summary || mechanism.edges.length), `${name}: нет текстового представления схемы`)
      for (const node of mechanism.nodes) links(node.question_ids ?? [], questionIds, `${name}: связанный вопрос узла ${node.id}`)
    }
  }
  for (const table of tables) {
    links(table.question_ids, questionIds, `${prefix}/${table.id}`)
    require(table.columns.length > 0 && table.rows.length > 0, `${prefix}/${table.id}: пустая таблица`)
    require(table.rows.every(row => row.length === table.columns.length), `${prefix}/${table.id}: число столбцов в строке расходится с заголовком`)
  }
  for (const card of flashcards) links([card.question_id], questionIds, `${prefix}/${card.id}`)
  for (const exercise of exercises) {
    const name = `${prefix}/${exercise.id}`
    links([exercise.question_id], questionIds, name)
    if (exercise.kind === 'ordering') {
      const stepIds = unique(exercise.steps.map(step => step.id), name)
      const orderIds = unique(exercise.correct_order, `${name}: ключ`)
      links(orderIds, stepIds, name)
      require(orderIds.size === stepIds.size, `${name}: порядок неполный`)
      if (exercise.transition_explanations) require(exercise.transition_explanations.length === stepIds.size - 1, `${name}: неполные пояснения к переходам`)
    } else if (exercise.kind === 'single_choice') {
      const choiceIds = unique(exercise.choices.map(choice => choice.id), name)
      links([exercise.correct_choice_id], choiceIds, name)
    } else {
      links(exercise.related_question_ids ?? [], questionIds, name)
    }
  }
  for (const map of topic_maps) {
    const topicId = map.topic_id ?? map.id.replace(/^MAP-/, '')
    links([topicId], topicIds, `${prefix}/${map.id}`)
    graph(map, `${prefix}/${map.id}`)
    links(map.nodes.filter(node => node.kind === 'question').map(node => node.id), questionIds, `${prefix}/${map.id}`)
    for (const node of map.nodes) links(node.question_ids ?? [], questionIds, `${prefix}/${map.id}/${node.id}`)
  }
  for (const term of glossary) {
    links(term.question_ids ?? [], questionIds, `${prefix}: термин ${term.term}`)
    links(term.topic_ids ?? [], topicIds, `${prefix}: термин ${term.term}`)
  }
  for (const section of reference_sections) links([section.topic_id], topicIds, `${prefix}/${section.id}`)
  unique(meta.exam.pools.map(pool => pool.topic), `${prefix}: темы зачёта`)
  for (const { topic, count, range } of meta.exam.pools) {
    links([topic], topicIds, `${prefix}: зачёт`)
    require(questions.filter(q => q.topic_id === topic && (!range || (q.number >= range[0] && q.number <= range[1]))).length >= count, `${prefix}: недостаточно вопросов в ${topic}`)
    if (prefix === 'module-02' && range) {
      const expected = Array.from({ length: range[1] - range[0] + 1 }, (_, index) => range[0] + index)
      const actual = questions.filter(q => q.topic_id === topic).map(q => q.number).sort((a, b) => a - b)
      require(expected.join(',') === actual.join(','), `${prefix}: ${topic} — неверный диапазон`)
    }
  }
  if (prefix === 'module-02') {
    require(questions.every(q => q.id === `Q${String(q.number).padStart(2, '0')}` && q.number >= 1 && q.number <= 72), `${prefix}: требуется соответствие Q01–Q72`)
    require(meta.exam.pools.length === 4 && meta.exam.pools.every(pool => pool.count === 1), `${prefix}: билет должен содержать один вопрос из каждой из четырёх тем`)
  }
  console.log(`${prefix} • ${data.schema_version} • ${JSON.stringify(counts)}`)
}
if (process.argv.includes('--links')) {
  await Promise.all(externalChecks.map(async ({ id, url }) => {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(10_000), headers: { 'User-Agent': 'Mozilla/5.0' } })
      require(response.ok, `Источник ${id}: HTTP ${response.status} — ${url}`)
      await response.body?.cancel()
    } catch (error) {
      require(false, `Источник ${id}: ${error.message} — ${url}`)
    }
  }))
  console.log(`Внешних ссылок проверено: ${externalChecks.length}`)
}
for (const warning of warnings) console.warn(warning)
for (const error of errors) console.error(error)
if (errors.length) process.exitCode = 1
