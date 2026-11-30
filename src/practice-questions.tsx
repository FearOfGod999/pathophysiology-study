import { lazy, Suspense, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, ClipboardCheck, RotateCcw, X } from 'lucide-react'
import { modulePath, questionPath, shuffled, topicInfo, type StudyModule } from './data'
import { finishExercise, logActivity, setModule, useProgress, type Grade, type QuizDraft } from './progress'
import type { ClinicalCase, Quiz } from './schema'
import { Empty, Glossed, PageTitle, percent, ProgressBar, QuestionLink, TopicSelect, TopicTag } from './ui'

const Graph = lazy(() => import('./graph'))

export function QuizMode({ data }: { data: StudyModule }) {
  const moduleId = data.meta.id
  const persisted = useProgress().modules[moduleId]?.quiz
  const [params] = useSearchParams()
  const questionId = params.get('question')
  const defaultTopic = data.questionById.get(questionId ?? '')?.topic_id ?? ''
  const [topic, setTopic] = useState(defaultTopic)
  const [limit, setLimit] = useState(10)
  const [mode, setMode] = useState<QuizDraft['mode']>('learn')
  const [completed, setCompleted] = useState<QuizDraft>()
  const quizById = new Map(data.quizzes.map(quiz => [quiz.id, quiz]))
  const valid = persisted && persisted.index < persisted.ids.length && new Set(persisted.ids).size === persisted.ids.length && persisted.ids.every(id => {
    const quiz = quizById.get(id)
    const ids = persisted.choices[id]
    return quiz && ids?.length === quiz.choices.length && new Set(ids).size === ids.length && ids.every(id => quiz.choices.some(choice => choice.id === id))
  }) ? persisted : undefined
  const scoped = data.quizzes.filter(quiz => !topic || data.questionById.get(quiz.question_id)?.topic_id === topic)
  const pool = questionId && topic === defaultTopic ? scoped.filter(quiz => quiz.question_id === questionId) : scoped

  function start(items: Quiz[], selectedMode = mode, size = limit) {
    if (!items.length) return
    const chosen = shuffled(items).slice(0, size)
    const choices = Object.fromEntries(chosen.map(quiz => [quiz.id, shuffled(quiz.choices).map(choice => choice.id)]))
    setCompleted(undefined)
    setModule(moduleId, { quiz: { ids: chosen.map(quiz => quiz.id), choices, answers: {}, index: 0, mode: selectedMode, started: crypto.randomUUID() } })
  }
  function finish(draft: QuizDraft) {
    const results = draft.ids.flatMap(id => {
      const quiz = quizById.get(id)
      return quiz ? [{ questionId: quiz.question_id, itemId: id, score: Number(draft.answers[id] === quiz.correct_choice_id) }] : []
    })
    if (results.length) finishExercise(moduleId, 'quiz', results, draft.started)
    setCompleted(draft)
  }
  const item = valid && quizById.get(valid.ids[valid.index])
  const selected = item && valid?.answers[item.id]
  const showAnswer = valid?.mode === 'learn' && Boolean(selected)
  const done = valid ? valid.ids.filter(id => Boolean(valid.answers[id])).length : 0
  const resultItems = completed?.ids.flatMap(id => quizById.get(id) ?? []) ?? []
  const wrong = resultItems.filter(item => completed?.answers[item.id] !== item.correct_choice_id)
  const previousWrong = useProgress().history[moduleId]?.find(item => item.kind === 'quiz')?.results.flatMap(result =>
    result.score < 1 && result.itemId && quizById.has(result.itemId) ? [quizById.get(result.itemId)!] : []) ?? []
  return <>
    <PageTitle title="Тестирование" description="Проверяйте знания по теме или всему модулю"/>
    {completed ? <>
      <div className="panel quiz-summary">
        <div className="session-head"><span className="metric-icon success"><ClipboardCheck size={23}/></span><strong>{percent(resultItems.length - wrong.length, resultItems.length)}%</strong></div>
        <h2>Тест завершён</h2><p>Правильных ответов: {resultItems.length - wrong.length} из {resultItems.length}</p>
        <div className="quiz-topics">{data.topics.map(topic => {
          const items = resultItems.filter(quiz => data.questionById.get(quiz.question_id)?.topic_id === topic.id)
          if (!items.length) return null
          const correct = items.filter(quiz => completed.answers[quiz.id] === quiz.correct_choice_id).length
          return <div key={topic.id}><TopicTag data={data} topic={topic}/><strong>{correct} / {items.length}</strong><ProgressBar label={topicInfo(data, topic).title} value={percent(correct, items.length)}/></div>
        })}</div>
        <div className="cluster"><button className="btn primary" disabled={!wrong.length} onClick={() => start(wrong, 'learn', wrong.length)}><RotateCcw size={17}/> Повторить ошибки</button><button className="btn" onClick={() => setCompleted(undefined)}>Настроить новый тест</button></div>
      </div>
      <section className="panel quiz-review"><h2>Разбор ответов</h2>{[...wrong, ...resultItems.filter(item => !wrong.includes(item))].map(quiz => {
        const given = quiz.choices.find(choice => choice.id === completed.answers[quiz.id])
        const correct = quiz.choices.find(choice => choice.id === quiz.correct_choice_id)
        const q = data.questionById.get(quiz.question_id)
        const ok = given?.id === correct?.id
        return <details key={quiz.id} className="reading-item"><summary><span className={ok ? 'result-good' : 'result-wrong'}>{ok ? <Check size={18}/> : <X size={18}/>} {ok ? 'Верно' : 'Ошибка'}</span> {quiz.prompt}</summary><div>
          <p>Ваш ответ: {given?.text ?? 'Вопрос пропущен'}</p><p><strong>Правильный ответ:</strong> {correct?.text}</p><p><Glossed text={quiz.explanation} glossary={data.glossary}/></p>
          {q && <QuestionLink data={data} question={q}/>}
        </div></details>
      })}</section>
    </> : valid && item ? <section className="panel quiz-game">
      <div className="session-head"><span className="count-label"><ClipboardCheck size={17}/> Вопрос {valid.index + 1} из {valid.ids.length}</span><span className="chip">{valid.mode === 'learn' ? 'Обучение' : 'Проверка знаний'}</span></div>
      <ProgressBar value={percent(done, valid.ids.length)} label="Доля отвеченных вопросов"/>
      <div key={item.id} className="quiz-content"><h2>{item.prompt}</h2><div className="quiz-options" role="group" aria-label="Варианты ответа">
        {valid.choices[item.id].flatMap((id, i) => {
          const choice = item.choices.find(choice => choice.id === id)
          if (!choice) return []
          const correct = id === item.correct_choice_id
          const state = showAnswer && correct ? 'correct' : showAnswer && selected === id ? 'wrong' : selected === id ? 'selected' : ''
          return [<button className="quiz-choice" data-state={state} key={id} disabled={showAnswer} aria-pressed={selected === id} onClick={() => setModule(moduleId, { quiz: { ...valid, answers: { ...valid.answers, [item.id]: id } } })}><span className="choice-letter">{String.fromCharCode(65 + i)}</span><span>{choice.text}</span>{state === 'correct' && <span className="choice-indicator"><Check size={18}/> Верно</span>}{state === 'wrong' && <span className="choice-indicator"><X size={18}/> Ошибка</span>}</button>]
        })}
      </div>
      {showAnswer && <div className={`feedback ${selected === item.correct_choice_id ? 'good' : 'neutral'}`} role="status"><h3>{selected === item.correct_choice_id ? 'Правильный ответ' : 'Разбор ошибки'}</h3><p><Glossed text={item.explanation} glossary={data.glossary}/></p></div>}
      </div>
      <div className="cluster quiz-controls">
        <button className="btn" disabled={valid.index === 0} onClick={() => setModule(moduleId, { quiz: { ...valid, index: valid.index - 1 } })}><ArrowLeft size={17}/> Назад</button>
        {valid.index < valid.ids.length - 1 && <button className="btn primary" disabled={valid.mode === 'learn' && !selected} onClick={() => setModule(moduleId, { quiz: { ...valid, index: valid.index + 1 } })}>Следующий вопрос <ArrowRight size={17}/></button>}
        {(valid.mode === 'exam' || valid.index === valid.ids.length - 1) && <button className={`btn ${valid.index === valid.ids.length - 1 ? 'primary' : ''}`} disabled={valid.mode === 'learn' && !selected} onClick={() => finish(valid)}>Завершить и показать результат <Check size={17}/></button>}
      </div>
      <div className="list-count">Отвечено: {done} из {valid.ids.length}</div>
    </section> : <div className="panel practice-config">
      <h2>Настройка теста</h2>
      <div className="toolbar"><TopicSelect data={data} value={topic} onChange={setTopic}/>
        <label className="field"><span>Вопросов в тесте</span><input type="number" min={1} max={Math.max(pool.length, 1)} value={Math.min(limit, Math.max(pool.length, 1))} onChange={event => setLimit(Math.max(1, Number(event.target.value) || 1))}/></label>
      </div>
      <fieldset className="mode-options"><legend>Режим</legend>
        <label><input type="radio" name="quiz-mode" checked={mode === 'learn'} onChange={() => setMode('learn')}/><span><strong>Обучение</strong><small>Пояснение сразу после ответа</small></span></label>
        <label><input type="radio" name="quiz-mode" checked={mode === 'exam'} onChange={() => setMode('exam')}/><span><strong>Проверка знаний</strong><small>Ответы доступны после завершения</small></span></label>
      </fieldset>
      <div className="cluster"><button className="btn primary" disabled={!pool.length} onClick={() => start(pool)}>Начать тест <ArrowRight size={17}/></button>{previousWrong.length > 0 && <button className="btn" onClick={() => start(previousWrong, 'learn', previousWrong.length)}><RotateCcw size={17}/> Повторить ошибки последнего теста</button>}</div>
      {!pool.length && <p className="muted">В выбранной подборке нет тестовых заданий.</p>}
    </div>}
  </>
}

function CaseReader({ data, exercise }: { data: StudyModule; exercise: ClinicalCase }) {
  const [revealed, setRevealed] = useState(false)
  const [grade, setGrade] = useState<Grade>()
  const [showGraph, setShowGraph] = useState(false)
  const question = data.questionById.get(exercise.question_id)
  const related = [exercise.question_id, ...(exercise.related_question_ids ?? [])].flatMap(id => data.questionById.get(id) ?? [])
  return <section className="panel clinical">
    {exercise.scenario && <><h2>Ситуация</h2><p><Glossed text={exercise.scenario} glossary={data.glossary}/></p></>}
    <h2>{exercise.scenario ? 'Вопрос' : 'Клиническая ситуация и вопрос'}</h2><p><Glossed text={exercise.prompt} glossary={data.glossary}/></p>
    <label className="field"><span>Ваше объяснение</span><textarea rows={5} placeholder="Опишите, какие механизмы объясняют наблюдение"/></label>
    {!revealed ? <button className="btn primary" onClick={() => setRevealed(true)}>Раскрыть решение <ArrowRight size={17}/></button> : <>
      <div className="feedback neutral"><h3>Эталон и патофизиологическое объяснение</h3><p className="preserve-lines"><Glossed text={exercise.model_answer} glossary={data.glossary}/></p>{exercise.explanation && <p><Glossed text={exercise.explanation} glossary={data.glossary}/></p>}</div>
      {question?.graph && <><button className="btn" aria-expanded={showGraph} onClick={() => setShowGraph(!showGraph)}>{showGraph ? 'Скрыть схему' : 'Показать схему кафедрального вопроса'}</button>{showGraph && <Suspense fallback={<p role="status">Загрузка схемы…</p>}><Graph data={data} graph={question.graph} question={question}/></Suspense>}</>}
      {related.length > 0 && <div className="resource-list">{related.map(item => <QuestionLink key={item.id} data={data} question={item}/>)}</div>}
      <h3>Самооценка</h3><div className="cluster">{([0, 1, 2, 3] as const).map(value => <button key={value} className={`btn ${grade === value ? 'primary' : ''}`} aria-pressed={grade === value} disabled={grade !== undefined} onClick={() => {
        logActivity(data.meta.id, 'case', [{ questionId: exercise.question_id, itemId: exercise.id, score: value / 3 }])
        setGrade(value)
      }}>{['Не ответил', 'Частично', 'Почти полностью', 'Полностью'][value]}</button>)}</div>
      {grade !== undefined && <p className="muted" role="status">Самооценка сохранена.</p>}
    </>}
  </section>
}

export function Cases({ data }: { data: StudyModule }) {
  const [params, setParams] = useSearchParams()
  const [topic, setTopic] = useState('')
  const selected = data.cases.find(item => item.id === params.get('case'))
  const items = data.cases.filter(item => !topic || data.questionById.get(item.question_id)?.topic_id === topic)
  return <>
    <PageTitle title={selected ? `Клиническая задача №${data.cases.indexOf(selected) + 1}` : 'Клинические задачи'} description="Свяжите наблюдаемые проявления с механизмами патогенеза"/>
    {selected ? <><button className="back-link" onClick={() => setParams({})}><ArrowLeft size={17}/> К задачам</button><CaseReader key={selected.id} data={data} exercise={selected}/></> :
      <div className="panel list-panel"><div className="toolbar"><TopicSelect data={data} value={topic} onChange={setTopic}/></div>
        {items.length ? <div className="resource-list">{items.map(item => {
          const question = data.questionById.get(item.question_id)
          return <Link key={item.id} className="resource-link" to={modulePath(data.meta.id, `cases?case=${item.id}`)}><span className="question-number">{data.cases.indexOf(item) + 1}</span><span>{item.scenario ?? item.prompt}{question && <small>{data.topicById.get(question.topic_id)?.title}</small>}</span><ArrowRight size={17}/></Link>
        })}</div> : <Empty>Для этой темы нет клинических задач.</Empty>}
      </div>}
  </>
}
