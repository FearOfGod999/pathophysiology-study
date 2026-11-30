import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, ChevronRight, ExternalLink, ListTree, Search } from 'lucide-react'
import { itemKey, modulePath, questionPath, topicInfo, type StudyModule } from './data'
import { logActivity, setQuestion, statusLabel, statuses, useProgress, type Grade, type Status } from './progress'
import type { Question } from './schema'
import { Empty, Favorite, Glossed, matches, PageTitle, QuestionLink, TableView, TopicTag } from './ui'

const Graph = lazy(() => import('./graph'))
const labels = { full: 'Полный ответ', outline: 'Краткий план', oral: 'Устный ответ', graph: 'Схема' }
type View = keyof typeof labels

function TheoryList({ data }: { data: StudyModule }) {
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState('number')
  const progress = useProgress()
  const topic = data.topicById.get(params.get('topic') ?? '')
  const moduleId = data.meta.id
  const questions = data.questions.filter(q => {
    const entry = progress.questions[itemKey(moduleId, q.id)]
    return (!topic || topic.id === q.topic_id)
      && (!query || matches(`${q.number} ${q.id} ${q.title}`, query))
      && (!filter || (filter === 'favorite' ? entry?.favorite : (entry?.status ?? 'unseen') === filter))
  })
  if (sort === 'title') questions.sort((a, b) => a.title.localeCompare(b.title, 'ru'))
  if (sort === 'recent') questions.sort((a, b) => (progress.questions[itemKey(moduleId, b.id)]?.viewedAt ?? 0) - (progress.questions[itemKey(moduleId, a.id)]?.viewedAt ?? 0))
  return <>
    <PageTitle title={topic ? topicInfo(data, topic).title : 'Теория'} description="Кафедральные вопросы, подробные ответы и схемы патогенеза"/>
    <div className="tabs topic-tabs" aria-label="Темы теории">
      <button className={!topic ? 'active' : ''} aria-pressed={!topic} onClick={() => setParams({})}>Все темы</button>
      {data.topics.map(item => <button key={item.id} className={topic?.id === item.id ? 'active' : ''} aria-pressed={topic?.id === item.id} onClick={() => setParams({ topic: item.id })}>{topicInfo(data, item).title}</button>)}
    </div>
    <div className="panel list-panel">
      <div className="toolbar">
        <label className="field stretch"><span>Поиск вопросов</span><span className="input-icon"><Search size={17}/><input type="search" value={query} placeholder="Номер или название" onChange={event => setQuery(event.target.value)}/></span></label>
        <label className="field"><span>Статус</span><select value={filter} onChange={event => setFilter(event.target.value)}><option value="">Все статусы</option><option value="favorite">Избранное</option>{statuses.map(status => <option key={status} value={status}>{statusLabel[status]}</option>)}</select></label>
        <label className="field"><span>Сортировка</span><select value={sort} onChange={event => setSort(event.target.value)}><option value="number">По номеру</option><option value="title">По названию</option><option value="recent">Недавно открытые</option></select></label>
      </div>
      <div className="list-count" aria-live="polite">Вопросов: {questions.length}</div>
      {questions.length ? <ul className="question-list">{questions.map(question => {
        const entry = progress.questions[itemKey(moduleId, question.id)]
        return <li key={question.id}>
          <Link to={questionPath(data, question.id)}><span className="question-number">{question.number}</span><span className="row-title"><strong>{question.title}</strong>{!topic && <small>{data.topicById.get(question.topic_id)?.title}</small>}</span><span className="status" data-status={entry?.status ?? 'unseen'}>{statusLabel[entry?.status ?? 'unseen']}</span><ChevronRight size={17} className="row-arrow"/></Link>
          <Favorite value={Boolean(entry?.favorite)} toggle={() => setQuestion(moduleId, question.id, { favorite: !entry?.favorite })}/>
        </li>
      })}</ul> : <Empty><BookOpen/><p>По выбранным условиям вопросов нет.</p><button className="btn" onClick={() => { setQuery(''); setFilter('') }}>Сбросить фильтры</button></Empty>}
    </div>
    {topic && <References data={data} topicId={topic.id}/>}
  </>
}

function References({ data, topicId }: { data: StudyModule; topicId: string }) {
  const references = data.reference_sections.filter(entry => entry.topic_id === topicId)
  if (!references.length) return null
  return <details className="panel extra-reading"><summary>Дополнительные конспекты <span>{references.length} стр.</span></summary>
    <div><p className="muted">Материалы для дополнительного чтения. При расхождениях сверяйтесь с основным ответом и его источниками.</p>
      {references.map(entry => <details className="reading-item" key={entry.id}><summary>{entry.source_file} · стр. {entry.page}</summary><p className="muted">{entry.status}</p><div className="preserve-lines">{entry.text}</div></details>)}</div>
  </details>
}

function Recall({ data, question }: { data: StudyModule; question: Question }) {
  const exercise = data.exercises.find(item => item.kind === 'short_answer' && item.question_id === question.id)
  const source = question.key_recall ?? (exercise?.kind === 'short_answer' ? { prompt: exercise.prompt, answer: exercise.model_answer } : undefined)
  const [revealed, reveal] = useState(false)
  const [grade, setGrade] = useState<Grade>()
  if (!source) return null
  return <section id="answer-recall" className="answer-section feedback neutral">
    <h2>Самопроверка</h2><p>{source.prompt}</p>
    <label className="field"><span>Ваш ответ</span><textarea rows={3} placeholder="Сформулируйте ответ по памяти"/></label>
    {revealed ? <><p className="preserve-lines">{source.answer}</p><div className="cluster">
      {([0, 1, 2, 3] as const).map(value => <button key={value} className={`btn ${grade === value ? 'primary' : ''}`} aria-pressed={grade === value} disabled={grade !== undefined} onClick={() => { setGrade(value); logActivity(data.meta.id, 'recall', [{ questionId: question.id, itemId: exercise?.id, score: value / 3 }]) }}>{['Не ответил', 'Частично', 'Почти полностью', 'Полностью'][value]}</button>)}
    </div>{grade !== undefined && <p className="muted" role="status">Самооценка сохранена.</p>}</> : <button className="btn" onClick={() => reveal(true)}>Показать эталон</button>}
  </section>
}

function Reader({ data, question }: { data: StudyModule; question: Question }) {
  const [params, setParams] = useSearchParams()
  const moduleId = data.meta.id
  const progress = useProgress()
  const state = progress.questions[itemKey(moduleId, question.id)]
  const topic = data.topicById.get(question.topic_id)
  const requested = params.get('view') as View | null
  const views: View[] = ['full', ...(question.oral_outline?.length ? ['outline' as const] : []), ...(question.oral_answer ? ['oral' as const] : []), ...(question.graph ? ['graph' as const] : [])]
  const view = requested && views.includes(requested) ? requested : 'full'
  const expanded = params.get('detail') === 'expanded' && question.expanded_graph
  const graph = expanded || question.graph
  const index = data.questions.findIndex(q => q.id === question.id)
  const previous = data.questions[index - 1]
  const next = data.questions[index + 1]
  const tables = question.table_ids.flatMap(id => data.tableById.get(id) ?? [])
  const related = question.related_question_ids.flatMap(id => data.questionById.get(id) ?? [])
  const sources = question.source_ids.flatMap(id => data.sourceById.get(id) ?? [])
  const numberOfSection = params.get('section')
  const toc = useMemo(() => [
    ...question.answer_sections.map((section, i) => ({ title: section.heading, id: `answer-${i}` })),
    ...(question.scientific_notes?.length ? [{ title: 'Научные уточнения', id: 'answer-science' }] : []),
    ...(tables.length ? [{ title: 'Сравнительные таблицы', id: 'answer-tables' }] : []),
    ...(question.key_recall || data.exercises.some(item => item.kind === 'short_answer' && item.question_id === question.id) ? [{ title: 'Самопроверка', id: 'answer-recall' }] : []),
    ...(question.source_note || sources.length ? [{ title: 'Источники', id: 'answer-sources' }] : []),
  ], [data, question, tables.length, sources.length])
  useEffect(() => { setQuestion(moduleId, question.id, { viewedAt: Date.now() }) }, [moduleId, question.id])
  useEffect(() => {
    if (view === 'full' && numberOfSection !== null) {
      const frame = requestAnimationFrame(() => document.getElementById(`answer-${numberOfSection}`)?.scrollIntoView({ block: 'start' }))
      return () => cancelAnimationFrame(frame)
    }
  }, [view, numberOfSection])
  return <>
    <Link className="back-link" to={modulePath(moduleId, `theory?topic=${question.topic_id}`)}><ArrowLeft size={17}/> Все вопросы темы</Link>
    <div className="reader-meta"><span className="question-number">№{question.number}</span><TopicTag data={data} topic={topic}/></div>
    <div className="reader-heading"><PageTitle title={question.title} actions={<Favorite value={Boolean(state?.favorite)} toggle={() => setQuestion(moduleId, question.id, { favorite: !state?.favorite })}/>}/></div>
    <div className="reader-controls">
      <div className="tabs" aria-label="Представление ответа">{views.map(item => <button key={item} aria-pressed={view === item} className={view === item ? 'active' : ''} onClick={() => setParams(item === 'full' ? {} : { view: item })}>{labels[item]}</button>)}</div>
      <label className="field status-field"><span>Статус изучения</span><select value={state?.status ?? 'unseen'} onChange={event => setQuestion(moduleId, question.id, { status: event.target.value as Status, assessedAt: Date.now() })}>{statuses.map(status => <option key={status} value={status}>{statusLabel[status]}</option>)}</select></label>
    </div>
    {view === 'graph' && graph ? <>
      {question.expanded_graph && <div className="tabs" aria-label="Вариант схемы"><button aria-pressed={!expanded} className={!expanded ? 'active' : ''} onClick={() => setParams({ view: 'graph' })}>Учебная цепочка</button><button aria-pressed={Boolean(expanded)} className={expanded ? 'active' : ''} onClick={() => setParams({ view: 'graph', detail: 'expanded' })}>Порочные круги</button></div>}
      <Suspense fallback={<div className="panel" role="status">Загрузка схемы…</div>}><Graph key={expanded ? 'expanded' : 'primary'} data={data} graph={graph} question={question}/></Suspense>
    </>
      : <div className={`reader-layout ${view !== 'full' ? 'reader-single' : ''}`}>
        <article className="panel reader">
          {view === 'outline' && <><h2>План устного ответа</h2><ol className="outline">{question.oral_outline?.map((text, i) => <li key={i}><Glossed text={text} glossary={data.glossary}/></li>)}</ol></>}
          {view === 'oral' && <><h2>Устный ответ</h2><p className="preserve-lines"><Glossed text={question.oral_answer ?? ''} glossary={data.glossary}/></p></>}
          {view === 'full' && <>
            <details className="reader-toc mobile-toc"><summary><ListTree size={17}/> Содержание ответа</summary>{toc.map(item => <button key={item.id} onClick={() => document.getElementById(item.id)?.scrollIntoView({ block: 'start' })}>{item.title}</button>)}</details>
            {question.definition_and_context && !question.answer_sections.some(section => section.text === question.definition_and_context) && <div className="definition"><BookOpen size={19}/><p><Glossed text={question.definition_and_context} glossary={data.glossary}/></p></div>}
            {question.answer_sections.map((section, i) => <section key={i} className="answer-section" id={`answer-${i}`}><h2>{section.heading}</h2><p className="preserve-lines"><Glossed text={section.text} glossary={data.glossary}/></p></section>)}
            {question.scientific_notes?.length ? <section id="answer-science" className="answer-section definition"><div><h2>Научные уточнения</h2>{question.scientific_notes.map(note => <div key={note.heading}><h3>{note.heading}</h3><p><Glossed text={note.text} glossary={data.glossary}/></p></div>)}</div></section> : null}
            {question.pathogenesis_summary && <section className="answer-section pathogenesis"><div><h2>Патогенез</h2><p><Glossed text={question.pathogenesis_summary} glossary={data.glossary}/></p></div>{question.graph && <button className="btn" onClick={() => setParams({ view: 'graph' })}>Открыть схему <ArrowRight size={16}/></button>}</section>}
            {tables.length > 0 && <section id="answer-tables" className="answer-section"><h2>Сравнительные таблицы</h2>{tables.map(table => <details className="reading-item" key={table.id}><summary>{table.title}</summary><TableView data={data} table={table} links={false}/></details>)}</section>}
            <Recall key={question.id} data={data} question={question}/>
            {(question.source_note || sources.length > 0) && <section className="answer-section" id="answer-sources"><h2>Источники</h2>{question.source_note && <p>{question.source_note}</p>}<ul className="sources">{sources.map(source => {
              const accessible = source.alternate_url ?? source.url
              return <li key={source.id}>{accessible ? <a href={accessible} target="_blank" rel="noreferrer">{source.name}<ExternalLink size={14}/></a> : <strong>{source.name}</strong>}
                <span>{source.kind}{source.sections ? ` · ${source.sections}` : ''}{source.alternate_url && source.url && <> · <a href={source.url} target="_blank" rel="noreferrer">Сайт журнала</a></>}</span>
              </li>
            })}</ul><p className="muted">{data.source_policy}</p></section>}
          </>}
        </article>
        {view === 'full' && <aside className="reader-side"><div className="panel reader-toc desktop-toc"><strong>Содержание ответа</strong>{toc.map(item => <button key={item.id} onClick={() => document.getElementById(item.id)?.scrollIntoView({ block: 'start' })}>{item.title}</button>)}</div>
          <Link className="btn" to={modulePath(moduleId, `cards?question=${question.id}`)} hidden={!data.flashcards.some(card => card.question_id === question.id)}>Карточки вопроса <ArrowRight size={16}/></Link>
          {state?.status === 'ready' && <span className="status" data-status="ready"><CheckCircle2 size={15}/> Готов к ответу</span>}
        </aside>}
      </div>}
    {related.length > 0 && <section className="dashboard-section"><div className="section-title"><h2>Связанные вопросы</h2></div><div className="panel resource-list">{related.map(item => <QuestionLink key={item.id} data={data} question={item}/>)}</div></section>}
    <div className="reader-pagination">{previous && <Link className="btn" to={questionPath(data, previous.id)}><ArrowLeft size={16}/> Вопрос №{previous.number}</Link>}{next && <Link className="btn" to={questionPath(data, next.id)}>Вопрос №{next.number}<ArrowRight size={16}/></Link>}</div>
  </>
}

export default function Theory({ data }: { data: StudyModule }) {
  const { questionId } = useParams()
  if (!questionId) return <TheoryList data={data}/>
  const question = data.questionById.get(questionId)
  return question ? <Reader key={question.id} data={data} question={question}/> : <Empty><p>Этот вопрос отсутствует в базе модуля.</p><Link className="btn" to={modulePath(data.meta.id, 'theory')}>К списку вопросов</Link></Empty>
}
