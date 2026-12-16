import { useEffect, useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import clsx from 'clsx'
import { byPos, createSprint, deleteSprint, presetEnd, saveSprint, saveTask, setDone, sprintStats, useAll } from '../lib/data'
import { fmtRange, today } from '../lib/dates'
import MultiList from '../components/MultiList'
import Modal from '../components/Modal'
import { Empty, PageHead, Progress, SprintCard } from '../components/bits'
import QuickAdd from '../components/QuickAdd'
import { useUI } from '../lib/ui'

function NewSprint({ onClose, onCreated, count }: { onClose: () => void; onCreated: (id: string) => void; count: number }) {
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
        <button className="btn btn-primary w-full" disabled={!name.trim() || end < start} onClick={async () => { const s = await createSprint(name.trim(), start, end); onCreated(s.id); onClose() }}>Sprint erstellen</button>
      </div>
    </Modal>
  )
}

export default function Planning() {
  const { tasks, projects, subs, sprints, current } = useAll()
  const { openTask } = useUI()
  const open = sprints.filter((s) => s.status !== 'closed')
  const closed = sprints.filter((s) => s.status === 'closed').reverse()
  const [sel, setSel] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [tab, setTab] = useState<'plan' | 'past'>('plan')
  const [pastOpen, setPastOpen] = useState<string | null>(null)
  const selected = open.find((s) => s.id === sel) ?? (open.find((s) => s.id === current?.id) ?? open[0]) ?? null
  useEffect(() => { if (sel && !open.find((s) => s.id === sel)) setSel(null) }, [sel, open])

  const backlog = useMemo(() => tasks.filter((t) => !t.sprint_id && t.status !== 'done').sort(byPos), [tasks])
  const inSprint = useMemo(() => (selected ? tasks.filter((t) => t.sprint_id === selected.id).sort(byPos) : []), [tasks, selected])
  const st = selected ? sprintStats(selected, tasks) : null

  return (
    <div>
      <PageHead title="Sprint-Planung" sub="Ziehe Aufgaben aus dem Backlog in einen Sprint – und jederzeit wieder zurück." actions={<>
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
      ) : !open.length ? (
        <Empty>Noch kein Sprint geplant. <button className="font-medium text-accent" onClick={() => setCreating(true)}>Ersten Sprint erstellen</button></Empty>
      ) : (
        <>
          <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
            {open.map((s) => (
              <button key={s.id} onClick={() => setSel(s.id)} className={clsx('shrink-0 rounded-lg border px-3 py-1.5 text-left text-[13px] transition', selected?.id === s.id ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:bg-hover')}>
                <div className="font-medium">{s.name}{s.status === 'active' && <span className="ml-1.5 text-[10px] text-ok">● aktiv</span>}</div>
                <div className="text-[11px] text-muted">{fmtRange(s.start_date, s.end_date)}</div>
              </button>
            ))}
          </div>
          {selected && st && (
            <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-4 py-2.5 text-[13px]">
              <input className="min-w-0 bg-transparent font-semibold outline-none" value={selected.name} onChange={(e) => void saveSprint({ ...selected, name: e.target.value })} />
              <input type="date" className="bg-transparent text-muted outline-none" value={selected.start_date} onChange={(e) => void saveSprint({ ...selected, start_date: e.target.value })} />
              <span className="text-muted">–</span>
              <input type="date" className="bg-transparent text-muted outline-none" value={selected.end_date} min={selected.start_date} onChange={(e) => void saveSprint({ ...selected, end_date: e.target.value })} />
              <div className="flex min-w-32 flex-1 items-center gap-2"><Progress pct={st.pct} /><span className="text-xs text-muted">{st.done}/{st.total}</span></div>
              <button className="text-muted hover:text-danger" title="Sprint löschen" onClick={() => confirm(`„${selected.name}“ löschen? Offene Aufgaben gehen zurück ins Backlog.`) && void deleteSprint(selected)}><Trash2 size={15} /></button>
            </div>
          )}
          <MultiList
            className="grid gap-4 md:grid-cols-2 md:[&>*]:max-h-[calc(100dvh-14rem)]"
            cols={[
              { id: 'backlog', header: <div className="text-sm font-semibold">Backlog <span className="text-muted">· {backlog.length}</span></div>, tasks: backlog, empty: 'Backlog ist leer' },
              ...(selected ? [{ id: selected.id, header: <div className="text-sm font-semibold">{selected.name} <span className="text-muted">· {inSprint.length}</span></div>, tasks: inSprint, empty: 'Ziehe Aufgaben aus dem Backlog hierher' }] : []),
            ]}
            projects={projects} subs={subs}
            onMove={async (t, col, pos) => {
              const sprint_id = col === 'backlog' ? null : col
              // Erledigte Aufgaben, die zurück ins Backlog wandern, werden wieder geöffnet
              if (col === 'backlog' && t.status === 'done') await setDone(t, false)
              await saveTask({ ...t, sprint_id, position: pos, status: col === 'backlog' && t.status === 'done' ? 'todo' : t.status })
            }}
          />
          <div className="mt-3"><QuickAdd placeholder={`Neue Aufgabe direkt in „${selected?.name ?? 'Backlog'}“…`} defaults={{ sprint_id: selected?.id ?? null }} /></div>
        </>
      )}
      {creating && <NewSprint count={sprints.length} onClose={() => setCreating(false)} onCreated={(id) => { setSel(id); setTab('plan') }} />}
    </div>
  )
}
