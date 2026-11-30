import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowDownToLine, ArrowRight, BookOpen, Check, ChevronDown, ChevronRight, CircleHelp, Clock3, Menu, Monitor, Moon, Search, Settings, Sun, X } from 'lucide-react'
import '@fontsource-variable/manrope'
import { itemKey, loadModule, modulePath, questionPath, registry, topicInfo, type StudyModule } from './data'
import { getStorageNotice, setTheme, summarize, useProgress, weakScores } from './progress'
import { Empty, HeroArt, Logo, navigation, percent, ProgressBar, StudyModes, TopicArt } from './ui'
import './styles.css'

const Theory = lazy(() => import('./theory'))
const Maps = lazy(() => import('./maps'))
const Practice = lazy(() => import('./practice'))
const Resources = lazy(() => import('./resources'))
const GlobalSearch = lazy(() => import('./search'))

function Skeleton() {
  return <div className="loading" role="status" aria-label="Загрузка учебных материалов"><span/><span/><span/></div>
}

function Dashboard({ data }: { data: StudyModule }) {
  const progress = useProgress()
  const moduleId = data.meta.id
  const totals = summarize(data, progress)
  const done = percent(totals.learned, totals.total)
  const weak = weakScores(data, progress)
  const review = data.questions.filter(question => (weak.get(question.id) ?? 0) > 0).length
  const resume = progress.modules[moduleId]
  const recent = resume?.lastQuestion ? data.questionById.get(resume.lastQuestion) : undefined
  const pending = [
    { title: 'Тестирование', route: 'quiz', draft: resume?.quiz },
    { title: 'Карточки', route: 'cards', draft: resume?.cards },
    { title: 'Собери патогенез', route: 'ordering', draft: resume?.ordering },
  ].filter(item => item.draft)
  return <>
    <section className="hero">
      <HeroArt/>
      <div className="hero-content">
        <div className="hero-meta"><span className="live-dot"/>{data.meta.title} <span>·</span> Лечебный факультет</div>
        <h1>Патофизиология</h1>
        <p>Теория и практика для подготовки<br className="desktop-break"/> к устному зачёту</p>
        <Link className="btn hero-button" to={recent ? questionPath(data, recent.id) : modulePath(moduleId, 'theory')}>
          {recent ? 'Продолжить изучение' : 'Начать изучение'}<ArrowRight size={17}/>
        </Link>
      </div>
      <div className="hero-caption"><span/>Патофизиология клетки</div>
    </section>
    <section className="overview-metrics" aria-label="Прогресс модуля">
      <div><span className="metric-icon"><BookOpen size={19}/></span><span><strong>{totals.total}</strong><small>Кафедральные вопросы</small></span></div>
      <div><span className="metric-icon success"><Check size={19}/></span><span><strong>{totals.learned}</strong><small>Изучено</small></span></div>
      <Link to={modulePath(moduleId, 'weak')}><span className="metric-icon warning"><Clock3 size={19}/></span><span><strong>{review}</strong><small>На повторение</small></span></Link>
      <Link to={modulePath(moduleId, 'stats')} className="metric-progress"><span className="metric-progress-title"><small>Общий прогресс</small><strong>{done}%</strong></span><ProgressBar label="Общий прогресс" value={done}/></Link>
    </section>
    {(recent || pending.length > 0) && <section className="dashboard-section">
      <div className="section-title"><h2>Продолжить обучение</h2></div>
      <div className="resume-list">{recent && <Link className="resource-link" to={questionPath(data, recent.id)}><Clock3 size={17}/><span>№{recent.number}. {recent.title}</span><ChevronRight size={17}/></Link>}
        {pending.map(item => <Link className="resource-link" key={item.route} to={modulePath(moduleId, item.route)}><Clock3 size={17}/><span>{item.title}</span><ChevronRight size={17}/></Link>)}</div>
    </section>}
    <section className="dashboard-section">
      <div className="section-title"><div><h2>Темы модуля</h2><p>Кафедральные вопросы по разделам</p></div><Link className="text-link" to={modulePath(moduleId, 'theory')}>Все вопросы <ArrowRight size={16}/></Link></div>
      <div className="topic-grid">{data.topics.map(topic => {
        const info = topicInfo(data, topic)
        const metrics = summarize(data, progress, topic.question_ids)
        const value = percent(metrics.learned, metrics.total)
        const nums = topic.question_ids.flatMap(id => data.questionById.get(id)?.number ?? []).sort((a, b) => a - b)
        const needsReview = topic.question_ids.filter(id => (weak.get(id) ?? 0) > 0).length
        return <Link key={topic.id} className="topic-card" data-accent={info.accent} to={modulePath(moduleId, `theory?topic=${topic.id}`)}>
          <div className="topic-card-top"><span className="topic-range">№ {nums[0]}–{nums.at(-1)}</span><TopicArt art={info.art}/></div>
          <h3>{info.title}</h3>{info.description && <p>{info.description}</p>}
          <div className="topic-card-stats"><span>{metrics.total} в теме · {needsReview} к повтору</span><strong>{value}%</strong></div>
          <ProgressBar label={`Прогресс темы: ${info.title}`} value={value}/>
        </Link>
      })}</div>
    </section>
    <section className="dashboard-section">
      <div className="section-title"><div><h2>Режимы обучения</h2><p>От понимания механизма к самостоятельному ответу</p></div></div>
      <StudyModes data={data}/>
    </section>
  </>
}

function navAvailability(data: StudyModule | undefined, route: string) {
  if (!data) return route === ''
  switch (route) {
    case 'maps': return data.topic_maps.length > 0 || data.questions.some(q => q.graph)
    case 'mechanisms': return data.questions.some(q => q.graph)
    case 'cards': return data.flashcards.length > 0
    case 'ordering': return data.orderings.length > 0
    case 'quiz': return data.quizzes.length > 0
    case 'cases': return data.cases.length > 0
    case 'tables': return data.tables.length > 0
    case 'glossary': return data.glossary.length > 0
    default: return true
  }
}

function Shell({ data, moduleId, children }: { data?: StudyModule; moduleId: string; children: ReactNode }) {
  const { theme } = useProgress()
  const [sidebar, setSidebar] = useState(false)
  const [search, setSearch] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const main = useRef<HTMLElement>(null)
  const module = registry.find(value => value.id === moduleId)
  const relative = location.pathname.split('/')[3] ?? ''
  const nav = navigation.find(item => item.route === (relative === 'q' ? 'theory' : relative))
  const ThemeIcon = theme === 'system' ? Monitor : theme === 'dark' ? Moon : Sun
  useEffect(() => {
    function handle(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearch(true)
      }
      if (event.key === 'Escape') setSidebar(false)
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
    setSidebar(false)
    setSearch(false)
  }, [location.pathname, location.search])
  const storageNotice = getStorageNotice()
  return <>
    <a className="skip" href="#main-content" onClick={event => { event.preventDefault(); main.current?.focus() }}>К содержанию</a>
    {sidebar && <button className="mobile-backdrop" onClick={() => setSidebar(false)} aria-label="Закрыть меню"/>}
    <aside className={`sidebar ${sidebar ? 'is-open' : ''}`} aria-label="Навигация">
      <Link className="brand" to={modulePath(moduleId)}><Logo/><span>Патофизиология<small>Учебная платформа</small></span></Link>
      <div className="side-module"><BookOpen size={17}/><span><strong>{module?.title ?? 'Модули'}</strong><small>Патологическая физиология</small></span><ChevronDown size={14}/><select aria-label="Выбрать модуль" value={moduleId} onChange={event => navigate(modulePath(event.target.value))}>
        {registry.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}
      </select></div>
      <nav className="navigation">{['study', 'practice', 'resources'].map((group, index) => {
        const items = navigation.filter(item => item.group === group && navAvailability(data, item.route))
        return items.length > 0 && <div key={group}><span className="nav-heading">{['Изучение', 'Практика', 'Материалы'][index]}</span>
          {items.map(item => <NavLink key={item.route} to={modulePath(moduleId, item.route)} end={!item.route} className={({ isActive }) => (isActive || nav?.route === item.route) ? 'nav-active' : ''}><item.icon size={17} aria-hidden="true"/>{item.label}</NavLink>)}</div>
      })}</nav>
      <div className="side-bottom"><Link to={modulePath(moduleId, 'settings')}><Settings size={17}/>Настройки</Link><span>Неофициальный проект КГМУ</span></div>
    </aside>
    <div className="layout-main">
      <header className="topbar">
        <button className="icon-btn mobile-menu" aria-label={sidebar ? 'Закрыть меню' : 'Открыть меню'} aria-expanded={sidebar} onClick={() => setSidebar(!sidebar)}>{sidebar ? <X size={21}/> : <Menu size={21}/>}</button>
        <nav className="breadcrumbs" aria-label="Хлебные крошки"><Link to={modulePath(moduleId)}>{module?.title ?? 'Модули'}</Link><ChevronRight size={14}/><span>{nav?.label ?? 'Настройки'}</span></nav>
        <div className="topbar-actions"><button type="button" className="global-search" onClick={() => setSearch(true)} aria-label="Глобальный поиск"><Search size={17}/><span>Поиск по материалам</span><kbd>Ctrl K</kbd></button>
          <button className="icon-btn top-theme" onClick={() => setTheme(theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system')} aria-label="Переключить тему" title={`Тема: ${{ system: 'системная', light: 'светлая', dark: 'тёмная' }[theme]}`}><ThemeIcon size={19}/></button>
          <Link className="icon-btn top-settings" to={modulePath(moduleId, 'settings')} aria-label="Настройки" title="Настройки"><Settings size={19}/></Link>
        </div>
      </header>
      <main className="main-content" id="main-content" ref={main} tabIndex={-1}>
        {storageNotice && <div className="feedback neutral" role="status">{storageNotice} <Link to={modulePath(moduleId, 'settings')}><ArrowDownToLine size={16}/>Резервная копия</Link></div>}
        <Suspense fallback={<Skeleton/>}><div className="page-enter" key={location.pathname}>{children}</div></Suspense>
      </main>
    </div>
    <nav className="bottom-nav" aria-label="Быстрая навигация">{navigation.filter(item => ['', 'theory', 'cards', 'oral'].includes(item.route) && navAvailability(data, item.route)).map(item =>
      <NavLink key={item.route} to={modulePath(moduleId, item.route)} end={!item.route} className={({ isActive }) => (isActive || nav?.route === item.route) ? 'nav-active' : ''}><item.icon size={19}/><span>{item.label === 'Устный зачёт' ? 'Зачёт' : item.label}</span></NavLink>)}
      <button onClick={() => setSidebar(true)} aria-expanded={sidebar}><Menu size={19}/><span>Ещё</span></button>
    </nav>
    {search && <Suspense fallback={<div className="search-loading" role="status">Загрузка поиска…</div>}><GlobalSearch activeModule={moduleId} close={() => setSearch(false)}/></Suspense>}
  </>
}

function ModuleRoutes() {
  const { moduleId = '' } = useParams()
  const [result, setResult] = useState<{ id: string; data?: StudyModule; error?: string }>()
  const known = registry.some(module => module.id === moduleId)
  useEffect(() => {
    if (!known) return
    let active = true
    loadModule(moduleId).then(data => { if (active) setResult({ id: moduleId, data }) })
      .catch(() => { if (active) setResult({ id: moduleId, error: 'Не удалось загрузить базу модуля. Обновите страницу для повторной попытки.' }) })
    return () => { active = false }
  }, [moduleId, known])
  if (!known) return <Navigate to={modulePath(registry[0].id)} replace/>
  const data = result?.id === moduleId ? result.data : undefined
  return <Shell data={data} moduleId={moduleId}>
    {data ? <Routes>
      <Route index element={<Dashboard data={data}/>}/>
      <Route path="theory" element={<Theory data={data}/>}/>
      <Route path="q/:questionId" element={<Theory data={data}/>}/>
      <Route path="maps" element={<Maps data={data} mode="maps"/>}/>
      <Route path="mechanisms" element={<Maps data={data} mode="mechanisms"/>}/>
      {(['cards', 'ordering', 'quiz', 'cases', 'oral'] as const).map(mode => <Route key={mode} path={mode} element={<Practice data={data} mode={mode}/>}/>)}
      {(['weak', 'tables', 'glossary', 'stats', 'settings'] as const).map(mode => <Route key={mode} path={mode} element={<Resources data={data} mode={mode}/>}/>)}
      <Route path="*" element={<Empty><CircleHelp/><p>Страница не найдена.</p><Link className="btn" to={modulePath(moduleId)}>Вернуться к модулю</Link></Empty>}/>
    </Routes> : result?.id === moduleId && result.error ? <Empty><p>{result.error}</p><button className="btn" onClick={() => window.location.reload()}>Обновить</button></Empty> : <Skeleton/>}
  </Shell>
}

function App() {
  const { theme } = useProgress()
  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])
  return <HashRouter><Routes><Route path="/m/:moduleId/*" element={<ModuleRoutes/>}/><Route path="*" element={registry.length ? <Navigate to={modulePath(registry[0].id)} replace/> : <Empty>В реестре пока нет учебных модулей.</Empty>}/></Routes></HashRouter>
}

createRoot(document.getElementById('root')!).render(<App/>)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  })
}
