import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useMemo } from 'react'
import { format } from 'date-fns'
import { de } from 'date-fns/locale'
import { byPos, isOverdue, sprintStats, useAll } from '../lib/data'
import { daysUntil, fmtRange, today } from '../lib/dates'
import TaskRow from '../components/TaskRow'
import QuickAdd from '../components/QuickAdd'
import { Empty, Progress, Section, SprintCard, daysLabel } from '../components/bits'
import { useUI } from '../lib/ui'

export default function Dashboard() {
  const { tasks, projects, subs, sprints, current } = useAll()
  const newTask = useUI((s) => s.newTask)
  const pm = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects])
  const td = today()
  const open = tasks.filter((t) => t.status !== 'done')
  const todayAll = tasks.filter((t) => t.due_date === td)
  const todayOpen = todayAll.filter((t) => t.status !== 'done').sort(byPos)
  const todayDone = todayAll.length - todayOpen.length
  const todayPct = todayAll.length ? Math.round((todayDone / todayAll.length) * 100) : 0
  const soon = open.filter((t) => t.due_date && t.due_date > td && daysUntil(t.due_date) <= 7).sort((a, b) => a.due_date!.localeCompare(b.due_date!))
  const overdue = open.filter(isOverdue).sort((a, b) => a.due_date!.localeCompare(b.due_date!))
  const upcoming = sprints.filter((s) => s.status === 'planned' && s.id !== current?.id && s.end_date >= td)
  const backlog = open.filter((t) => !t.sprint_id)
  const st = current ? sprintStats(current, tasks) : null
  const sprintOpen = st ? st.tasks.filter((t) => t.status !== 'done').sort(byPos) : []
  const row = (t: (typeof tasks)[number]) => <TaskRow key={t.id} task={t} project={t.project_id ? pm.get(t.project_id) : undefined} subs={subs.get(t.id)} />
  const hour = new Date().getHours()

  return (
    <div>
      <div className="mb-5">
        <h1 className="h-page">{hour < 11 ? 'Guten Morgen' : hour < 18 ? 'Hallo' : 'Guten Abend'}</h1>
        <p className="text-[13px] text-muted">{format(new Date(), 'EEEE, d. MMMM yyyy', { locale: de })}</p>
      </div>
      <div className="mb-6"><QuickAdd /></div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Aktueller Sprint</h2>
          {current && st ? (
            <>
              <Link to="/sprint" className="mb-3 block"><div className="card p-4 transition hover:border-accent/40">
                <div className="flex justify-between"><div><div className="font-semibold tracking-tight">{current.name}</div><div className="text-xs text-muted">{fmtRange(current.start_date, current.end_date)}</div></div><div className="text-xs text-muted">{daysLabel(st.daysLeft)}</div></div>
                <div className="mt-3"><Progress pct={st.pct} /></div>
                <div className="mt-2 flex justify-between text-xs text-muted"><span>{st.done} erledigt · {st.open} offen{st.overdue.length ? ` · ${st.overdue.length} überfällig` : ''}</span><span className="font-medium text-fg">{st.pct}%</span></div>
              </div></Link>
              <div className="mb-6 space-y-1.5">
                {sprintOpen.map(row)}
                {!sprintOpen.length && <Empty>{st.total ? 'Alle Aufgaben dieses Sprints sind erledigt. 🎉' : 'Der Sprint ist noch leer.'} <Link to="/planung" className="font-medium text-accent">Planung</Link></Empty>}
              </div>
            </>
          ) : <div className="mb-6"><Empty>Kein aktiver Sprint. <Link to="/planung" className="font-medium text-accent">Sprint planen</Link></Empty></div>}

          {upcoming.length > 0 && <section className="mb-6"><h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Kommende Sprints</h2><div className="grid gap-2 md:grid-cols-2">{upcoming.slice(0, 4).map((s) => <Link key={s.id} to="/planung" className="block"><SprintCard sprint={s} tasks={tasks} /></Link>)}</div></section>}
        </div>

        <div>
          <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Heute fällig</h2>
          <div className="card mb-3 p-4">
            <div className="flex items-end justify-between"><div className="text-2xl font-semibold tracking-tight">{todayDone}<span className="text-base text-muted"> / {todayAll.length}</span></div><span className="text-xs font-medium">{todayPct}%</span></div>
            <div className="mt-2"><Progress pct={todayPct} /></div>
            <div className="mt-1.5 text-xs text-muted">{todayOpen.length ? `${todayOpen.length} noch offen` : todayAll.length ? 'Alles erledigt' : 'Nichts fällig'}</div>
          </div>
          <div className="mb-6 space-y-1.5">{todayOpen.map(row)}</div>

          {overdue.length > 0 && <Section title="Überfällig" count={overdue.length} tone="danger">{overdue.map(row)}</Section>}
          {soon.length > 0 && <Section title="Bald fällig" count={soon.length}>{soon.map(row)}</Section>}

          <section className="mb-5">
            <div className="mb-2 flex items-center justify-between"><h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Backlog · {backlog.length}</h2><Link to="/backlog" className="text-xs text-accent">Alle</Link></div>
            <div className="space-y-1.5">{[...backlog].sort(byPos).slice(0, 5).map(row)}{!backlog.length && <Empty>Backlog leer</Empty>}</div>
          </section>
          <button className="btn w-full" onClick={() => newTask()}><Plus size={15} />Neue Aufgabe mit Details</button>
        </div>
      </div>
    </div>
  )
}
