import { useState } from 'react'
import { ArchiveRestore, Archive as ArchiveIcon, Undo2 } from 'lucide-react'
import clsx from 'clsx'
import { archiveTask, restoreTask, useAll } from '../lib/data'
import { fmt } from '../lib/dates'
import TaskRow from '../components/TaskRow'
import { Empty, PageHead } from '../components/bits'
import type { Task } from '../lib/types'

export default function Archive() {
  const { all, trash, projects, subs } = useAll()
  const [tab, setTab] = useState<'history' | 'archive' | 'trash'>('history')
  const pm = new Map(projects.map((p) => [p.id, p]))
  const done = all.filter((t) => t.status === 'done' && !t.archived_at && !t.parent_id).sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''))
  const archived = all.filter((t) => t.archived_at && !t.parent_id).sort((a, b) => (b.archived_at ?? '').localeCompare(a.archived_at ?? ''))
  const groups = new Map<string, Task[]>()
  for (const t of done) { const k = (t.completed_at ?? t.updated_at).slice(0, 10); groups.set(k, [...(groups.get(k) ?? []), t]) }
  const row = (t: Task, extra?: React.ReactNode) => <TaskRow key={t.id} task={t} project={t.project_id ? pm.get(t.project_id) : undefined} subs={subs.get(t.id)} extra={extra} />

  return (
    <div>
      <PageHead title="Archiv" sub="Verlauf erledigter Aufgaben, Archiv und Papierkorb" actions={
        <div className="flex rounded-lg border border-line p-0.5 text-[13px]">
          {([['history', `Verlauf (${done.length})`], ['archive', `Archiv (${archived.length})`], ['trash', `Papierkorb (${trash.length})`]] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={clsx('rounded-md px-3 py-1', tab === k ? 'bg-accent-soft font-medium text-accent' : 'text-muted')}>{l}</button>)}
        </div>} />
      {tab === 'history' && (!done.length ? <Empty>Noch nichts erledigt.</Empty> : <>
        <button className="btn mb-4" onClick={() => confirm(`${done.length} erledigte Aufgaben archivieren?`) && done.forEach((t) => void archiveTask(t))}><ArchiveIcon size={14} />Alle archivieren</button>
        {[...groups.entries()].map(([d, ts]) => <section key={d} className="mb-5"><h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">{fmt(d, 'EEEE, d. MMMM')} · {ts.length}</h2><div className="space-y-1.5">{ts.map((t) => row(t))}</div></section>)}
      </>)}
      {tab === 'archive' && (!archived.length ? <Empty>Das Archiv ist leer.</Empty> : <div className="space-y-1.5">{archived.map((t) => row(t, <button className="btn btn-ghost h-7 px-2" title="Wiederherstellen" onClick={(e) => { e.stopPropagation(); void archiveTask(t, false) }}><ArchiveRestore size={14} /></button>))}</div>)}
      {tab === 'trash' && (!trash.length ? <Empty>Der Papierkorb ist leer.</Empty> : <div className="space-y-1.5">{trash.map((t) => row(t, <button className="btn btn-ghost h-7 px-2" title="Wiederherstellen" onClick={(e) => { e.stopPropagation(); void restoreTask(t) }}><Undo2 size={14} /></button>))}</div>)}
    </div>
  )
}
