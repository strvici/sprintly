import { memo, type HTMLAttributes, type ReactNode } from 'react'
import { Calendar, Check, GripVertical, ListChecks, Repeat } from 'lucide-react'
import clsx from 'clsx'
import { PRIORITIES, type Project, type Task } from '../lib/types'
import { isOverdue, setDone } from '../lib/data'
import { relativeDay } from '../lib/dates'
import { useUI } from '../lib/ui'

export const Checkbox = ({ done, onChange, size = 18 }: { done: boolean; onChange: () => void; size?: number }) => (
  <button
    aria-label={done ? 'Als offen markieren' : 'Als erledigt markieren'}
    onClick={(e) => { e.stopPropagation(); onChange() }}
    style={{ width: size, height: size }}
    className={clsx('grid shrink-0 place-items-center rounded-full border transition active:scale-90', done ? 'border-ok bg-ok text-white' : 'border-muted/60 hover:border-accent')}
  >
    {done && <Check size={size - 7} strokeWidth={3} />}
  </button>
)

export function PriorityDot({ p }: { p: Task['priority'] }) {
  const pr = PRIORITIES.find((x) => x.id === p)!
  if (p === 'medium') return null
  return <span className="chip" style={{ background: pr.color + '22', color: pr.color }}>{pr.label}</span>
}

interface Props {
  task: Task
  project?: Project
  subs?: Task[]
  handle?: HTMLAttributes<HTMLButtonElement>
  extra?: ReactNode
  dragging?: boolean
}
function Row({ task, project, subs, handle, extra, dragging }: Props) {
  const open = useUI((s) => s.openTask)
  const done = task.status === 'done'
  const over = isOverdue(task)
  const subDone = subs?.filter((s) => s.status === 'done').length ?? 0
  return (
    <div
      onClick={() => open(task.id)}
      className={clsx('group flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-2 transition hover:border-accent/40', dragging && 'shadow-xl ring-2 ring-accent/40')}
    >
      {handle && (
        <button {...handle} onClick={(e) => e.stopPropagation()} aria-label="Verschieben" className="-ml-1 shrink-0 cursor-grab touch-none rounded p-1 text-muted/60 hover:text-fg active:cursor-grabbing">
          <GripVertical size={16} />
        </button>
      )}
      <Checkbox done={done} onChange={() => void setDone(task, !done)} />
      <div className="min-w-0 flex-1">
        <div className={clsx('truncate text-[14px]', done && 'text-muted line-through')}>{task.title}</div>
        {(project || task.due_date || subs?.length || task.tags.length > 0 || task.recurrence) && (
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] text-muted">
            {project && <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: project.color }} />{project.name}</span>}
            {task.due_date && (
              <span className={clsx('flex items-center gap-1', over && 'font-medium text-danger')}>
                <Calendar size={11} />{relativeDay(task.due_date)}{task.due_time && ` · ${task.due_time}`}
              </span>
            )}
            {task.recurrence && <Repeat size={11} />}
            {!!subs?.length && <span className="flex items-center gap-1"><ListChecks size={11} />{subDone}/{subs.length}</span>}
            {task.tags.map((t) => <span key={t} className="text-accent">#{t}</span>)}
          </div>
        )}
      </div>
      {extra}
      <PriorityDot p={task.priority} />
    </div>
  )
}
export default memo(Row)
