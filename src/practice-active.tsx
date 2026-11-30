import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, GripVertical, Layers, Lightbulb, RotateCcw, Shuffle, X } from 'lucide-react'
import { itemKey, modulePath, questionPath, shuffled, topicInfo, type StudyModule } from './data'
import { favoriteCard, finishExercise, rateCard, setModule, useProgress, type Grade } from './progress'
import type { Ordering } from './schema'
import { Empty, Favorite, Glossed, PageTitle, percent, ProgressBar, TopicSelect, TopicTag } from './ui'

const cardGrades = ['Не знаю', 'Сложно', 'Знаю', 'Легко']
const cardFilters = { all: 'Все карточки', new: 'Только новые', hard: 'Сложные', due: 'К повторению', favorite: 'Избранное' } as const
type CardFilter = keyof typeof cardFilters
const formatDate = (time: number) => new Date(time).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })

export function Cards({ data }: { data: StudyModule }) {
  const [params, setParams] = useSearchParams()
  const moduleId = data.meta.id
  const progress = useProgress()
  const [topic, setTopic] = useState('')
  const [filter, setFilter] = useState<CardFilter>('all')
  const [flip, setFlip] = useState(false)
  const [finished, setFinished] = useState(false)
  const [completionCount, setCompletionCount] = useState(0)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const focused = data.flashcards.find(card => card.id === params.get('card'))
  const questionId = params.get('question') ?? focused?.question_id
  const activeTopic = topic || data.questionById.get(questionId ?? '')?.topic_id || ''
  const pool = data.flashcards.filter(card => {
    if (questionId && card.question_id !== questionId) return false
    if (activeTopic && data.questionById.get(card.question_id)?.topic_id !== activeTopic) return false
    const state = progress.cards[itemKey(moduleId, card.id)]
    if (filter === 'new') return !state?.repetitions
    if (filter === 'hard') return Boolean(state?.repetitions && state.lastGrade < 2)
    if (filter === 'due') return Boolean(state?.repetitions && state.dueAt <= Date.now())
    if (filter === 'favorite') return Boolean(state?.favorite)
    return true
  })
  const draft = progress.modules[moduleId]?.cards
  const validDraft = draft && draft.index < draft.ids.length && draft.ids.every(id => data.flashcards.some(card => card.id === id)) ? draft : undefined
  const session = focused && !finished ? { ids: [focused.id], index: 0 } : validDraft
  const card = session && data.flashcards.find(card => card.id === session.ids[session.index])
  const question = card && data.questionById.get(card.question_id)
  const saved = card && progress.cards[itemKey(moduleId, card.id)]
  function start(random: boolean) {
    const ids = (random ? shuffled(pool) : pool).map(card => card.id)
    if (!ids.length) return
    setParams(questionId ? { question: questionId } : {})
    setFlip(false)
    setFinished(false)
    setModule(moduleId, { cards: { ids, index: 0 } })
  }
  function move(delta: number) {
    if (!session || focused) return
    const index = session.index + delta
    if (index < 0 || index >= session.ids.length) return
    setFlip(false)
    setModule(moduleId, { cards: { ...session, index } })
  }
  function assess(grade: Grade) {
    if (!session || !card || !flip) return
    const next = session.index + 1
    const complete = next === session.ids.length
    rateCard(moduleId, card.id, card.question_id, grade, focused ? validDraft : complete ? undefined : { ...session, index: next })
    setFlip(false)
    if (complete) { setFinished(true); setCompletionCount(session.ids.length) }
  }
  const filterPanel = <div className="panel practice-config">
    <h2>Подборка карточек</h2>
    <div className="toolbar">
      <TopicSelect data={data} value={activeTopic} onChange={value => { setParams({}); setTopic(value) }}/>
      <label className="field"><span>В подборке</span><select value={filter} onChange={event => setFilter(event.target.value as CardFilter)}>{Object.entries(cardFilters).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label className="field stretch"><span>Вопрос</span><select value={questionId ?? ''} onChange={event => setParams(event.target.value ? { question: event.target.value } : {})}><option value="">Все вопросы</option>{data.questions.filter(q => !activeTopic || q.topic_id === activeTopic).map(q => <option key={q.id} value={q.id}>№{q.number}. {q.title}</option>)}</select></label>
    </div>
    <p className="muted" aria-live="polite">Карточек в подборке: {pool.length}</p>
    <div className="cluster"><button className="btn primary" disabled={!pool.length} onClick={() => start(false)}>Начать повторение <ArrowRight size={17}/></button><button className="btn" disabled={!pool.length} onClick={() => start(true)}><Shuffle size={17}/> Перемешать</button></div>
    {!pool.length && <p className="muted">Выберите другие фильтры. Сложные и просроченные карточки появятся после первых оценок.</p>}
  </div>
  return <>
    <PageTitle title="Карточки" description="Вспомните ответ и оцените, насколько уверенно вы его воспроизводите"/>
    {finished && <div className="panel session-complete" role="status"><span className="metric-icon success"><Check size={23}/></span><h2>Серия завершена</h2><p>Карточек в серии: {completionCount}. Оценки сохранены в локальном прогрессе.</p></div>}
    {card && session && !finished ? <>
      <div className="card-session">
        <div className="session-head"><span className="count-label"><Layers size={17}/> Карточка {session.index + 1} из {session.ids.length}</span><Favorite value={Boolean(saved?.favorite)} toggle={() => favoriteCard(moduleId, card.id)}/></div>
        <ProgressBar value={percent(session.index + 1, session.ids.length)} label="Прогресс серии карточек"/>
        {question && <TopicTag data={data} topic={data.topicById.get(question.topic_id)}/>}
        <div className="flip-area" key={card.id} onPointerDown={event => { if (event.pointerType === 'touch') swipe.current = { x: event.clientX, y: event.clientY } }}
          onPointerCancel={() => { swipe.current = null }} onPointerUp={event => {
            const start = swipe.current
            swipe.current = null
            if (!start || Math.abs(event.clientX - start.x) < 70 || Math.abs(event.clientY - start.y) > 40 || flip) return
            move(event.clientX > start.x ? -1 : 1)
          }}>
          <div className={`flip-card ${flip ? 'flipped' : ''}`}>
            <div className="flip-face flip-front" aria-hidden={flip}><span>Вопрос</span><strong>{card.front}</strong></div>
            <div className="flip-face flip-back" aria-hidden={!flip}><span>Ответ</span><strong>{card.back}</strong>{card.explanation && <p>{card.explanation}</p>}</div>
          </div>
        </div>
        <div className="card-controls">
          <button className="icon-btn bordered" aria-label="Предыдущая карточка" disabled={session.index === 0 || Boolean(focused) || flip} onClick={() => move(-1)}><ArrowLeft size={19}/></button>
          <button className={`btn ${!flip ? 'primary' : ''}`} aria-expanded={flip} onClick={() => setFlip(!flip)}><RotateCcw size={17}/>{flip ? 'Вернуться к вопросу' : 'Перевернуть карточку'}</button>
          <button className="icon-btn bordered" aria-label="Следующая карточка" disabled={session.index === session.ids.length - 1 || Boolean(focused) || flip} onClick={() => move(1)}><ArrowRight size={19}/></button>
        </div>
        {flip && <div className="card-ratings" role="group" aria-label="Оценка знания">{([0, 1, 2, 3] as const).map(grade => <button key={grade} className="btn" data-grade={grade} onClick={() => assess(grade)}>{cardGrades[grade]}</button>)}</div>}
        <div className="session-foot">{question && <Link className="text-link" to={questionPath(data, question.id)}>К вопросу №{question.number} <ArrowRight size={15}/></Link>}
          {saved && saved.repetitions > 0 && <span className="muted">Следующий повтор {formatDate(saved.dueAt)}</span>}</div>
      </div>
      <details className="practice-more"><summary>Изменить подборку</summary>{filterPanel}</details>
    </> : filterPanel}
  </>
}

function scrambled(exercise: Ordering) {
  const ids = shuffled(exercise.correct_order)
  if (ids.every((id, i) => id === exercise.correct_order[i])) ids.push(ids.shift()!)
  return ids
}

function OrderGame({ data, exercise }: { data: StudyModule; exercise: Ordering }) {
  const moduleId = data.meta.id
  const saved = useProgress().modules[moduleId]?.ordering
  const [initial] = useState(() => scrambled(exercise))
  const [result, setResult] = useState<string[]>()
  const [hint, setHint] = useState(false)
  const [grab, setGrab] = useState<string>()
  const [target, setTarget] = useState<string>()
  const pointer = useRef<{ id: string; pointer: number } | null>(null)
  const valid = saved?.id === exercise.id && saved.order.length === exercise.steps.length && new Set(saved.order).size === exercise.steps.length
    && saved.order.every(id => exercise.steps.some(step => step.id === id))
  const order = result ?? (valid ? saved.order : initial)
  const labels = new Map(exercise.steps.map(step => [step.id, step.label]))
  const question = data.questionById.get(exercise.question_id)
  const count = order.filter((id, index) => id === exercise.correct_order[index]).length
  useEffect(() => {
    if (!valid && !result) setModule(moduleId, { ordering: { id: exercise.id, order: initial } })
  }, [valid, result, moduleId, exercise.id, initial])
  function update(ids: string[]) { setModule(moduleId, { ordering: { id: exercise.id, order: ids } }) }
  function move(id: string, index: number) {
    if (result || index < 0 || index >= order.length) return
    const next = order.filter(item => item !== id)
    next.splice(index, 0, id)
    update(next)
  }
  function finish() {
    setResult(order)
    finishExercise(moduleId, 'ordering', [{ questionId: exercise.question_id, itemId: exercise.id, score: count / order.length }])
  }
  function reset() { setResult(undefined); setHint(false); update(scrambled(exercise)) }
  return <section className="panel order-game">
    <div className="section-title"><h2>{question?.title ?? 'Последовательность'}</h2>{question && <Link className="text-link" to={questionPath(data, question.id)}>Вопрос №{question.number} <ArrowRight size={16}/></Link>}</div>
    <p>{exercise.prompt}</p>
    <p className="muted">Перетащите этап за ручку или используйте стрелки рядом с ним.</p>
    <ol className="order-list">{order.map((id, index) => {
      const correct = id === exercise.correct_order[index]
      return <li key={id} data-order-step={id} className={`${target === id && target !== grab ? 'drag-target' : ''} ${result ? correct ? 'is-correct' : 'is-wrong' : ''}`}
        onDragOver={event => { if (grab && !result) { event.preventDefault(); setTarget(id) } }}
        onDrop={event => { event.preventDefault(); if (grab) move(grab, index); setGrab(undefined); setTarget(undefined) }}>
        <button type="button" className="icon-btn drag-handle" aria-label={`Переместить этап ${index + 1}`} disabled={Boolean(result)} draggable={!result}
          onDragStart={event => { event.dataTransfer.setData('text/plain', id); event.dataTransfer.effectAllowed = 'move'; setGrab(id) }}
          onDragEnd={() => { setGrab(undefined); setTarget(undefined) }}
          onKeyDown={event => { if (event.key === 'ArrowUp' || event.key === 'ArrowDown') { event.preventDefault(); move(id, index + (event.key === 'ArrowUp' ? -1 : 1)) } }}
          onPointerDown={event => {
            if (event.pointerType === 'mouse') return
            event.currentTarget.setPointerCapture(event.pointerId)
            pointer.current = { id, pointer: event.pointerId }
            setGrab(id)
          }}
          onPointerMove={event => {
            if (pointer.current?.pointer !== event.pointerId) return
            setTarget(document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-order-step]')?.dataset.orderStep)
          }}
          onPointerUp={event => {
            if (pointer.current?.pointer !== event.pointerId) return
            const step = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-order-step]')?.dataset.orderStep
            if (step) move(id, order.indexOf(step))
            pointer.current = null
            setGrab(undefined); setTarget(undefined)
          }}
          onPointerCancel={() => { pointer.current = null; setGrab(undefined); setTarget(undefined) }}><GripVertical size={18}/></button>
        <span className="question-number">{index + 1}</span><span>{labels.get(id)}</span>
        {result ? <span className="order-result">{correct ? <Check size={17}/> : <X size={17}/>}<span>{correct ? 'Верно' : 'Неверно'}</span></span> : <div className="order-arrows"><button className="icon-btn" disabled={index === 0} onClick={() => move(id, index - 1)} aria-label={`Выше, этап ${index + 1}`}><ArrowUp size={17}/></button><button className="icon-btn" disabled={index === order.length - 1} onClick={() => move(id, index + 1)} aria-label={`Ниже, этап ${index + 1}`}><ArrowDown size={17}/></button></div>}
      </li>
    })}</ol>
    {hint && !result && <p className="feedback neutral">Первый этап — <strong>{labels.get(exercise.correct_order[0])}</strong>.</p>}
    {result && <div className={`feedback ${count === order.length ? 'good' : 'neutral'}`} role="status"><h3>На своём месте: {count} из {order.length}</h3><h4>Эталонная последовательность</h4>
      <ol className="outline">{exercise.correct_order.map((id, i) => <li key={id}>{labels.get(id)}{exercise.transition_explanations?.[i - 1] && <small className="step-explanation">{exercise.transition_explanations[i - 1]}</small>}</li>)}</ol>
      <p><Glossed text={exercise.explanation} glossary={data.glossary}/></p>
    </div>}
    <div className="cluster">{!result && <><button className="btn primary" onClick={finish}>Проверить порядок <Check size={17}/></button><button className="btn" onClick={() => setHint(!hint)} aria-expanded={hint}><Lightbulb size={17}/> Подсказка</button></>}<button className="btn" onClick={reset}><RotateCcw size={17}/> {result ? 'Повторить задание' : 'Перемешать заново'}</button></div>
  </section>
}

export function OrderingMode({ data }: { data: StudyModule }) {
  const [params, setParams] = useSearchParams()
  const progress = useProgress()
  const moduleId = data.meta.id
  const draft = progress.modules[moduleId]?.ordering
  const selected = data.orderings.find(exercise => exercise.id === params.get('exercise')) ?? data.orderings.find(exercise => exercise.id === draft?.id)
  const [topic, setTopic] = useState('')
  return <>
    <PageTitle title="Собери патогенез" description="Восстановите порядок звеньев в заданной причинно-следственной цепи"/>
    {selected ? <><div className="mode-toolbar"><button className="btn" onClick={() => { setModule(moduleId, { ordering: undefined }); setParams({}) }}><ArrowLeft size={16}/> К заданиям</button>
      <label className="field stretch"><span>Задание</span><select value={selected.id} onChange={event => setParams({ exercise: event.target.value })}>{data.orderings.map(exercise => {
        const q = data.questionById.get(exercise.question_id)
        return <option key={exercise.id} value={exercise.id}>№{q?.number}. {q?.title}</option>
      })}</select></label></div><OrderGame key={selected.id} data={data} exercise={selected}/></> :
      <div className="panel list-panel"><div className="toolbar"><TopicSelect data={data} value={topic} onChange={setTopic}/></div><div className="resource-list">{data.orderings.filter(exercise => !topic || data.questionById.get(exercise.question_id)?.topic_id === topic).map(exercise => {
        const q = data.questionById.get(exercise.question_id)
        return <Link key={exercise.id} className="resource-link" to={modulePath(moduleId, `ordering?exercise=${exercise.id}`)}><span className="question-number">{q?.number}</span><span>{q?.title ?? exercise.prompt}<small>{q && data.topicById.has(q.topic_id) ? topicInfo(data, data.topicById.get(q.topic_id)!).title : ''} · {exercise.steps.length} этапов</small></span><ArrowRight size={17}/></Link>
      })}</div>{!data.orderings.some(exercise => !topic || data.questionById.get(exercise.question_id)?.topic_id === topic) && <Empty>В этой теме нет заданий на последовательность.</Empty>}</div>}
  </>
}
