import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { DndContext, DragOverlay, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { addDays, addMonths, addWeeks, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from 'date-fns'
import { de } from 'date-fns/locale'
import clsx from 'clsx'
import { isOverdue, saveTask, useAll } from '../lib/data'
import { iso, today } from '../lib/dates'
import { useUI } from '../lib/ui'
import type { Sprint, Task } from '../lib/types'
import { PageHead } from '../components/bits'
import { PRIORITIES } from '../lib/types'

const SPRINT_COLORS = ['#5b5bd6', '#12a594', '#d6409f', '#f76b15', '#0090ff']

function Chip({ t, color }: { t: Task; color?: string }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: t.id })
  const open = useUI((s) => s.openTask)
  const pr = PRIORITIES.find((p) => p.id === t.priority)!
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} onClick={(e) => { e.stopPropagation(); open(t.id) }}
      className={clsx('flex cursor-pointer touch-none items-center gap-1 truncate rounded-md border-l-2 bg-hover px-1.5 py-0.5 text-[11.5px] leading-tight', isDragging && 'opacity-30', t.status === 'done' && 'text-muted line-through', isOverdue(t) && 'bg-danger/10 text-danger')}
      style={{ borderLeftColor: color ?? pr.color }}>
      {t.due_time && <span className="shrink-0 text-muted">{t.due_time}</span>}<span className="truncate">{t.title}</span>
    </div>
  )
}

function Day({ day, tasks, sprints, tall, dim, onAdd, onFocus }: { day: Date; tasks: Task[]; sprints: Sprint[]; tall?: boolean; dim?: boolean; onAdd: () => void; onFocus?: () => void }) {
  const id = iso(day)
  const { setNodeRef, isOver } = useDroppable({ id: 'day:' + id })
  const isToday = id === today()
  const sp = sprints.filter((s) => s.start_date <= id && s.end_date >= id)
  return (
    <div ref={setNodeRef} className={clsx('group relative flex flex-col gap-1 border-line p-1 transition', tall ? 'min-h-40' : 'min-h-24', isOver && 'bg-accent-soft', dim && 'bg-hover/40')}>
      {sp.map((s) => { const c = SPRINT_COLORS[Math.max(0, s.id.charCodeAt(0)) % SPRINT_COLORS.length]; return <div key={s.id} className="-mx-1 -mt-1 h-3.5 truncate px-1.5 text-[9.5px] font-medium leading-[14px] text-white" style={{ background: c + (s.status === 'closed' ? '88' : '') }}>{s.start_date === id || day.getDay() === 1 ? s.name : ' '}</div> })}
      <div className="flex items-center justify-between px-0.5">
        <button onClick={onFocus} className={clsx('grid h-6 min-w-6 place-items-center rounded-full px-1 text-[12px]', isToday ? 'bg-accent font-semibold text-white' : dim ? 'text-muted/60' : 'text-fg/80 hover:bg-hover')}>{format(day, tall ? 'EEE d' : 'd', { locale: de })}</button>
        <button onClick={onAdd} aria-label="Aufgabe hinzufügen" className="rounded p-0.5 text-muted opacity-0 hover:bg-hover group-hover:opacity-100 max-md:hidden"><Plus size={13} /></button>
      </div>
      <div className="space-y-0.5">{tasks.map((t) => <Chip key={t.id} t={t} />)}</div>
    </div>
  )
}

export default function CalendarPage() {
  const { tasks, sprints } = useAll()
  const { newTask } = useUI()
  const [view, setView] = useState<'month' | 'week' | 'day'>('month')
  const [cur, setCur] = useState(new Date())
  const [drag, setDrag] = useState<Task | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }))

  const days = useMemo(() => {
    if (view === 'day') return [cur]
    const a = view === 'week' ? startOfWeek(cur, { weekStartsOn: 1 }) : startOfWeek(startOfMonth(cur), { weekStartsOn: 1 })
    const b = view === 'week' ? endOfWeek(cur, { weekStartsOn: 1 }) : endOfWeek(endOfMonth(cur), { weekStartsOn: 1 })
    return eachDayOfInterval({ start: a, end: b })
  }, [view, cur])
  const byDay = useMemo(() => {
    const m = new Map<string, Task[]>()
    for (const t of tasks) if (t.due_date) m.set(t.due_date, [...(m.get(t.due_date) ?? []), t])
    for (const l of m.values()) l.sort((a, b) => (a.due_time ?? '99').localeCompare(b.due_time ?? '99'))
    return m
  }, [tasks])
  const step = (n: number) => setCur((c) => (view === 'month' ? addMonths(c, n) : view === 'week' ? addWeeks(c, n) : addDays(c, n)))
  const title = view === 'month' ? format(cur, 'MMMM yyyy', { locale: de }) : view === 'week' ? `KW ${format(cur, 'w', { locale: de })} · ${format(cur, 'MMMM yyyy', { locale: de })}` : format(cur, 'EEEE, d. MMMM yyyy', { locale: de })

  function onEnd(e: DragEndEvent) {
    setDrag(null)
    const t = tasks.find((x) => x.id === e.active.id)
    const over = e.over ? String(e.over.id) : ''
    if (t && over.startsWith('day:') && t.due_date !== over.slice(4)) void saveTask({ ...t, due_date: over.slice(4) })
  }

  return (
    <div>
      <PageHead title="Kalender" sub={<span className="capitalize">{title}</span>} actions={<>
        <div className="flex rounded-lg border border-line p-0.5 text-[13px]">{(['month', 'week', 'day'] as const).map((v) => <button key={v} onClick={() => setView(v)} className={clsx('rounded-md px-3 py-1', view === v ? 'bg-accent-soft font-medium text-accent' : 'text-muted')}>{{ month: 'Monat', week: 'Woche', day: 'Tag' }[v]}</button>)}</div>
        <div className="flex items-center gap-1"><button className="btn h-9 w-9 p-0" onClick={() => step(-1)} aria-label="Zurück"><ChevronLeft size={16} /></button><button className="btn" onClick={() => setCur(new Date())}>Heute</button><button className="btn h-9 w-9 p-0" onClick={() => step(1)} aria-label="Weiter"><ChevronRight size={16} /></button></div>
      </>} />
      <DndContext sensors={sensors} onDragStart={(e) => setDrag(tasks.find((t) => t.id === e.active.id) ?? null)} onDragEnd={onEnd} onDragCancel={() => setDrag(null)}>
        {view === 'month' && <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-medium uppercase tracking-wide text-muted">{['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((d) => <div key={d}>{d}</div>)}</div>}
        <div className={clsx('card overflow-hidden', view === 'day' ? '' : view === 'week' ? 'grid grid-cols-1 divide-y divide-line md:grid-cols-7 md:divide-x md:divide-y-0' : 'grid grid-cols-7 divide-x divide-y divide-line [&>*:nth-child(-n+7)]:border-t-0')}>
          {days.map((d) => (
            <Day key={iso(d)} day={d} tall={view !== 'month'} dim={view === 'month' && !isSameMonth(d, cur)} tasks={byDay.get(iso(d)) ?? []} sprints={sprints}
              onAdd={() => newTask({ due_date: iso(d) })} onFocus={() => { setCur(d); setView('day') }} />
          ))}
        </div>
        <DragOverlay>{drag && <div className="rounded-md bg-surface px-2 py-1 text-xs shadow-xl ring-2 ring-accent/40">{drag.title}</div>}</DragOverlay>
      </DndContext>
      {view === 'day' && <button className="btn mt-3" onClick={() => newTask({ due_date: iso(cur) })}><Plus size={14} />Aufgabe für diesen Tag</button>}
      <p className="mt-3 text-xs text-muted">Aufgaben per Ziehen auf einen anderen Tag verschieben. Farbige Balken zeigen Sprint-Zeiträume. Mobil: Zum Ziehen kurz gedrückt halten.</p>
    </div>
  )
}
