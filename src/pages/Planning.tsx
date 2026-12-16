import { useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import clsx from 'clsx'
import { byPos, createSprint, deleteSprint, presetEnd, saveSprint, saveTask, sprintStats, useAll } from '../lib/data'
import { today } from '../lib/dates'
import MultiList from '../components/MultiList'
import Modal from '../components/Modal'
import { Empty, PageHead, Progress, SprintCard } from '../components/bits'
import QuickAdd from '../components/QuickAdd'
import { useUI } from '../lib/ui'

function NewSprint({ onClose, onCreated, count }: { onClose: () => void; onCreated: () => void; count: number }) {
  const [name, setName] = useState(`Sprint ${count + 1}`)
  const [start, setStart] = useState(today())
  const [end, setEnd] = useState(presetEnd(start, '1w'))
  return (
    <Modal title="Neuer Sprint" onClose={onClose}>
      <div className="space-y-3">
        <div><label className="label">Name</label><input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Start</label><input type="date" className="input" value={start} onChange={(e) => setStart(e.target.value)} /></div>
          <div><label className="label">Ende</label><input type="date" className="input" value={end} min={start} onChange={(e) => setEnd(e.target.value)} /></div>
        </div>
        <div className="flex gap-2">
          {([['1w', '1 Woche'], ['2w', '2 Wochen'], ['1m', '1 Monat']] as const).map(([k, l]) => <button key={k} className="btn flex-1" onClick={() => setEnd(presetEnd(start, k))}>{l}</button>)}
        </div>
        <button className="btn btn-primary w-full" disabled={!name.trim() || end < start} onClick={async () => { await createSprint(name.trim(), start, end); onCreated(); onClose() }}>Sprint erstellen</button>
      </div>
    </Modal>
  )
}

export default function Planning() {
  const { tasks, projects, subs, sprints } = useAll()
  const { openTask } = useUI()
  const open = sprints.filter((s) => s.status !== 'closed')
  const closed = sprints.filter((s) => s.status === 'closed').reverse()
  const [creating, setCreating] = useState(false)
  const [tab, setTab] = useState<'plan' | 'past'>('plan')
  const [pastOpen, setPastOpen] = useState<string | null>(null)

  const backlog = useMemo(() => tasks.filter((t) => !t.sprint_id && t.status !== 'done').sort(byPos), [tasks])

  return (
    <div>
      <PageHead title="Sprint-Planung" sub="Sprints oben, Backlog unten – Aufgaben per Ziehen verschieben." actions={<>
        <div className="flex rounded-lg border border-line p-0.5 text-[13px]">
          {(['plan', 'past'] as const).map((k) => <button key={k} onClick={() => setTab(k)} className={clsx('rounded-md px-3 py-1', tab === k ? 'bg-accent-soft font-medium text-accent' : 'text-muted')}>{k === 'plan' ? 'Planen' : `Vergangene (${closed.length})`}</button>)}
        </div>
        <button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={15} />Neuer Sprint</button>
      </>} />

      {tab === 'past' ? (
        !closed.length ? <Empty>Noch keine abgeschlossenen Sprints.</Empty> : (
          <div className="space-y-3">{closed.map((s) => {
            const done = tasks.filter((t) => t.sprint_id === s.id)
            return (
              <div key={s.id}>
                <SprintCard sprint={s} tasks={tasks} onClick={() => setPastOpen(pastOpen === s.id ? null : s.id)} />
                {pastOpen === s.id && (
                  <div className="card anim-pop mt-1.5 space-y-3 p-4 text-[13.5px]">
                    <div><div className="label">Erledigt ({done.length})</div>{done.length ? done.map((t) => <div key={t.id} className="cursor-pointer py-0.5 hover:text-accent" onClick={() => openTask(t.id)}>✓ {t.title}</div>) : <span className="text-muted">–</span>}</div>
                    <div><div className="label">Nicht erledigt ({s.report?.open.length ?? 0})</div>{s.report?.open.length ? s.report.open.map((t) => <div key={t.id} className="py-0.5 text-muted">○ {t.title}</div>) : <span className="text-muted">–</span>}</div>
                  </div>
                )}
              </div>
            )
          })}</div>
        )
      ) : (
        <>
          <MultiList
            className="space-y-6"
            cols={[
              ...open.map((s) => {
                const st = sprintStats(s, tasks)
                return {
                  id: s.id, tasks: tasks.filter((t) => t.sprint_id === s.id).sort(byPos), empty: 'Ziehe Aufgaben aus dem Backlog hierher',
                  header: (
                    <div className="rounded-xl border border-line bg-surface px-4 py-2.5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                        <input className="min-w-0 bg-transparent text-[15px] font-semibold outline-none" value={s.name} onChange={(e) => void saveSprint({ ...s, name: e.target.value })} />
                        {s.status === 'active' ? <span className="chip bg-ok/15 text-ok">Aktiv</span> : <span className="chip bg-hover text-muted">Geplant</span>}
                        <input type="date" className="bg-transparent text-muted outline-none" value={s.start_date} onChange={(e) => void saveSprint({ ...s, start_date: e.target.value })} />
                        <span className="text-muted">–</span>
                        <input type="date" className="bg-transparent text-muted outline-none" value={s.end_date} min={s.start_date} onChange={(e) => void saveSprint({ ...s, end_date: e.target.value })} />
                        <span className="text-xs text-muted">{st.total} Aufgaben · {st.done} erledigt</span>
                        <div className="ml-auto flex items-center gap-2">
                          {s.status === 'planned' && <button className="btn h-7 px-2.5 text-xs" onClick={() => void saveSprint({ ...s, status: 'active' })}>Sprint starten</button>}
                          <button className="text-muted hover:text-danger" title="Sprint löschen" onClick={() => confirm(`„${s.name}“ löschen? Offene Aufgaben gehen zurück ins Backlog.`) && void deleteSprint(s)}><Trash2 size={15} /></button>
                        </div>
                      </div>
                      <div className="mt-2"><Progress pct={st.pct} /></div>
                    </div>
                  ),
                }
              }),
              { id: 'backlog', header: <div className="rounded-xl border border-line bg-surface px-4 py-2.5 text-[15px] font-semibold">Backlog <span className="font-normal text-muted">· {backlog.length} Aufgaben</span></div>, tasks: backlog, empty: 'Backlog ist leer' },
            ]}
            projects={projects} subs={subs}
            onMove={async (t, col, pos) => {
              const sprint_id = col === 'backlog' ? null : col
              // Erledigte Aufgaben, die zurück ins Backlog wandern, werden wieder geöffnet
              const reopen = col === 'backlog' && t.status === 'done'
              await saveTask({ ...t, sprint_id, position: pos, status: reopen ? 'todo' : t.status, completed_at: reopen ? null : t.completed_at })
            }}
          />
          <div className="mt-4"><QuickAdd placeholder="Neue Aufgabe im Backlog…" /></div>
        </>
      )}
      {creating && <NewSprint count={sprints.length} onClose={() => setCreating(false)} onCreated={() => setTab('plan')} />}
    </div>
  )
}
