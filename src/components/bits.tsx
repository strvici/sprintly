import type { ReactNode } from 'react'
import type { Sprint } from '../lib/types'
import { fmtRange } from '../lib/dates'
import { sprintStats } from '../lib/data'
import type { Task } from '../lib/types'

export const Progress = ({ pct }: { pct: number }) => (
  <div className="h-1.5 w-full overflow-hidden rounded-full bg-hover"><div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: pct + '%' }} /></div>
)
export const PageHead = ({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="h-page">{title}</h1>{sub && <div className="mt-0.5 text-[13px] text-muted">{sub}</div>}</div>
    <div className="flex items-center gap-2">{actions}</div>
  </div>
)
export const Empty = ({ children }: { children: ReactNode }) => <div className="rounded-xl border border-dashed border-line p-6 text-center text-[13px] text-muted">{children}</div>
export const Section = ({ title, count, children, tone }: { title: string; count?: number; children: ReactNode; tone?: 'danger' }) => (
  <section className="mb-6">
    <h2 className={'mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider ' + (tone === 'danger' ? 'text-danger' : 'text-muted')}>{title}{count !== undefined && <span className="rounded bg-hover px-1.5 py-px text-[10px]">{count}</span>}</h2>
    <div className="space-y-1.5">{children}</div>
  </section>
)

export function daysLabel(left: number, closed = false) {
  if (closed) return 'Abgeschlossen'
  if (left > 1) return `Noch ${left} Tage`
  if (left === 1) return 'Noch 1 Tag'
  if (left === 0) return 'Endet heute'
  return `Seit ${-left} ${left === -1 ? 'Tag' : 'Tagen'} beendet`
}

export function SprintCard({ sprint, tasks, onClick }: { sprint: Sprint; tasks: Task[]; onClick?: () => void }) {
  const st = sprintStats(sprint, tasks)
  return (
    <div onClick={onClick} className={'card p-4 ' + (onClick ? 'cursor-pointer transition hover:border-accent/40' : '')}>
      <div className="flex items-start justify-between gap-2">
        <div><div className="font-semibold tracking-tight">{sprint.name}</div><div className="text-xs text-muted">{fmtRange(sprint.start_date, sprint.end_date)}</div></div>
        <div className="text-right text-xs text-muted">{daysLabel(st.daysLeft, sprint.status === 'closed')}</div>
      </div>
      <div className="mt-3"><Progress pct={st.pct} /></div>
      <div className="mt-2 flex justify-between text-xs text-muted"><span>{st.done} von {st.total} erledigt</span><span className="font-medium text-fg">{st.pct}%</span></div>
    </div>
  )
}
