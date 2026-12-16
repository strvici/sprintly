import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { addDays } from 'date-fns'
import { byPos, isOverdue, useAll } from '../lib/data'
import { iso, today } from '../lib/dates'
import TaskRow from '../components/TaskRow'
import QuickAdd from '../components/QuickAdd'
import { Empty, PageHead, Section } from '../components/bits'

/** Alle offenen Aufgaben, die dich aktuell betreffen: im Sprint oder mit Fälligkeit. */
export default function MyTasks() {
  const { tasks, projects, subs, sprints } = useAll()
  const [q, setQ] = useState('')
  const [scope, setScope] = useState<'plan' | 'all'>('plan')
  const pm = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects])
  const activeSprints = new Set(sprints.filter((s) => s.status !== 'closed').map((s) => s.id))
  const td = today(), wk = iso(addDays(new Date(), 7))

  const g = useMemo(() => {
    const ql = q.toLowerCase()
    const l = tasks.filter((t) => t.status !== 'done' && (scope === 'all' || (t.sprint_id && activeSprints.has(t.sprint_id)) || t.due_date) && (!ql || (t.title + t.description + t.tags.join(' ')).toLowerCase().includes(ql))).sort(byPos)
    return {
      over: l.filter(isOverdue),
      today: l.filter((t) => t.due_date === td),
      week: l.filter((t) => t.due_date && t.due_date > td && t.due_date <= wk),
      later: l.filter((t) => t.due_date && t.due_date > wk),
      none: l.filter((t) => !t.due_date),
    }
  }, [tasks, q, scope]) // eslint-disable-line react-hooks/exhaustive-deps
  const row = (t: (typeof tasks)[number]) => <TaskRow key={t.id} task={t} project={t.project_id ? pm.get(t.project_id) : undefined} subs={subs.get(t.id)} />
  const total = Object.values(g).reduce((n, a) => n + a.length, 0)

  return (
    <div>
      <PageHead title="Meine Aufgaben" sub="Alles, was in einem Sprint liegt oder ein Fälligkeitsdatum hat" actions={
        <select className="input w-auto" value={scope} onChange={(e) => setScope(e.target.value as 'plan' | 'all')}><option value="plan">Geplant</option><option value="all">Alle offenen</option></select>} />
      <div className="mb-4 space-y-2"><QuickAdd /><div className="relative"><Search size={14} className="absolute left-3 top-3 text-muted" /><input className="input pl-8" placeholder="Suchen…" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
      {!total && <Empty>Nichts zu tun. Zeit für einen Kaffee ☕</Empty>}
      {g.over.length > 0 && <Section title="Überfällig" count={g.over.length} tone="danger">{g.over.map(row)}</Section>}
      {g.today.length > 0 && <Section title="Heute" count={g.today.length}>{g.today.map(row)}</Section>}
      {g.week.length > 0 && <Section title="Nächste 7 Tage" count={g.week.length}>{g.week.map(row)}</Section>}
      {g.later.length > 0 && <Section title="Später" count={g.later.length}>{g.later.map(row)}</Section>}
      {g.none.length > 0 && <Section title="Ohne Datum" count={g.none.length}>{g.none.map(row)}</Section>}
    </div>
  )
}
