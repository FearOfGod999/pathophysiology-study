import { useId, useMemo, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ArrowLeftRight, BookOpen, ChartNoAxesCombined, CircleHelp, ClipboardCheck, FlaskConical, GitFork, GraduationCap, House, Layers, ListOrdered, Table2, BookA, Timer, Star, ChevronRight } from 'lucide-react'
import { modulePath, questionPath, topicInfo, type StudyModule } from './data'
import type { GlossaryEntry, Question, StudyTable, Topic } from './schema'

export const navigation = [
  { route: '', label: 'Обзор', icon: House, group: 'study' },
  { route: 'theory', label: 'Теория', icon: BookOpen, group: 'study' },
  { route: 'maps', label: 'Майндкарты', icon: GitFork, group: 'study' },
  { route: 'mechanisms', label: 'Пошаговый патогенез', icon: Activity, group: 'study' },
  { route: 'cards', label: 'Карточки', icon: Layers, group: 'practice' },
  { route: 'ordering', label: 'Собери патогенез', icon: ListOrdered, group: 'practice' },
  { route: 'quiz', label: 'Тестирование', icon: ClipboardCheck, group: 'practice' },
  { route: 'cases', label: 'Клинические задачи', icon: FlaskConical, group: 'practice' },
  { route: 'oral', label: 'Устный зачёт', icon: GraduationCap, group: 'practice' },
  { route: 'weak', label: 'Слабые вопросы', icon: CircleHelp, group: 'resources' },
  { route: 'tables', label: 'Таблицы', icon: Table2, group: 'resources' },
  { route: 'glossary', label: 'Словарь', icon: BookA, group: 'resources' },
  { route: 'stats', label: 'Статистика', icon: ChartNoAxesCombined, group: 'resources' },
] as const

export function Logo() {
  return <svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true">
    <rect width="36" height="36" rx="10" fill="#5345df"/>
    <path d="M7.5 18h5l3-6.5 4.1 12 3.2-5.5h5.7M25.5 10.1a10 10 0 1 1-15 0" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="18" cy="8" r="1.3" fill="#c6bcff"/>
  </svg>
}

export function TopicArt({ art }: { art?: string }) {
  return <svg viewBox="0 0 92 70" fill="none" aria-hidden="true" className="topic-art">
    <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      {art === 'inflammation' ? <>
        <path d="M47 13c4 11-2 15 1 21 5-1 7-5 8-9 10 9 14 17 10 25-6 13-27 14-35 3-7-11-3-19 3-27 1 7 3 8 6 9 3-5-1-12 7-22Z"/>
        <path d="M47 42c-3 5-7 6-5 11 2 4 9 4 11 0 2-4-1-7-6-11ZM26 18l-3-4m43 2 3-4M22 37h-5m57-2 5-2"/><circle cx="71" cy="56" r="2"/><circle cx="19" cy="51" r="2"/>
      </> : art === 'fever' ? <>
        <path d="M38 43V17a8 8 0 0 1 16 0v26a12 12 0 1 1-16 0Z"/><path d="M46 22v26m-3 3a3 3 0 1 0 6 0 3 3 0 0 0-6 0Zm17-32h8m-8 8h5m-5 8h8M23 23h7m-10 9h12m-7 9h5"/>
        <path d="M72 45c6 4 6 12 0 16M19 48c-4 3-4 7 0 10" opacity=".6"/>
      </> : art === 'allergy' ? <>
        <path d="M47 58V38L28 19l5-5 17 17 16-17 5 5-17 19v20Zm-7-21L20 17l-5 5 14 14m30 3 20-20 5 5-12 12"/>
        <path d="M28 52l5-6m33 6-5-6M48 13v6"/><circle cx="22" cy="48" r="2.8"/><circle cx="73" cy="46" r="2.8"/><circle cx="49" cy="7" r="2"/>
      </> : <>
        <path d="M30 22c8-12 31-12 42 1 11 13-2 30-18 33-14 3-33-4-35-16-2-8 6-10 11-18Z"/><path d="M34 28c6-11 24-11 33 0 7 9-4 21-14 22-13 2-26-4-27-11-1-4 4-6 8-11Z"/><path d="M46 30c6-3 13 1 13 6 0 6-9 8-14 5-5-2-4-8 1-11Z"/>
        <circle cx="35" cy="38" r="2"/><circle cx="65" cy="36" r="1.5"/><path d="M28 51l-7 7m53-35 8-6M47 15V7"/>
      </>}
    </g>
  </svg>
}

export function HeroArt() {
  const id = useId()
  return <svg className="hero-art" viewBox="0 0 600 305" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id={id + 'fade'} cx=".56" cy=".49" r=".58"><stop stopColor="#7464ff" stopOpacity=".24"/><stop offset="1" stopColor="#7464ff" stopOpacity="0"/></radialGradient>
      <pattern id={id + 'dots'} width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#a59aff" opacity=".23"/></pattern>
      <linearGradient id={id + 'line'} x1="148" x2="555" y1="0" y2="267" gradientUnits="userSpaceOnUse"><stop stopColor="#9480ff"/><stop offset="1" stopColor="#8176ff" stopOpacity=".37"/></linearGradient>
    </defs>
    <path fill={`url(#${id}fade)`} d="M0 0h600v305H0z"/>
    <path fill={`url(#${id}dots)`} d="M190 0h410v305H190z" opacity=".66"/>
    <g stroke={`url(#${id}line)`}>
      <ellipse cx="357" cy="152" rx="133" ry="134" opacity=".34" strokeDasharray="3 7"/>
      <ellipse cx="357" cy="152" rx="185" ry="96" transform="rotate(-24 357 152)" opacity=".37"/>
      <ellipse cx="357" cy="152" rx="185" ry="96" transform="rotate(26 357 152)" opacity=".23"/>
      <path d="M286 78c45-25 94-27 130 2 20 17 19 29 38 48 30 30 21 71-15 89-27 13-57 8-78 20-37 18-88 4-104-30-13-29-39-45-24-77 9-18 31-39 53-52Z" fill="#5147aa" fillOpacity=".14" strokeWidth="1.65"/>
      <path d="M288 86c46-24 90-26 122 1 17 15 16 28 36 49 24 24 17 61-12 75-25 13-54 7-78 21-32 19-77 2-90-28-14-31-38-44-24-73 8-17 30-34 46-45Z" strokeWidth="1.2"/>
      <path d="M315 122c27-18 74-15 92 10 15 21 6 46-12 62-22 20-64 23-84-5-17-24-17-53 4-67Z" fill="#8a73ff" fillOpacity=".14" strokeWidth="1.7"/>
      <path d="M341 139c16-7 40-7 48 4 12 15 2 37-15 42-16 6-48-5-46-22 0-10 5-19 13-24Z" strokeWidth="1.15"/>
      <path d="M351 148l17-4 14 11-10 15-21 1-9-13 9-10Z" fill="#aa91ff" fillOpacity=".16"/>
      <path d="M270 151c12-16 23-7 16 5-5 9-13 19-20 15-5-2-2-11 4-20Zm126 50c15-13 35-13 30-5-3 6-24 16-32 14-5-2-2-6 2-9Zm-72 13c-15-2-30-15-22-17 4-1 24 9 26 12 4 5 0 6-4 5Zm69-105c-8-4-20-9-19-14 2-5 22 0 30 9 3 5-5 7-11 5Z" opacity=".88"/>
      <path d="M276 101h-43l-23-23h-44m301 60h27l27-23h36m-131 94 27 32h53M352 51V30l17-17M257 197h-36l-21 20h-36" opacity=".74"/>
    </g>
    <g fill="#a895ff"><circle cx="166" cy="78" r="3"/><circle cx="557" cy="115" r="3"/><circle cx="506" cy="241" r="3"/><circle cx="369" cy="13" r="2.5"/><circle cx="164" cy="217" r="3"/><circle cx="355" cy="159" r="2.5"/><circle cx="368" cy="153" r="2"/><circle cx="382" cy="164" r="2"/><circle cx="289" cy="119" r="2"/><circle cx="427" cy="161" r="2"/></g>
  </svg>
}

export function PageTitle({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return <div className="page-title"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{actions && <div className="cluster">{actions}</div>}</div>
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  return <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} className="progress-bar"><span style={{ '--progress': Math.max(0, Math.min(1, value / 100)) } as CSSProperties}/></div>
}
export const percent = (part: number, total: number) => total ? Math.round(part / total * 100) : 0
export function Empty({ children }: { children: ReactNode }) { return <div className="empty">{children}</div> }

export function TopicTag({ data, topic }: { data: StudyModule; topic?: Topic }) {
  if (!topic) return null
  const info = topicInfo(data, topic)
  return <span className="topic-tag" data-accent={info.accent}><i/>{info.title}</span>
}
export function TopicSelect({ data, value, onChange }: { data: StudyModule; value: string; onChange: (value: string) => void }) {
  return <label className="field"><span>Тема</span><select value={value} onChange={event => onChange(event.target.value)}><option value="">Все темы</option>{data.topics.map(topic => <option value={topic.id} key={topic.id}>{topicInfo(data, topic).title}</option>)}</select></label>
}
export function QuestionLink({ data, question }: { data: StudyModule; question: Question }) {
  return <Link className="resource-link" to={questionPath(data, question.id)}><span className="question-number">{question.number}</span><span>{question.title}</span><ChevronRight size={16} aria-hidden="true"/></Link>
}

export function Favorite({ value, toggle }: { value: boolean; toggle: () => void }) {
  return <button className="icon-btn favorite" type="button" aria-label={value ? 'Убрать из избранного' : 'В избранное'} aria-pressed={value} onClick={toggle}><Star size={19} fill={value ? 'currentColor' : 'none'} aria-hidden="true"/></button>
}

const superscript: Record<string, string> = { '⁺': '+', '⁻': '-', '²': '2', '³': '3', 'α': 'alpha', 'β': 'beta', 'γ': 'gamma' }
export function normalize(raw: string) {
  return raw.replace(/№/g, '№ ').toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/[⁺⁻²³αβγ]/gu, char => superscript[char]).normalize('NFKC').toLocaleLowerCase('ru').replace(/[‐‑–—−]/gu, '-').replace(/\s+/gu, ' ').trim()
}
const pairs = [
  ['АТФ', 'ATP'], ['ФНО', 'TNF'], ['ИЛ', 'IL', 'интерлейкин'], ['ЦОГ', 'COX'], ['кальций', 'Ca²⁺', 'Ca++', 'Ca2+'],
]
export function searchTerms(raw: string) {
  const term = normalize(raw)
  const group = pairs.map(values => values.map(normalize)).find(values => values.some(value => term === value || term.startsWith(value + '-')))
  if (!group) return [term]
  const prefix = group.find(value => term === value || term.startsWith(value + '-'))!
  return [...new Set([term, ...group.map(value => value + term.slice(prefix.length))])]
}
export const matches = (text: string, raw: string) => searchTerms(raw).some(term => normalize(text).includes(term))
export const termText = (entry: GlossaryEntry) => [entry.term, ...(entry.aliases ?? [])].join(' ')
export function parentGlossaryTerm(raw: string) {
  const term = normalize(raw)
  if (/^ig[agmde]\d?$/u.test(term)) return 'Ig'
  if (/^(ил|il)-?\d+(alpha|beta|gamma)?$/u.test(term)) return 'ИЛ'
  if (/^(фно|tnf)-?(alpha|beta|gamma)$/u.test(term)) return 'ФНО'
  if (/^(цог|cox)-?\d+$/u.test(term)) return 'ЦОГ'
  return ''
}
export function Highlight({ text, term }: { text: string; term: string }) {
  const index = text.toLocaleLowerCase('ru').replace(/ё/g, 'е').indexOf(term.toLocaleLowerCase('ru').replace(/ё/g, 'е'))
  if (index < 0 || !term) return text
  return <>{text.slice(0, index)}<mark>{text.slice(index, index + term.length)}</mark>{text.slice(index + term.length)}</>
}
const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
export function Glossed({ text, glossary }: { text: string; glossary: GlossaryEntry[] }) {
  const id = useId()
  const { definitions, pattern } = useMemo(() => {
    const definitions = new Map<string, GlossaryEntry>()
    for (const entry of glossary) {
      for (const term of [entry.term, ...entry.term.split(' / '), ...(entry.aliases ?? [])]) definitions.set(term.toLowerCase(), entry)
    }
    const families = ['ig[agmde]\\d?', '(?:ил|il)[‐‑–—-]?\\d+[αβγ]?', '(?:фно|tnf)[‐‑–—-]?[αβγ]', '(?:цог|cox)[‐‑–—-]?\\d+']
    const terms = [...definitions.keys()].sort((a, b) => b.length - a.length).map(escapeRegex)
    return { definitions, pattern: terms.length ? new RegExp(`(?<![\\p{L}\\p{N}])(${[...families, ...terms].join('|')})(?![\\p{L}\\p{N}])`, 'giu') : null }
  }, [glossary])
  if (!pattern) return text
  return text.split(pattern).map((part, index) => {
    const entry = index % 2 ? definitions.get(part.toLowerCase()) ?? definitions.get(parentGlossaryTerm(part).toLowerCase()) : undefined
    const pop = `${id}-${index}`
    return entry ? <span key={index}><button type="button" className="term-button" popoverTarget={pop}>{part}</button><span className="term-popover" id={pop} popover="auto"><strong>{entry.term}</strong><span>{entry.definition}</span>{parentGlossaryTerm(part) && !definitions.has(part.toLowerCase()) && <small>Общая статья словаря</small>}</span></span> : part
  })
}

export function TableView({ data, table, links = true }: { data: StudyModule; table: StudyTable; links?: boolean }) {
  return <div className="table-view">
    <div className="table-scroll" tabIndex={0} role="region" aria-label={table.title}><table><thead><tr>{table.columns.map((column, i) => <th key={i} scope="col">{column}</th>)}</tr></thead>
      <tbody>{table.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => j === 0
        ? <th key={j} scope="row">{cell}</th>
        : <td key={j}>{cell.length > 230 ? <details><summary>Читать полностью</summary>{cell}</details> : cell}</td>)}</tr>)}</tbody></table></div>
    {links && <div className="cluster question-chips" aria-label="Связанные вопросы">{table.question_ids.map(id => {
      const question = data.questionById.get(id)
      return question && <Link className="chip" key={id} to={questionPath(data, id)} title={question.title}>№{question.number}</Link>
    })}</div>}
  </div>
}

const modeDetails = [
  { route: 'cards', text: 'Термины и механизмы с интервальным повторением' },
  { route: 'maps', text: 'Связи между вопросами и схемы механизмов' },
  { route: 'ordering', text: 'Восстановление цепочек по шагам' },
  { route: 'quiz', text: 'Задания с пояснениями к ответам' },
  { route: 'cases', text: 'Разбор механизмов в клинических ситуациях' },
  { route: 'oral', text: 'Случайный билет, таймер и самооценка' },
]
export function StudyModes({ data }: { data: StudyModule }) {
  const available = { cards: data.flashcards.length, maps: data.topic_maps.length || data.questions.some(q => q.graph), ordering: data.orderings.length, quiz: data.quizzes.length, cases: data.cases.length, oral: data.meta.exam.pools.length }
  return <div className="mode-grid">{modeDetails.filter(mode => available[mode.route as keyof typeof available]).map(mode => {
    const nav = navigation.find(item => item.route === mode.route)!
    return <Link className="mode-link" key={mode.route} to={modulePath(data.meta.id, mode.route)}><span className="mode-icon"><nav.icon size={19}/></span><span><strong>{nav.label}</strong><small>{mode.text}</small></span><ChevronRight size={17}/></Link>
  })}</div>
}
export { ArrowLeftRight, Timer }
