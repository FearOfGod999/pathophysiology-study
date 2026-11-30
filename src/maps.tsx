import { lazy, Suspense, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, GitBranch, RotateCcw } from 'lucide-react'
import { modulePath, questionPath, topicInfo, type StudyModule } from './data'
import type { GraphData, Question } from './schema'
import { Empty, Glossed, PageTitle, percent, ProgressBar } from './ui'

const Graph = lazy(() => import('./graph'))
const pending = <div className="panel" role="status">Загрузка схемы…</div>

export function graphStages(graph: GraphData) {
  const nodeIds = new Set(graph.nodes.map(node => node.id))
  const links = graph.edges.filter(edge => nodeIds.has(edge.source) && nodeIds.has(edge.target))
  const reached = (root: string) => {
    const found = new Set([root])
    const todo = [root]
    while (todo.length) {
      const current = todo.pop()
      links.filter(edge => edge.source === current).forEach(edge => {
        if (!found.has(edge.target)) { found.add(edge.target); todo.push(edge.target) }
      })
    }
    return found
  }
  const reach = new Map([...nodeIds].map(id => [id, reached(id)]))
  const assigned = new Set<string>()
  const components: string[][] = []
  for (const id of nodeIds) {
    if (assigned.has(id)) continue
    const group = [...reach.get(id)!].filter(other => reach.get(other)?.has(id))
    group.forEach(id => assigned.add(id))
    components.push(group)
  }
  const owners = new Map(components.flatMap((group, i) => group.map(id => [id, i] as const)))
  const remaining = new Set(components.keys())
  const stages: string[][][] = []
  while (remaining.size) {
    const roots = [...remaining].filter(index => !links.some(edge => owners.get(edge.target) === index && owners.get(edge.source) !== index && remaining.has(owners.get(edge.source)!)))
    if (!roots.length) break
    stages.push(roots.map(index => components[index]))
    roots.forEach(index => remaining.delete(index))
  }
  return stages
}

function Walk({ data, question, graph }: { data: StudyModule; question: Question; graph: NonNullable<Question['graph']> }) {
  const [step, setStep] = useState(0)
  const [expanded, setExpanded] = useState(false)
  const stages = graphStages(graph)
  if (!stages.length) return <Empty>В схеме отсутствуют звенья.</Empty>
  const active = stages[step].flat()
  const node = (id: string) => graph.nodes.find(node => node.id === id)
  return <>
    <div className="panel walk">
      <div className="section-title"><h2>Этап {step + 1} из {stages.length}</h2><Link className="text-link" to={questionPath(data, question.id)}>Полный ответ <ArrowRight size={16}/></Link></div>
      <ProgressBar value={percent(step + 1, stages.length)} label="Этапы изучения"/>
      {stages[step].length > 1 && <p className="muted">На этом этапе показаны параллельные ветви схемы.</p>}
      <div className="walk-stage" key={step}>{stages[step].map(group => <section key={group[0]} className="walk-group">
        {group.length > 1 && <span className="chip">Циклическая связь</span>}
        {group.map(id => {
          const item = node(id)
          const previous = graph.edges.filter(edge => edge.target === id)
          const following = graph.edges.filter(edge => edge.source === id)
          return item && <div key={id}><h3><Glossed text={item.label} glossary={data.glossary}/></h3>
            {item.description && <p><Glossed text={item.description} glossary={data.glossary}/></p>}
            {previous.length > 0 && <div className="walk-rel"><strong>Что к этому приводит</strong><ul>{previous.map((edge, i) => <li key={i}>{node(edge.source)?.label} <span>— {edge.explanation ?? edge.label}</span></li>)}</ul></div>}
            {following.length > 0 && <div className="walk-rel"><strong>Что происходит дальше</strong><ul>{following.map((edge, i) => <li key={i}>{node(edge.target)?.label} <span>— {edge.explanation ?? edge.label}</span></li>)}</ul></div>}
          </div>
        })}
      </section>)}</div>
      <div className="cluster"><button className="btn" disabled={step === 0} onClick={() => setStep(step - 1)}><ArrowLeft size={17}/> Назад</button><button className="btn primary" disabled={step === stages.length - 1} onClick={() => setStep(step + 1)}>Следующий этап <ArrowRight size={17}/></button><button className="btn" onClick={() => setStep(0)}><RotateCcw size={16}/> Сначала</button><button className="btn" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'Скрыть схему' : 'Раскрыть всю схему'}</button></div>
    </div>
    {expanded && <Suspense fallback={pending}><Graph data={data} graph={graph} question={question} activeIds={active} hideWalkLink/></Suspense>}
  </>
}

export default function Maps({ data, mode }: { data: StudyModule; mode: 'maps' | 'mechanisms' }) {
  const [params, setParams] = useSearchParams()
  const graphTopics = data.topics.filter(topic => data.topic_maps.some(map => map.topic_id === topic.id || map.id === 'MAP-' + topic.id))
  const [method, setMethod] = useState<'topic' | 'question'>(params.has('q') || !graphTopics.length ? 'question' : 'topic')
  const topics = mode === 'maps' && method === 'topic' ? graphTopics : data.topics.filter(topic => data.questions.some(q => q.topic_id === topic.id && q.graph))
  const requestedQuestion = data.questionById.get(params.get('q') ?? '')
  const topic = topics.find(item => item.id === (params.get('topic') ?? requestedQuestion?.topic_id)) ?? topics[0]
  const questions = data.questions.filter(question => question.graph && question.topic_id === topic?.id)
  const question = questions.find(question => question.id === requestedQuestion?.id) ?? questions[0]
  const map = data.topic_maps.find(map => map.topic_id === topic?.id || map.id === 'MAP-' + topic?.id)
  const isMap = mode === 'maps' && method === 'topic'
  const expanded = params.get('detail') === 'expanded' && question?.expanded_graph
  const graph = expanded || question?.graph
  return <>
    <PageTitle title={mode === 'maps' ? 'Майндкарты' : 'Пошаговый патогенез'} description={mode === 'maps' ? 'Связи между кафедральными вопросами и схемы отдельных механизмов' : 'Разбирайте событие, его причины и последствия в своём темпе'}/>
    {mode === 'maps' && <div className="tabs"><button className={isMap ? 'active' : ''} aria-pressed={isMap} disabled={!graphTopics.length} onClick={() => { setMethod('topic'); setParams({}) }}>Карта темы</button><button className={!isMap ? 'active' : ''} aria-pressed={!isMap} onClick={() => setMethod('question')}>Схема механизма</button></div>}
    <div className="panel toolbar map-toolbar"><label className="field"><span>Тема</span><select value={topic?.id ?? ''} onChange={event => setParams({ topic: event.target.value })}>{topics.map(topic => <option value={topic.id} key={topic.id}>{topicInfo(data, topic).title}</option>)}</select></label>
      {!isMap && <label className="field stretch"><span>Механизм</span><select value={question?.id ?? ''} onChange={event => setParams({ topic: topic.id, q: event.target.value })}>{questions.map(item => <option key={item.id} value={item.id}>№{item.number}. {item.title}</option>)}</select></label>}
      {mode === 'maps' && question && !isMap && <Link className="btn" to={modulePath(data.meta.id, `mechanisms?q=${question.id}${expanded ? '&detail=expanded' : ''}`)}><GitBranch size={17}/> По шагам</Link>}
    </div>
    {!isMap && question?.expanded_graph && <div className="tabs" aria-label="Вариант схемы"><button aria-pressed={!expanded} className={!expanded ? 'active' : ''} onClick={() => setParams({ q: question.id })}>Учебная цепочка</button><button aria-pressed={Boolean(expanded)} className={expanded ? 'active' : ''} onClick={() => setParams({ q: question.id, detail: 'expanded' })}>Порочные круги</button></div>}
    {mode === 'mechanisms' && question && graph ? <Walk key={question.id + Boolean(expanded)} data={data} question={question} graph={graph}/>
      : isMap && map ? <Suspense fallback={pending}><Graph key={map.id} data={data} graph={map}/></Suspense>
      : !isMap && question && graph ? <Suspense fallback={pending}><Graph key={question.id + Boolean(expanded)} data={data} graph={graph} question={question}/></Suspense>
      : <Empty>Для выбранной темы пока нет схем.</Empty>}
  </>
}
