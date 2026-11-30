import { useId, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Background, BaseEdge, Controls, Handle, MarkerType, Position, ReactFlow, useReactFlow, type Edge, type EdgeProps, type Node, type NodeProps } from '@xyflow/react'
import dagre from '@dagrejs/dagre'
import { ArrowDownRight, ArrowUpRight, GitBranch, List, Maximize, Minimize, RotateCcw, Scan } from 'lucide-react'
import '@xyflow/react/dist/style.css'
import { modulePath, questionPath, type StudyModule } from './data'
import type { GraphData, Question } from './schema'
import { Glossed } from './ui'

type StudyNode = Node<{ label: string; tone: string }, 'study'>
type StudyEdge = Edge<{ points: { x: number; y: number }[] }, 'routed'>
const width = 216
function measured(label: string) { return 34 + Math.max(2, Math.ceil(label.length / 23)) * 18 }
function FlowNode({ data }: NodeProps<StudyNode>) {
  return <div className="flow-node" data-tone={data.tone}><Handle type="target" position={Position.Top}/><span>{data.label}</span><Handle type="source" position={Position.Bottom}/></div>
}
function RoutedEdge({ id, data, markerEnd, style, interactionWidth }: EdgeProps<StudyEdge>) {
  const points = data?.points ?? []
  const path = points.map((point, index) => `${index ? 'L' : 'M'} ${point.x},${point.y}`).join(' ')
  return <BaseEdge id={id} path={path} markerEnd={markerEnd} style={style} interactionWidth={interactionWidth}/>
}
const nodeTypes = { study: FlowNode }
const edgeTypes = { routed: RoutedEdge }

function FitButton() {
  const { fitView } = useReactFlow()
  return <button className="btn compact" onClick={() => void fitView({ duration: motion(), padding: 0.18 })}><Scan size={16}/> <span>По центру</span></button>
}
function motion() { return matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 240 }
function readableTone(kind: string) {
  if (['trigger', 'cause', 'фактор'].includes(kind)) return 'cause'
  if (['outcome', 'damage', 'consequence', 'исход'].includes(kind)) return 'outcome'
  return ['cell', 'receptor', 'mediator', 'compensation', 'topic', 'question'].includes(kind) ? kind : 'process'
}

export default function StudyGraph({ data, graph, question, activeIds, hideWalkLink = false }: { data: StudyModule; graph: GraphData; question?: Question; activeIds?: string[]; hideWalkLink?: boolean }) {
  const labelId = useId()
  const map = 'id' in graph
  const [picked, setPicked] = useState<{ type: 'node' | 'edge'; id: string }>()
  const [hideLinks, setHideLinks] = useState(map)
  const [folded, setFolded] = useState<string[]>([])
  const [pathOnly, setPathOnly] = useState(false)
  const [full, setFull] = useState(false)
  const graphRef = useRef<HTMLDivElement>(null)
  const fullDialog = useRef<HTMLDialogElement>(null)
  const nodeById = useMemo(() => new Map(graph.nodes.map(node => [node.id, node])), [graph])
  const edges = useMemo(() => graph.edges.map((edge, index) => ({ ...edge, id: `edge-${index}` })).filter(edge => nodeById.has(edge.source) && nodeById.has(edge.target)), [graph, nodeById])
  const node = picked?.type === 'node' ? nodeById.get(picked.id) : undefined
  const edge = picked?.type === 'edge' ? edges.find(edge => edge.id === picked.id) : undefined
  const incoming = node ? edges.filter(edge => edge.target === node.id) : []
  const outgoing = node ? edges.filter(edge => edge.source === node.id) : []
  const neighborhood = new Set(activeIds?.length ? activeIds : node ? [node.id, ...incoming.map(edge => edge.source), ...outgoing.map(edge => edge.target)] : edge ? [edge.source, edge.target] : [])
  const { nodes: layoutNodes, edges: layoutEdges } = useMemo(() => {
    const root = map ? graph.nodes.find(node => node.kind === 'topic')?.id : undefined
    const visibleEdges = edges.filter(edge => !map || !hideLinks || edge.source === root)
    const hidden = new Set<string>()
    for (const id of folded) for (const edge of visibleEdges) if (edge.source === id && edge.target !== id) hidden.add(edge.target)
    const ordered = graph.nodes.filter(node => !hidden.has(node.id))
    const visible = new Set(ordered.map(node => node.id))
    const active = visibleEdges.filter(edge => visible.has(edge.source) && visible.has(edge.target) && !folded.includes(edge.source))
    const layout = new dagre.graphlib.Graph({ multigraph: true }).setGraph({ rankdir: 'TB', ranksep: map ? 54 : 67, nodesep: 32, marginx: 25, marginy: 25, ranker: 'tight-tree' }).setDefaultEdgeLabel(() => ({}))
    for (const item of ordered) layout.setNode(item.id, { width, height: measured(item.label) })
    for (const link of active) layout.setEdge(link.source, link.target, {}, link.id)
    dagre.layout(layout)
    const nodes: StudyNode[] = ordered.map(item => {
      const { x, y, height } = layout.node(item.id)
      const first = !edges.some(edge => edge.target === item.id)
      const last = !edges.some(edge => edge.source === item.id)
      const tone = item.kind ? readableTone(item.kind) : first ? 'cause' : last ? 'outcome' : 'process'
      return { id: item.id, position: { x: x - width / 2, y: y - height / 2 }, type: 'study', data: { label: item.label, tone }, width, height, style: { width, height }, ariaLabel: item.label, draggable: false }
    })
    const renderedEdges: StudyEdge[] = active.map(link => ({
      id: link.id, source: link.source, target: link.target, type: 'routed', data: { points: layout.edge({ v: link.source, w: link.target, name: link.id }).points ?? [] },
      markerEnd: map ? undefined : { type: MarkerType.ArrowClosed, width: 18, height: 18, color: 'var(--graph-edge)' },
      ariaLabel: `${nodeById.get(link.source)?.label} — ${link.label} — ${nodeById.get(link.target)?.label}`,
      interactionWidth: 18,
    }))
    return { nodes, edges: renderedEdges }
  }, [map, graph, edges, folded, hideLinks, nodeById])
  const paintedNodes = layoutNodes.map(item => ({ ...item, selected: node?.id === item.id, className: neighborhood.has(item.id) ? 'flow-active' : pathOnly && neighborhood.size ? 'flow-dim' : '' }))
  const paintedEdges = layoutEdges.map(item => ({ ...item, selected: item.id === edge?.id, className: neighborhood.has(item.source) && neighborhood.has(item.target) ? 'flow-active' : pathOnly && neighborhood.size ? 'flow-dim' : '' }))
  const pickNode = (id: string) => {
    setPicked({ type: 'node', id })
    const selected = layoutNodes.find(node => node.id === id)
    if (selected) graphRef.current?.dispatchEvent(new CustomEvent('focus-study-node', { detail: selected }))
  }
  const connect = (link: typeof edges[number]) => <button key={link.id} className="connection-link" onClick={() => setPicked({ type: 'edge', id: link.id })}>{node?.id === link.target ? <ArrowDownRight size={15}/> : <ArrowUpRight size={15}/>}<span>{nodeById.get(node?.id === link.target ? link.source : link.target)?.label}<small>{link.label}</small></span></button>
  const related = node?.question_ids ?? (map && node && data.questionById.has(node.id) ? [node.id] : question ? [question.id, ...question.related_question_ids] : [])
  const title = map ? 'Карта связей' : 'Схема патогенеза'
  const canFold = node && outgoing.length > 0 && (!map || node.kind !== 'topic')
  const modeKey = `${hideLinks}-${folded.join(',')}`
  const canvas = <div className="graph-canvas" ref={graphRef}>
    <ReactFlow<StudyNode, StudyEdge> key={modeKey} nodes={paintedNodes} edges={paintedEdges} nodeTypes={nodeTypes} edgeTypes={edgeTypes}
      minZoom={0.05} maxZoom={2.25} fitView fitViewOptions={{ padding: 0.17, maxZoom: 1.05 }} nodesDraggable={false} nodesConnectable={false}
      aria-label={title} onNodeClick={(_, item) => pickNode(item.id)} onEdgeClick={(_, item) => setPicked({ type: 'edge', id: item.id })}
      onNodesChange={changes => {
        const change = changes.getByType('select').find(item => item.selected)
        if (change) setPicked({ type: 'node', id: change.id })
      }}
      onEdgesChange={changes => {
        const change = changes.getByType('select').find(item => item.selected)
        if (change) setPicked({ type: 'edge', id: change.id })
      }} proOptions={{ hideAttribution: true }}>
      <GraphFocus parent={graphRef}/>
      <Background gap={20} size={1.25} color="var(--graph-grid)"/>
      <Controls showInteractive={false} aria-label="Управление масштабом"/>
      <div className="graph-fit"><FitButton/></div>
    </ReactFlow>
  </div>
  const toolbar = <div className="graph-toolbar">
    {map && <button className="btn compact" aria-pressed={!hideLinks} onClick={() => setHideLinks(!hideLinks)}><GitBranch size={16}/>{hideLinks ? 'Показать перекрёстные связи' : 'Скрыть перекрёстные связи'}</button>}
    {picked && <button className="btn compact" aria-pressed={pathOnly} onClick={() => setPathOnly(!pathOnly)}>{pathOnly ? 'Снять выделение пути' : 'Выделить путь'}</button>}
    {(picked || folded.length > 0) && <button className="btn compact" onClick={() => { setPicked(undefined); setPathOnly(false); setFolded([]) }}><RotateCcw size={15}/> Сбросить выделение</button>}
    {full ? <button className="btn compact" onClick={() => { fullDialog.current?.close(); setFull(false) }}><Minimize size={16}/> Свернуть</button> : <button className="btn compact" onClick={() => {
      setFull(true)
      fullDialog.current?.showModal()
    }}><Maximize size={16}/> На весь экран</button>}
  </div>
  const content = <><div className="graph-title"><h2 id={labelId}>{title}</h2><span>{graph.nodes.length} узл. · {edges.length} св.</span></div>{toolbar}
    <div className="graph-body">{canvas}<aside className="graph-inspector" aria-live="polite">
      {node ? <>
        <h3>{node.label}</h3>
        {node.description && <p><Glossed text={node.description} glossary={data.glossary}/></p>}
        {!node.description && map && data.questionById.get(node.id)?.definition_and_context && <p>{data.questionById.get(node.id)?.definition_and_context}</p>}
        {incoming.length > 0 && <><h4>{map ? 'Откуда связано' : 'Предшествующие звенья'}</h4>{incoming.map(connect)}</>}
        {outgoing.length > 0 && <><h4>{map ? 'Связанные узлы' : 'К чему приводит'}</h4>{outgoing.map(connect)}</>}
        {canFold && <button className="btn compact" onClick={() => setFolded(folded.includes(node.id) ? folded.filter(id => id !== node.id) : [...folded, node.id])}>{folded.includes(node.id) ? 'Развернуть ветвь' : 'Свернуть ветвь'}</button>}
        {related.length > 0 && <div className="cluster question-chips">{related.map(id => {
          const item = data.questionById.get(id)
          return item && <Link className="chip" key={id} title={item.title} to={questionPath(data, id)}>№{item.number}</Link>
        })}</div>}
      </> : edge ? <>
        <h3>{map ? 'Связь тем' : 'Переход между звеньями'}</h3>
        <button className="connection-link" onClick={() => pickNode(edge.source)}>{nodeById.get(edge.source)?.label}</button>
        <p><strong>{edge.label}</strong>{edge.explanation && <><br/>{edge.explanation}</>}</p>
        <button className="connection-link" onClick={() => pickNode(edge.target)}>{nodeById.get(edge.target)?.label}</button>
      </> : <>
        <span className="metric-icon"><GitBranch size={20}/></span><h3>{map ? 'Выберите вопрос на карте' : 'Выберите узел или стрелку'}</h3>
        <p>{map ? 'На карте показана принадлежность вопросов к теме. Перекрёстные связи объединяют близкие вопросы.' : graph.kind === 'explanatory_chain' ? 'Стрелки показывают один учебный ход объяснения механизма.' : 'Схема сохраняет разветвления, параллельные звенья и обратные связи из базы.'}</p>
        {question && !hideWalkLink && <Link className="text-link" to={modulePath(data.meta.id, `mechanisms?q=${question.id}`)}>Изучить по шагам <ArrowUpRight size={16}/></Link>}
      </>}
    </aside></div>
    <details className="graph-text"><summary><List size={17}/> Текстовая версия схемы</summary>
      {question?.pathogenesis_summary && <p>{question.pathogenesis_summary}</p>}
      <ul>{edges.map(edge => <li key={edge.id}><button className="inline-link" onClick={() => pickNode(edge.source)}>{nodeById.get(edge.source)?.label}</button> <span>{map ? '—' : '→'} {edge.label} {map ? '—' : '→'}</span> <button className="inline-link" onClick={() => pickNode(edge.target)}>{nodeById.get(edge.target)?.label}</button>{edge.explanation && <p>{edge.explanation}</p>}</li>)}</ul>
    </details></>
  return <section className="panel graph-panel" aria-label={title}>
    {!full && content}
    <dialog className="graph-dialog" aria-label={title} ref={fullDialog} onClose={() => setFull(false)}>{full && content}</dialog>
  </section>
}

function GraphFocus({ parent }: { parent: React.RefObject<HTMLDivElement | null> }) {
  const flow = useReactFlow()
  const callback = (event: Event) => {
    const node: StudyNode = (event as CustomEvent<StudyNode>).detail
    const viewport = flow.getViewport()
    void flow.setCenter(node.position.x + width / 2, node.position.y + (node.height ?? 0) / 2, { zoom: viewport.zoom, duration: motion() })
  }
  return <div className="graph-focus-anchor" ref={element => {
    if (!element) return
    const container = parent.current ?? element.closest('.graph-canvas')
    container?.addEventListener('focus-study-node', callback)
    return () => container?.removeEventListener('focus-study-node', callback)
  }}/>
}
