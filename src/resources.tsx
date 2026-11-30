import { useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowDownToLine, ArrowRight, ArrowUpFromLine, BookA, Check, Clock3, Eye, GraduationCap, Monitor, Moon, Search, Sun, Target, Trash2 } from 'lucide-react'
import { itemKey, modulePath, questionPath, topicInfo, type StudyModule } from './data'
import { decodeProgress, getProgress, importProgress, resetProgress, reviewPriority, setTheme, summarize, useProgress, weakScores, type Activity } from './progress'
import { Empty, Highlight, matches, normalize, PageTitle, parentGlossaryTerm, percent, ProgressBar, QuestionLink, TableView, termText, TopicSelect, TopicTag } from './ui'

const sessionLabels: Record<Activity['kind'], string> = { quiz: 'Тестирование', ordering: 'Собери патогенез', oral: 'Устный зачёт', card: 'Карточки', case: 'Клиническая задача', recall: 'Самопроверка' }
const date = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })

function Weak({ data }: { data: StudyModule }) {
  const progress = useProgress()
  const [topic, setTopic] = useState('')
  const [preparation, setPreparation] = useState(false)
  const rows = reviewPriority(data, progress).filter(row => (!topic || topic === row.question.topic_id) && (preparation || row.weakness > 0))
  const moduleId = data.meta.id
  return <>
    <PageTitle title="Слабые вопросы" description="Темы для повторения на основе ошибок, самооценок и сроков карточек"/>
    <div className="panel list-panel">
      <div className="toolbar"><TopicSelect data={data} value={topic} onChange={setTopic}/>
        <label className="check-label"><input type="checkbox" checked={preparation} onChange={event => setPreparation(event.target.checked)}/> Подготовка перед зачётом</label></div>
      {rows.length ? <div className="weak-list">{rows.map(row => {
        const q = row.question
        const card = data.flashcards.some(card => card.question_id === q.id)
        const order = data.orderings.find(exercise => exercise.question_id === q.id)
        const quiz = data.quizzes.some(exercise => exercise.question_id === q.id)
        return <div key={q.id}><QuestionLink data={data} question={q}/>
          <div className="cluster weak-actions">
            <span className="status" data-status={row.weakness > 0 ? 'review' : 'unseen'}>{row.weakness > 0 ? 'На повторение' : progress.questions[itemKey(moduleId, q.id)]?.viewedAt ? 'Повторить просмотренное' : 'Открыть впервые'}</span>
            {card && <Link className="chip" to={modulePath(moduleId, `cards?question=${q.id}`)}>Карточки</Link>}
            {order && <Link className="chip" to={modulePath(moduleId, `ordering?exercise=${order.id}`)}>Последовательность</Link>}
            {quiz && <Link className="chip" to={modulePath(moduleId, `quiz?question=${q.id}`)}>Тест</Link>}
            <Link className="chip" to={questionPath(data, q.id)}>Теория</Link>
          </div>
        </div>
      })}</div> : <Empty><Target/><h2>Пока нет вопросов на повторение</h2><p>После ответов и самооценок здесь появятся вопросы с ошибками и просроченными карточками.</p><Link className="btn primary" to={modulePath(moduleId, 'quiz')}>К тестированию <ArrowRight size={17}/></Link></Empty>}
    </div>
  </>
}

function Tables({ data }: { data: StudyModule }) {
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState('')
  const active = params.get('table')
  const items = data.tables.filter(table => (!topic || table.question_ids.some(id => data.questionById.get(id)?.topic_id === topic)) && (!query || matches([table.title, ...table.columns, ...table.rows.flat()].join(' '), query)))
  return <>
    <PageTitle title="Сравнительные таблицы" description="Классификации и различия, собранные в учебной базе"/>
    <div className="panel toolbar"><label className="field stretch"><span>Поиск по таблицам</span><span className="input-icon"><Search size={17}/><input type="search" placeholder="Например, некроз и апоптоз" value={query} onChange={event => setQuery(event.target.value)}/></span></label><TopicSelect data={data} value={topic} onChange={setTopic}/></div>
    {!items.length && <Empty>Таблиц по выбранным условиям нет.</Empty>}
    {items.map(table => <details className="panel resource-details" key={table.id} open={active === table.id || undefined} onToggle={event => {
      if (!event.currentTarget.open && active === table.id) setParams({}, { replace: true })
    }}><summary><span><Highlight text={table.title} term={query}/></span><small>{table.rows.length} строк</small></summary><TableView data={data} table={table}/></details>)}
  </>
}

function Glossary({ data }: { data: StudyModule }) {
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState(params.get('term') ?? '')
  const [letter, setLetter] = useState('')
  const [topic, setTopic] = useState('')
  const index = useMemo(() => data.glossary.map(entry => {
    const related = entry.question_ids
      ? entry.question_ids.flatMap(id => data.questionById.get(id) ?? [])
      : data.questions.filter(q => [entry.term, ...(entry.aliases ?? [])].some(term => {
        const needle = normalize(term)
        const text = normalize([q.title, q.definition_and_context, ...q.answer_sections.map(section => section.text)].join(' '))
        const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'u').test(text)
      }))
    return { entry, related }
  }).sort((a, b) => a.entry.term.localeCompare(b.entry.term, 'ru')), [data])
  const letters = [...new Set(index.map(({ entry }) => entry.term[0].toLocaleUpperCase('ru')))]
  const entries = index.filter(({ entry, related }) => (!letter || entry.term[0].toLocaleUpperCase('ru') === letter)
    && (!query || matches(`${termText(entry)} ${entry.definition}`, query) || entry.term === parentGlossaryTerm(query))
    && (!topic || entry.topic_ids?.includes(topic) || related.some(q => q.topic_id === topic)))
  return <>
    <PageTitle title="Словарь" description="Термины и сокращения с переходом к вопросам"/>
    <div className="panel list-panel"><div className="toolbar"><label className="field stretch"><span>Поиск терминов</span><span className="input-icon"><Search size={17}/><input type="search" value={query} placeholder="Например, АТФ или ATP" onChange={event => { setQuery(event.target.value); if (params.has('term')) setParams({}, { replace: true }) }}/></span></label><TopicSelect data={data} value={topic} onChange={setTopic}/></div>
      <div className="alphabet" aria-label="Алфавитный указатель"><button aria-pressed={!letter} onClick={() => setLetter('')}>Все</button>{letters.map(value => <button key={value} aria-pressed={letter === value} onClick={() => setLetter(value)}>{value}</button>)}</div>
      <div className="list-count" aria-live="polite">Терминов: {entries.length}</div>
      {entries.length ? <dl className="glossary-list">{entries.map(({ entry, related }) => <div key={entry.term}>
        <dt><Highlight text={entry.term} term={query}/></dt><dd><Highlight text={entry.definition} term={query}/>
          {entry.aliases?.length ? <p className="muted">{entry.aliases.join(' · ')}</p> : null}
          {related.length > 0 && <details className="glossary-links"><summary>Вопросы по термину ({related.length})</summary><div className="cluster">{related.map(q => <Link className="chip" key={q.id} title={q.title} to={questionPath(data, q.id)}>№{q.number}</Link>)}</div></details>}
        </dd>
      </div>)}</dl> : <Empty><BookA/>Терминов по выбранным условиям нет.</Empty>}
    </div>
  </>
}

function Stats({ data }: { data: StudyModule }) {
  const progress = useProgress()
  const moduleId = data.meta.id
  const overall = summarize(data, progress)
  const weak = weakScores(data, progress)
  const history = progress.history[moduleId] ?? []
  const due = data.flashcards.filter(card => {
    const item = progress.cards[itemKey(moduleId, card.id)]
    return item?.repetitions && item.dueAt <= Date.now()
  }).length
  const success = new Set(history.filter(session => ['quiz', 'ordering', 'case', 'recall'].includes(session.kind)).flatMap(session => session.results.filter(result => result.score === 1).map(result => result.itemId ?? result.questionId))).size
  const recent = history.filter(session => session.kind === 'quiz').slice(0, 5)
  const [expanded, setExpanded] = useState(false)
  const rows = data.topics.map(topic => {
    const summary = summarize(data, progress, topic.question_ids)
    return { topic, summary, review: topic.question_ids.filter(id => (weak.get(id) ?? 0) > 0).length }
  })
  const weakest = [...rows].filter(row => row.review > 0).sort((a, b) => b.review / b.summary.total - a.review / a.summary.total)
  return <>
    <PageTitle title="Статистика" description="Прогресс и учебные сессии текущего модуля" actions={<Link className="btn" to={modulePath(moduleId, 'settings')}><ArrowDownToLine size={17}/> Сохранение прогресса</Link>}/>
    <div className="panel stats-overview"><div className="section-title"><h2>Прогресс модуля</h2><strong>{percent(overall.learned, overall.total)}%</strong></div><ProgressBar label="Прогресс освоения модуля" value={percent(overall.learned, overall.total)}/>
      <div className="detail-metrics">{[
        { icon: Eye, value: overall.viewed, text: 'Просмотрено' }, { icon: Check, value: overall.learned, text: 'Изучено по самооценке' },
        { icon: Target, value: success, text: 'Успешные задания' }, { icon: Clock3, value: weak.size, text: 'Вопросы на повторение' },
        { icon: GraduationCap, value: overall.ready, text: 'Готовы к устному ответу' }, { icon: Clock3, value: due, text: 'Карточки к повторению' },
      ].map(({ icon: Icon, value, text }) => <div key={text}><Icon size={17}/><strong>{value}</strong><span>{text}</span></div>)}</div></div>
    <div className="stats-grid">
      <section className="panel stats-topics"><h2>По темам</h2>{rows.map(({ topic, summary, review }) => {
        const info = topicInfo(data, topic)
        return <div className="theme-row" data-accent={info.accent} key={topic.id}><div><TopicTag data={data} topic={topic}/><strong>{summary.learned} / {summary.total}</strong></div><ProgressBar label={info.title} value={percent(summary.learned, summary.total)}/><small>{summary.viewed} просмотрено · {summary.ready} готово устно · {review} на повторение</small></div>
      })}</section>
      <section className="panel stats-topics"><h2>Темы на повторение</h2>{weakest.length ? weakest.map(({ topic, summary, review }) => <div className="theme-row" data-accent={topicInfo(data, topic).accent} key={topic.id}><div><TopicTag data={data} topic={topic}/><strong>{review}</strong></div><ProgressBar label="Доля вопросов на повторение" value={percent(review, summary.total)}/></div>) : <p className="muted">Оценки и ошибки по темам появятся после первых занятий.</p>}
        <Link to={modulePath(moduleId, 'weak')} className="text-link">Слабые вопросы <ArrowRight size={16}/></Link></section>
    </div>
    <div className="stats-grid">
      <section className="panel stats-topics"><h2>Последние тесты</h2>{recent.length ? recent.map(session => {
        const correct = session.results.filter(result => result.score === 1).length
        return <div className="theme-row" key={session.id}><div><span>{date.format(session.at)}</span><strong>{correct} / {session.results.length}</strong></div><ProgressBar label="Правильные ответы" value={percent(correct, session.results.length)}/></div>
      }) : <p className="muted">Здесь будут результаты завершённых тестов.</p>}</section>
      <section className="panel stats-topics"><h2>История сессий</h2>{history.length ? <ul className="history-list">{history.slice(0, expanded ? history.length : 10).map(session => <li key={session.id}><strong>{sessionLabels[session.kind]}</strong><span>{date.format(session.at)}</span></li>)}</ul> : <p className="muted">Завершённые задания и оценки карточек появятся здесь.</p>}
        {history.length > 10 && <button className="btn" onClick={() => setExpanded(!expanded)}>{expanded ? 'Показать последние десять' : 'Показать всю историю'}</button>}</section>
    </div>
  </>
}

function SettingsPage() {
  const { theme } = useProgress()
  const [feedback, setFeedback] = useState('')
  const [pending, setPending] = useState<{ type: 'reset' } | { type: 'import'; raw: string }>()
  const file = useRef<HTMLInputElement>(null)
  const confirm = useRef<HTMLDialogElement>(null)
  const themes = [{ id: 'system', label: 'Системная', icon: Monitor }, { id: 'light', label: 'Светлая', icon: Sun }, { id: 'dark', label: 'Тёмная', icon: Moon }] as const
  function exportFile() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(getProgress(), null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `pathophysiology-progress-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setFeedback('Резервная копия подготовлена.')
  }
  async function load(selected?: File) {
    if (!selected) return
    try {
      if (selected.size > 10_000_000) throw Error()
      const raw = await selected.text()
      decodeProgress(raw)
      setPending({ type: 'import', raw })
      confirm.current?.showModal()
    } catch { setFeedback('Импорт не выполнен. Выберите корректную резервную копию JSON текущего формата.') }
    if (file.current) file.current.value = ''
  }
  function apply() {
    if (pending?.type === 'import') { importProgress(pending.raw); setFeedback('Прогресс восстановлен из файла.') }
    if (pending?.type === 'reset') { resetProgress(); setFeedback('Прогресс и история сброшены.') }
    dismiss()
  }
  function dismiss() { setPending(undefined); confirm.current?.close() }
  return <>
    <PageTitle title="Настройки"/>
    <section className="panel settings-panel"><h2>Оформление</h2><p>Выбранная тема сохраняется в этом браузере.</p><div className="theme-options" role="group" aria-label="Цветовая тема">{themes.map(({ id, label, icon: Icon }) => <button className="btn" key={id} aria-pressed={theme === id} onClick={() => setTheme(id)}><Icon size={19}/>{label}{theme === id && <Check size={17}/>}</button>)}</div></section>
    <section className="panel settings-panel"><h2>Локальный прогресс</h2><p>Прогресс хранится на этом устройстве. Для переноса на другое устройство скачайте резервную копию и импортируйте её там.</p>
      <div className="cluster"><button className="btn primary" onClick={exportFile}><ArrowDownToLine size={17}/> Экспорт в JSON</button><button className="btn" onClick={() => file.current?.click()}><ArrowUpFromLine size={17}/> Импорт из JSON</button><input ref={file} type="file" accept=".json,application/json" hidden aria-label="Файл прогресса" onChange={event => void load(event.target.files?.[0])}/></div>
      <button className="btn danger" onClick={() => { setPending({ type: 'reset' }); confirm.current?.showModal() }}><Trash2 size={17}/> Сбросить весь прогресс</button>
      {feedback && <p className="feedback neutral" role="status">{feedback}</p>}
    </section>
    <dialog className="confirm-dialog" ref={confirm} aria-labelledby="confirm-title" onCancel={event => { event.preventDefault(); dismiss() }}>
      <h2 id="confirm-title">{pending?.type === 'reset' ? 'Сбросить весь прогресс?' : 'Заменить текущий прогресс?'}</h2><p>{pending?.type === 'reset' ? 'Статусы, карточки и история всех модулей будут удалены из этого браузера.' : 'Состояние всех модулей будет заменено данными из резервной копии.'}</p>
      <div className="cluster"><button className="btn" onClick={dismiss} autoFocus>Отмена</button><button className={`btn ${pending?.type === 'reset' ? 'danger' : 'primary'}`} onClick={apply}>{pending?.type === 'reset' ? 'Сбросить' : 'Восстановить'}</button></div>
    </dialog>
  </>
}

export default function Resources({ data, mode }: { data: StudyModule; mode: 'weak' | 'tables' | 'glossary' | 'stats' | 'settings' }) {
  switch (mode) {
    case 'weak': return <Weak data={data}/>
    case 'tables': return <Tables data={data}/>
    case 'glossary': return <Glossary data={data}/>
    case 'stats': return <Stats data={data}/>
    case 'settings': return <SettingsPage/>
  }
}
