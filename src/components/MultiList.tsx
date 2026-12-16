import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { closestCorners, DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, useDroppable, useSensor, useSensors, type DragEndEvent, type DragOverEvent, type DragStartEvent } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import clsx from 'clsx'
import type { Project, Task } from '../lib/types'
import { between } from '../lib/data'
import TaskRow from './TaskRow'

export interface Col { id: string; header: ReactNode; tasks: Task[]; empty?: string; className?: string }
interface Props {
  cols: Col[]
  projects: Project[]
  subs: Map<string, Task[]>
  /** Wird nach dem Ablegen aufgerufen: Aufgabe, Ziel-Spalte, neue Position */
  onMove: (task: Task, toCol: string, position: number) => void
  className?: string
}

function Item({ task, project, subs }: { task: Task; project?: Project; subs?: Task[] }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id })
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.35 : 1 }}>
      <TaskRow task={task} project={project} subs={subs} handle={{ ...attributes, ...listeners } as never} />
    </div>
  )
}

function Column({ col, ids, byId, projects, subs }: { col: Col; ids: string[]; byId: Map<string, Task>; projects: Map<string, Project>; subs: Map<string, Task[]> }) {
  const { setNodeRef, isOver } = useDroppable({ id: 'col:' + col.id })
  return (
    <div className={clsx('flex min-h-0 flex-col', col.className)}>
      <div className="mb-2 shrink-0">{col.header}</div>
      <div ref={setNodeRef} className={clsx('min-h-24 flex-1 space-y-1.5 overflow-y-auto rounded-xl border border-dashed p-1.5 transition', isOver ? 'border-accent bg-accent-soft/50' : 'border-line/70')}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {ids.map((id) => { const t = byId.get(id); return t ? <Item key={id} task={t} project={t.project_id ? projects.get(t.project_id) : undefined} subs={subs.get(id)} /> : null })}
        </SortableContext>
        {!ids.length && <div className="grid h-20 place-items-center text-[13px] text-muted">{col.empty ?? 'Hierher ziehen'}</div>}
      </div>
    </div>
  )
}

export default function MultiList({ cols, projects, subs, onMove, className }: Props) {
  const byId = useMemo(() => new Map(cols.flatMap((c) => c.tasks).map((t) => [t.id, t])), [cols])
  const projMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects])
  const [items, setItems] = useState<Record<string, string[]>>({})
  const [active, setActive] = useState<string | null>(null)

  const sig = cols.map((c) => c.id + ':' + c.tasks.map((t) => t.id + t.position + t.status + t.title).join(',')).join('|')
  useEffect(() => { if (!active) setItems(Object.fromEntries(cols.map((c) => [c.id, c.tasks.map((t) => t.id)]))) }, [sig, active]) // eslint-disable-line react-hooks/exhaustive-deps

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const colOf = (id: string) => (id.startsWith('col:') ? id.slice(4) : Object.keys(items).find((k) => items[k].includes(id)))

  function onDragOver({ active: a, over }: DragOverEvent) {
    if (!over) return
    const from = colOf(String(a.id)), to = colOf(String(over.id))
    if (!from || !to || from === to) return
    setItems((cur) => {
      const target = cur[to]
      const overIdx = target.indexOf(String(over.id))
      const idx = overIdx >= 0 ? overIdx : target.length
      return { ...cur, [from]: cur[from].filter((i) => i !== a.id), [to]: [...target.slice(0, idx), String(a.id), ...target.slice(idx)] }
    })
  }
  function onDragEnd({ active: a, over }: DragEndEvent) {
    const id = String(a.id)
    setActive(null)
    if (!over) { setItems(Object.fromEntries(cols.map((c) => [c.id, c.tasks.map((t) => t.id)]))); return }
    const c = colOf(id)!
    let list = items[c]
    const oldI = list.indexOf(id), newI = list.indexOf(String(over.id))
    if (newI >= 0 && oldI !== newI) { list = arrayMove(list, oldI, newI); setItems({ ...items, [c]: list }) }
    const i = list.indexOf(id)
    const prev = list[i - 1] ? byId.get(list[i - 1])?.position : undefined
    const next = list[i + 1] ? byId.get(list[i + 1])?.position : undefined
    onMove(byId.get(id)!, c, between(prev, next))
  }

  const activeTask = active ? byId.get(active) : undefined
  return (
    <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={(e: DragStartEvent) => setActive(String(e.active.id))} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={() => setActive(null)}>
      <div className={className}>
        {cols.map((c) => <Column key={c.id} col={c} ids={items[c.id] ?? c.tasks.map((t) => t.id)} byId={byId} projects={projMap} subs={subs} />)}
      </div>
      <DragOverlay dropAnimation={{ duration: 150 }}>
        {activeTask && <TaskRow task={activeTask} project={activeTask.project_id ? projMap.get(activeTask.project_id) : undefined} subs={subs.get(activeTask.id)} dragging handle={{}} />}
      </DragOverlay>
    </DndContext>
  )
}
