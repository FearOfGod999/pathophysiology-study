import { lazy, Suspense } from 'react'
import type { StudyModule } from './data'
import { Cards, OrderingMode } from './practice-active'
import { QuizMode, Cases } from './practice-questions'

const Oral = lazy(() => import('./oral'))
export default function Practice({ data, mode }: { data: StudyModule; mode: 'cards' | 'ordering' | 'quiz' | 'cases' | 'oral' }) {
  switch (mode) {
    case 'cards': return <Cards data={data}/>
    case 'ordering': return <OrderingMode data={data}/>
    case 'quiz': return <QuizMode data={data}/>
    case 'cases': return <Cases data={data}/>
    case 'oral': return <Suspense fallback={<div className="panel" role="status">Загрузка зачёта…</div>}><Oral data={data}/></Suspense>
  }
}
