import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Clock3, GraduationCap, Mic, RotateCcw, Square } from 'lucide-react'
import { makeTicket, modulePath, questionPath, topicInfo, type StudyModule } from './data'
import { logActivity, reviewPriority, setModule, setQuestion, useProgress, type Grade } from './progress'
import type { Question } from './schema'
import { Glossed, PageTitle, percent, ProgressBar, QuestionLink, TopicTag } from './ui'

const grades = ['Не смог ответить', 'Знаю определение, есть пробел в механизме', 'Могу объяснить, есть пробелы', 'Отвечаю полно и последовательно']

function AudioMemo() {
  const recorder = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const mounted = useRef(true)
  const [recording, setRecording] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      stream.current?.getTracks().forEach(track => track.stop())
    }
  }, [])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder !== 'function') return null
  async function begin() {
    setError(''); setWaiting(true)
    let active: MediaStream | undefined
    try {
      active = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!mounted.current) { active.getTracks().forEach(track => track.stop()); return }
      const current = new MediaRecorder(active)
      const parts: Blob[] = []
      current.ondataavailable = event => { if (event.data.size) parts.push(event.data) }
      current.onstop = () => {
        active?.getTracks().forEach(track => track.stop())
        if (mounted.current) {
          if (parts.length) setUrl(URL.createObjectURL(new Blob(parts, { type: current.mimeType })))
          setRecording(false)
        }
      }
      stream.current = active
      recorder.current = current
      current.start()
      setUrl(''); setRecording(true)
    } catch {
      active?.getTracks().forEach(track => track.stop())
      if (mounted.current) setError('Микрофон недоступен. Проверьте разрешение в браузере.')
    } finally {
      if (mounted.current) setWaiting(false)
    }
  }
  return <div className="oral-audio">
    {recording ? <button className="btn" onClick={() => { if (recorder.current?.state === 'recording') recorder.current.stop() }}><Square size={16}/> Остановить запись</button> : <button className="btn" disabled={waiting} onClick={() => void begin()}><Mic size={17}/> {waiting ? 'Ожидание микрофона…' : 'Записать устный ответ'}</button>}
    {url && <audio controls src={url} aria-label="Запись устного ответа"/>}
    <small>Запись доступна только в текущем билете и хранится в памяти браузера.</small>
    {error && <p role="status">{error}</p>}
  </div>
}

export default function Oral({ data }: { data: StudyModule }) {
  const moduleId = data.meta.id
  const progress = useProgress()
  const [minutes, setMinutes] = useState(data.meta.exam.minutes)
  const [ticket, setTicket] = useState<Question[]>([])
  const [deadline, setDeadline] = useState<number>()
  const [now, setNow] = useState(Date.now)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [ratings, setRatings] = useState<Record<string, Grade>>({})
  const [finished, setFinished] = useState(false)
  const [session, setSession] = useState('')
  const [error, setError] = useState('')
  const [priority, setPriority] = useState(false)
  const previous = progress.modules[moduleId]?.lastOral?.flatMap(id => data.questionById.get(id) ?? []) ?? []
  const remaining = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0
  const timer = `${Math.floor(remaining / 60).toString().padStart(2, '0')}:${(remaining % 60).toString().padStart(2, '0')}`
  useEffect(() => {
    if (!deadline || deadline <= Date.now() || finished) return
    const interval = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= deadline) window.clearInterval(interval)
    }, 250)
    return () => window.clearInterval(interval)
  }, [deadline, finished])
  function start(reuse = false) {
    try {
      const scores = new Map(reviewPriority(data, progress).map(item => [item.question.id, item.weakness + item.delay]))
      const questions = reuse && previous.length === data.meta.exam.pools.reduce((n, pool) => n + pool.count, 0)
        ? previous : makeTicket(data, Math.random, priority ? q => scores.get(q.id) ?? 0 : undefined)
      const timestamp = Date.now()
      setError(''); setFinished(false); setRatings({}); setAnswers({}); setSession(crypto.randomUUID()); setNow(timestamp)
      setTicket(questions); setDeadline(timestamp + minutes * 60_000)
      setModule(moduleId, { lastOral: questions.map(q => q.id) })
    } catch {
      setError('Не удалось сформировать билет. Проверьте настройки тем модуля.')
    }
  }
  function finish() {
    logActivity(moduleId, 'oral', ticket.map(q => ({ questionId: q.id, score: ratings[q.id] / 3 })), session)
    for (const q of ticket) setQuestion(moduleId, q.id, { status: ratings[q.id] < 2 ? 'review' : ratings[q.id] === 2 ? 'understand' : 'ready', assessedAt: Date.now() })
    setFinished(true)
    setDeadline(undefined)
  }
  return <>
    <PageTitle title="Устный зачёт" description="Подготовьте ответы по памяти и сравните их с материалами модуля"/>
    {error && <p role="alert" className="feedback neutral">{error}</p>}
    {!ticket.length || finished ? <>
      {finished && <div className="panel oral-result"><div className="session-head"><span className="metric-icon success"><Check size={23}/></span><span className="chip">Самооценка</span></div>
        <h2>Билет завершён</h2><p>Результаты по темам и вопросы для повторения.</p>
        {data.topics.map(topic => {
          const questions = ticket.filter(q => q.topic_id === topic.id)
          if (!questions.length) return null
          const points = questions.reduce((n, q) => n + ratings[q.id], 0)
          return <div className="oral-topic" key={topic.id}><TopicTag data={data} topic={topic}/><strong>{points} / {questions.length * 3}</strong><ProgressBar label={topicInfo(data, topic).title} value={percent(points, questions.length * 3)}/>
            {questions.filter(q => ratings[q.id] < 3).map(q => <QuestionLink key={q.id} data={data} question={q}/>)}
          </div>
        })}
        <p>{ticket.some(q => ratings[q.id] < 2) ? 'Начните повторение с вопросов, которым поставили 0 или 1. Затем сверьте план и попробуйте ответить снова.' : ticket.some(q => ratings[q.id] === 2) ? 'В вопросах с оценкой 2 восстановите пропущенные звенья и повторите устный ответ.' : 'Во всех темах вы оценили свой ответ на 3. Для следующей тренировки сформируйте новый билет.'}</p>
        <Link className="text-link" to={modulePath(moduleId, 'weak')}>Перейти к повторению <ArrowRight size={17}/></Link>
      </div>}
      <div className="panel practice-config oral-config">
        <span className="metric-icon"><GraduationCap size={24}/></span><h2>{finished ? 'Следующая попытка' : 'Настройка билета'}</h2>
        <ul className="ticket-pools">{data.meta.exam.pools.map(pool => {
          const topic = data.topicById.get(pool.topic)
          return <li key={pool.topic}><TopicTag data={data} topic={topic}/><span>{pool.count} {pool.count === 1 ? 'вопрос' : 'вопроса'}{pool.range ? ` · № ${pool.range[0]}–${pool.range[1]}` : ''}</span></li>
        })}</ul>
        <label className="field"><span>Время подготовки, мин</span><input type="number" min={1} max={120} value={minutes} onChange={event => setMinutes(Math.min(120, Math.max(1, Number(event.target.value) || 1)))}/></label>
        <label className="check-label"><input type="checkbox" checked={priority} onChange={event => setPriority(event.target.checked)}/> Приоритет слабых и давно открытых вопросов</label>
        <div className="cluster"><button className="btn primary" onClick={() => start()}>Сформировать билет <ArrowRight size={17}/></button>{previous.length > 0 && <button className="btn" onClick={() => start(true)}><RotateCcw size={17}/> Повторить предыдущий билет</button>}</div>
      </div>
    </> : <>
      <div className="ticket-header panel"><div><h2>Ваш билет</h2><p>{ticket.length} вопроса · {Object.keys(ratings).length} оценено</p></div><div className="ticket-timer"><Clock3 size={21}/><span role="timer" aria-label="Время подготовки">{timer}</span><small role="status">{remaining === 0 ? 'Время подготовки истекло' : 'На подготовку'}</small></div></div>
      <AudioMemo key={session}/>
      {ticket.map(q => <section className="panel ticket-question" key={q.id}>
        <div className="reader-meta"><span className="question-number">№{q.number}</span><TopicTag data={data} topic={data.topicById.get(q.topic_id)}/></div>
        <h2>{q.title}</h2>
        <label className="field"><span>Набросок ответа</span><textarea rows={3} value={answers[q.id] ?? ''} onChange={event => setAnswers({ ...answers, [q.id]: event.target.value })} placeholder="Ключевые тезисы и связи"/></label>
        {q.oral_outline?.length ? <details className="reading-item"><summary>План и контрольные пункты</summary><ol className="outline">{q.oral_outline.map((text, index) => <li key={index}><Glossed text={text} glossary={data.glossary}/></li>)}</ol></details> : null}
        <details className="reading-item"><summary>Полный эталонный ответ</summary>
          {q.answer_sections.map((section, index) => <div key={index}><h3>{section.heading}</h3><p className="preserve-lines"><Glossed text={section.text} glossary={data.glossary}/></p></div>)}
          {q.key_recall && <p><strong>Контрольный вопрос.</strong> {q.key_recall.prompt}</p>}
          {q.follow_up_questions?.length ? <ul>{q.follow_up_questions.map((text, index) => <li key={index}>{text}</li>)}</ul> : null}
          <Link className="text-link" to={questionPath(data, q.id)}>Источники и схема вопроса <ArrowRight size={16}/></Link>
        </details>
        <fieldset className="mode-options oral-grades"><legend>Самооценка ответа</legend>{([0, 1, 2, 3] as const).map(value =>
          <label key={value}><input type="radio" name={`grade-${q.id}`} checked={ratings[q.id] === value} onChange={() => setRatings({ ...ratings, [q.id]: value })}/><span><strong>{value} · {grades[value]}</strong></span></label>)}</fieldset>
      </section>)}
      <button className="btn primary" disabled={Object.keys(ratings).length !== ticket.length} onClick={finish}>Завершить зачёт <Check size={17}/></button>
    </>}
  </>
}
