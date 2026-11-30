import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, Search, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { loadModule, modulePath, questionPath, registry, type StudyModule } from './data'
import { Highlight, normalize, parentGlossaryTerm, searchTerms, termText } from './ui'

const groups = ['Вопросы', 'Разделы ответа', 'Термины', 'Механизмы', 'Таблицы', 'Карточки'] as const
type Entry = { group: typeof groups[number]; title: string; detail: string; keywords: string; path: string; number?: number }
function entries(data: StudyModule): Entry[] {
  const moduleId = data.meta.id
  const path = (page: string) => modulePath(moduleId, page)
  return [
    ...data.questions.flatMap(q => {
      const link = questionPath(data, q.id)
      return [
        { group: 'Вопросы' as const, title: q.title, detail: `Вопрос №${q.number}`, keywords: [q.id, q.definition_and_context, q.oral_answer, ...(q.oral_outline ?? []), q.key_recall?.prompt, q.key_recall?.answer].join(' '), path: link, number: q.number },
        ...q.answer_sections.map((section, index) => ({ group: 'Разделы ответа' as const, title: section.heading, detail: q.title, keywords: section.text, path: `${link}?section=${index}` })),
        ...(q.graph ? [{ group: 'Механизмы' as const, title: q.title, detail: q.pathogenesis_summary ?? 'Патогенетическая схема', keywords: [...q.graph.nodes.map(n => n.label), ...q.graph.edges.map(e => e.label)].join(' '), path: `${link}?view=graph` }] : []),
      ]
    }),
    ...data.glossary.map(entry => ({ group: 'Термины' as const, title: entry.term, detail: entry.definition, keywords: termText(entry), path: path('glossary?term=' + encodeURIComponent(entry.term)) })),
    ...data.tables.map(table => ({ group: 'Таблицы' as const, title: table.title, detail: table.columns.join(' · '), keywords: table.rows.flat().join(' '), path: path('tables?table=' + encodeURIComponent(table.id)) })),
    ...data.flashcards.map(card => ({ group: 'Карточки' as const, title: card.front, detail: 'Карточка для повторения', keywords: card.back, path: path('cards?card=' + encodeURIComponent(card.id)) })),
  ]
}
function oneTypo(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false
  if (a.length > b.length) [a, b] = [b, a]
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue
    return a.length < b.length ? a.slice(i) === b.slice(i + 1)
      : a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  }
  return true
}

export default function GlobalSearch({ activeModule, close }: { activeModule: string; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query)
  const [index, setIndex] = useState<{ id: string; title: string; entries: Entry[] }[]>()
  const [failures, setFailures] = useState(0)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => { if (element.open) element.close() }
  }, [])
  useEffect(() => {
    let active = true
    Promise.allSettled(registry.map(async meta => ({ id: meta.id, title: meta.title, entries: entries(await loadModule(meta.id)) }))).then(results => {
      if (!active) return
      setFailures(results.filter(result => result.status === 'rejected').length)
      setIndex(results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []).sort((a, b) => Number(b.id === activeModule) - Number(a.id === activeModule)))
    })
    return () => { active = false }
  }, [activeModule])
  const results = useMemo(() => {
    const query = normalize(deferred)
    if (!index || !query) return []
    const numeric = /^(?:no\s*|q0*)?(\d+)$/i.exec(query)
    const terms = searchTerms(query)
    const score = (entry: Entry) => {
      if (numeric) return entry.number === Number(numeric[1]) ? 12 : 0
      const title = normalize(entry.title)
      if (entry.group === 'Термины' && title === normalize(parentGlossaryTerm(query))) return 7
      const detail = normalize(entry.detail)
      if (terms.some(term => title === term)) return 10
      if (terms.some(term => title.includes(term))) return 8
      if (terms.some(term => detail.includes(term) || normalize(entry.keywords).includes(term))) return 5
      const words = query.split(' ')
      if (words.length > 1 && words.every(word => (title + ' ' + detail).includes(word))) return 4
      if (words.length === 1 && query.length >= 5 && title.split(/[^\p{L}\p{N}]+/u).some(word => oneTypo(query, word))) return 2
      return 0
    }
    return index.map(module => {
      const scored = module.entries.map(entry => ({ entry, score: score(entry) })).filter(item => item.score).sort((a, b) => b.score - a.score)
      return { ...module, groups: groups.map(group => ({ group, matches: scored.filter(item => item.entry.group === group).slice(0, 7) })).filter(item => item.matches.length) }
    }).filter(module => module.groups.length)
  }, [index, deferred])
  return <dialog className="search-dialog" aria-label="Глобальный поиск" ref={dialog} onCancel={event => { event.preventDefault(); close() }} onClick={event => { if (event.target === dialog.current) close() }}>
    <div className="search-shell">
      <div className="search-input"><Search size={22}/><input autoFocus aria-label="Поисковый запрос" placeholder="Например, №17, IgE или апоптоз" value={query} onChange={event => setQuery(event.target.value)}/><button className="icon-btn" onClick={close} aria-label="Закрыть поиск"><X size={20}/></button></div>
      <div className="search-results" aria-live="polite">
        {!index ? <p>Загружаем индекс материалов…</p> : !query.trim() ? <p>Введите номер вопроса, термин или фразу из ответа.</p> : results.length === 0 ? <p>Совпадений нет. Попробуйте другой запрос.</p> : results.map(module =>
          <section key={module.id}><h2>{module.title}</h2>{module.groups.map(group => <div key={group.group}><h3>{group.group}</h3>{group.matches.map(({ entry }) =>
            <Link to={entry.path} key={entry.path} className="search-result" onClick={close}><span><strong><Highlight text={entry.title} term={deferred.trim()}/></strong><small>{entry.detail}</small></span><ArrowUpRight size={17}/></Link>
          )}</div>)}</section>)}
        {failures > 0 && <p>Часть модулей пока недоступна для поиска.</p>}
      </div>
    </div>
  </dialog>
}
