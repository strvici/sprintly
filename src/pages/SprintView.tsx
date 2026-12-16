import { useMemo, useState } from 'react'
import { CheckCircle2, Clock, ListTodo, Play, Target, TriangleAlert, LayoutList, Columns3 } from 'lucide-react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { byPos, closeSprint, saveSprint, saveTask, setDone, sprintStats, useAll } from '../lib/data'
import { fmtRange } from '../lib/dates'
import { STATUSES } from '../lib/types'
import MultiList from '../components/MultiList'
import Modal from '../components/Modal'
import QuickAdd from '../components/QuickAdd'
import { daysLabel, Empty, PageHead, Progress } from '../components/bits'

function Stat({ icon: Icon, label, value, tone }: { icon: typeof Clock; label: string; value: string | number; tone?: string }) {
  return <div className="card p-3"><div className="flex items-center gap-1.5 text-[11px] text-muted"><Icon size={13} />{label}</div><div className={clsx('mt-1 text-xl font-semibold tracking-tight', tone)}>{value}</div></div>
}

export default function SprintView() {
  const { tasks, projects, subs, sprints, current } = useAll()
  const [selId, setSelId] = useState<string | null>(null)
  const [view, setView] = useState<'list' | 'board'>('list')
  const [closing, setClosing] = useState(false)
  const [target, setTarget] = useState('')
  const open = sprints.filter((s) => s.status !== 'closed')
  const sprint = open.find((s) => s.id === selId) ?? current
  const st = useMemo(() => (sprint ? sprintStats(sprint, tasks) : null), [sprint, tasks])
  const list = useMemo(() => (st ? [...st.tasks].sort(byPos) : []), [st])

  if (!sprint || !st) return (
    <div><PageHead title="Aktueller Sprint" />
      <Empty>Es läuft gerade kein Sprint. <Link to="/planung" className="font-medium text-accent">Sprint planen</Link></Empty></div>
  )
  const others = open.filter((s) => s.id !== sprint.id)

  return (
    <div>
      <PageHead title={sprint.name} sub={`${fmtRange(sprint.start_date, sprint.end_date)} · ${daysLabel(st.daysLeft)}`} actions={<>
        {open.length > 1 && <select className="input w-auto" value={sprint.id} onChange={(e) => setSelId(e.target.value)}>{open.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}
        {sprint.status === 'planned' && <button className="btn" onClick={() => void saveSprint({ ...sprint, status: 'active' })}><Play size={14} />Starten</button>}
        <button className="btn btn-primary" onClick={() => { setTarget(''); setClosing(true) }}><CheckCircle2 size={14} />Abschließen</button>
      </>} />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat icon={Target} label="Fortschritt" value={st.pct + '%'} tone="text-accent" />
        <Stat icon={CheckCircle2} label="Erledigt" value={st.done} tone="text-ok" />
        <Stat icon={ListTodo} label="Offen" value={st.open} />
        <Stat icon={Clock} label="Verbleibend" value={st.daysLeft >= 0 ? `${st.daysLeft + 1} Tage` : 'Vorbei'} />
        <Stat icon={TriangleAlert} label="Überfällig" value={st.overdue.length} tone={st.overdue.length ? 'text-danger' : undefined} />
      </div>
      <div className="mb-5"><Progress pct={st.pct} /></div>

      <div className="mb-3 flex items-center justify-between">
        <div className="flex rounded-lg border border-line p-0.5 text-[13px]">
          <button onClick={() => setView('list')} className={clsx('flex items-center gap-1.5 rounded-md px-3 py-1', view === 'list' ? 'bg-accent-soft font-medium text-accent' : 'text-muted')}><LayoutList size={14} />Liste</button>
          <button onClick={() => setView('board')} className={clsx('flex items-center gap-1.5 rounded-md px-3 py-1', view === 'board' ? 'bg-accent-soft font-medium text-accent' : 'text-muted')}><Columns3 size={14} />Board</button>
        </div>
      </div>

      {!list.length ? <Empty>Dieser Sprint ist leer. In der <Link to="/planung" className="font-medium text-accent">Sprint-Planung</Link> kannst du Aufgaben aus dem Backlog hineinziehen.</Empty> : view === 'list' ? (
        <MultiList cols={[{ id: sprint.id, header: null, tasks: list }]} projects={projects} subs={subs} onMove={(t, _c, pos) => void saveTask({ ...t, position: pos })} />
      ) : (
        <MultiList
          className="grid gap-4 md:grid-cols-3"
          cols={STATUSES.map((s) => ({ id: s.id, header: <div className="text-sm font-semibold">{s.label} <span className="text-muted">· {list.filter((t) => t.status === s.id).length}</span></div>, tasks: list.filter((t) => t.status === s.id), empty: '–' }))}
          projects={projects} subs={subs}
          onMove={async (t, col, pos) => {
            const status = col as typeof t.status
            if (status === t.status) return void saveTask({ ...t, position: pos })
            await saveTask({ ...t, position: pos })
            if (status === 'done') await setDone({ ...t, position: pos }, true)
            else await saveTask({ ...t, position: pos, status, completed_at: null })
          }}
        />
      )}
      <div className="mt-4"><QuickAdd defaults={{ sprint_id: sprint.id }} placeholder={`Aufgabe zu „${sprint.name}“ hinzufügen…`} /></div>

      {closing && (
        <Modal title={`„${sprint.name}“ abschließen`} onClose={() => setClosing(false)}>
          <p className="mb-3 text-[13.5px] text-muted">{st.done} von {st.total} Aufgaben erledigt. Was passiert mit den {st.open} offenen?</p>
          <label className="label">Offene Aufgaben verschieben nach</label>
          <select className="input mb-4" value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">Zurück ins Backlog</option>
            {others.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button className="btn btn-primary w-full" onClick={async () => { await closeSprint(sprint, target || null); setClosing(false); setSelId(null) }}>Sprint abschließen</button>
        </Modal>
      )}
    </div>
  )
}
