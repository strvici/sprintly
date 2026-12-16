import { useEffect, useMemo, useState } from 'react'
import { Copy, Plus, Trash2, X, Archive as ArchiveIcon, Repeat } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db'
import { useUI } from '../lib/ui'
import { archiveTask, createTask, duplicateTask, lastPos, saveTask, setDone, trashTask, useAll } from '../lib/data'
import { PRIORITIES, RECURRENCES, STATUSES, type Task } from '../lib/types'
import { Checkbox } from './TaskRow'
import { fmt } from '../lib/dates'
import clsx from 'clsx'

export default function TaskEditor() {
  const { editor, closeEditor } = useUI()
  const { projects, sprints } = useAll()
  const existing = useLiveQuery(() => (editor?.id ? db.tasks.get(editor.id) : undefined), [editor?.id])
  const subs = useLiveQuery(() => (editor?.id ? db.tasks.where('parent_id').equals(editor.id).toArray() : []), [editor?.id]) ?? []
  const [draft, setDraft] = useState<Partial<Task> | null>(null)
  const [tagInput, setTagInput] = useState('')
  const [subInput, setSubInput] = useState('')

  // Entwurf initialisieren
  useEffect(() => {
    if (!editor) return
    if (draft) return // nur einmal initialisieren, sonst wird jede Eingabe überschrieben
    if (editor.id === null) setDraft({ title: '', description: '', priority: 'medium', status: 'todo', tags: [], recurrence: null, ...editor.defaults })
    else if (existing) setDraft(existing)
  }, [editor, existing, draft])

  const isNew = editor?.id === null
  const liveSubs = useMemo(() => subs.filter((s) => !s.deleted_at).sort((a, b) => a.position - b.position), [subs])
  if (!editor || !draft) return null
  const set = <K extends keyof Task>(k: K, v: Task[K]) => setDraft((d) => ({ ...d, [k]: v }))

  async function save() {
    if (!draft!.title?.trim()) { closeEditor(); return }
    if (isNew) await createTask({ ...(draft as Task), title: draft!.title.trim() })
    else if (existing) {
      const changed = { ...existing, ...draft, title: draft!.title.trim() } as Task
      // Statuswechsel auf "erledigt" läuft über setDone (Zeitstempel, Wiederholungen)
      const wasDone = existing.status === 'done', nowDone = changed.status === 'done'
      if (wasDone === nowDone) await saveTask({ ...changed, completed_at: existing.completed_at })
      else if (nowDone) { await saveTask({ ...changed, status: existing.status }); await setDone({ ...changed, status: existing.status }, true) }
      else await saveTask({ ...changed, completed_at: null })
    }
    closeEditor()
  }
  async function addSub() {
    if (!subInput.trim()) return
    const parent = existing ?? (await createTask({ ...(draft as Task), title: draft!.title?.trim() || 'Neue Aufgabe' }))
    await createTask({ title: subInput.trim(), parent_id: parent.id, position: (await lastPos('tasks')) })
    setSubInput('')
    if (!existing) useUI.setState({ editor: { id: parent.id } })
  }
  function addTag() {
    const t = tagInput.trim().replace(/^#/, '')
    if (t && !(draft!.tags ?? []).includes(t)) set('tags', [...(draft!.tags ?? []), t])
    setTagInput('')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center" onKeyDown={(e) => e.key === 'Escape' && void save()}>
      <div className="anim-fade absolute inset-0 bg-black/40" onClick={() => void save()} />
      <div className="anim-pop safe-b relative flex max-h-[92dvh] w-full flex-col rounded-t-2xl border border-line bg-surface shadow-2xl md:max-w-xl md:rounded-2xl">
        <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
          {!isNew && existing && <Checkbox done={existing.status === 'done'} onChange={() => { void setDone(existing, existing.status !== 'done'); set('status', existing.status === 'done' ? 'todo' : 'done') }} size={20} />}
          <span className="text-xs text-muted">{isNew ? 'Neue Aufgabe' : existing ? `Erstellt ${fmt(existing.created_at.slice(0, 10), 'd. MMM yyyy')}` : ''}</span>
          <button className="btn btn-ghost ml-auto h-8 w-8 p-0" onClick={() => void save()} aria-label="Schließen"><X size={18} /></button>
        </div>

        <div className="space-y-4 overflow-y-auto p-4">
          <input autoFocus={isNew} className="w-full bg-transparent text-lg font-semibold tracking-tight outline-none placeholder:text-muted/60" placeholder="Titel" value={draft.title ?? ''} onChange={(e) => set('title', e.target.value)} />
          <textarea className="input min-h-20 text-[13.5px]" rows={3} placeholder="Beschreibung und Notizen…" value={draft.description ?? ''} onChange={(e) => set('description', e.target.value)} />

          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Priorität</label>
              <div className="flex gap-1">{PRIORITIES.slice().reverse().map((p) => (
                <button key={p.id} title={p.label} onClick={() => set('priority', p.id)} className={clsx('h-9 flex-1 rounded-lg border text-[11px] font-medium transition', draft.priority === p.id ? 'border-transparent text-white' : 'border-line text-muted hover:bg-hover')} style={draft.priority === p.id ? { background: p.color } : undefined}>{p.label}</button>
              ))}</div></div>
            <div><label className="label">Status</label>
              <select className="input" value={draft.status} onChange={(e) => set('status', e.target.value as Task['status'])}>{STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></div>
            <div><label className="label">Fällig am</label><input type="date" className="input" value={draft.due_date ?? ''} onChange={(e) => set('due_date', e.target.value || null)} /></div>
            <div><label className="label">Uhrzeit</label><input type="time" className="input" value={draft.due_time ?? ''} onChange={(e) => set('due_time', e.target.value || null)} /></div>
            <div><label className="label">Projekt</label>
              <select className="input" value={draft.project_id ?? ''} onChange={(e) => set('project_id', e.target.value || null)}><option value="">Kein Projekt</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
            <div><label className="label">Sprint</label>
              <select className="input" value={draft.sprint_id ?? ''} onChange={(e) => set('sprint_id', e.target.value || null)}><option value="">Backlog</option>{sprints.filter((s) => s.status !== 'closed' || s.id === draft.sprint_id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
            <div className="col-span-2"><label className="label flex items-center gap-1"><Repeat size={11} />Wiederholen</label>
              <select className="input" value={draft.recurrence ?? ''} onChange={(e) => set('recurrence', e.target.value || null)}>{RECURRENCES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select></div>
          </div>

          <div><label className="label">Tags</label>
            <div className="flex flex-wrap items-center gap-1.5">
              {(draft.tags ?? []).map((t) => <button key={t} onClick={() => set('tags', (draft.tags ?? []).filter((x) => x !== t))} className="chip bg-accent-soft text-accent">#{t}<X size={10} /></button>)}
              <input className="h-7 min-w-24 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted/60" placeholder="Tag hinzufügen…" value={tagInput} onChange={(e) => setTagInput(e.target.value)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ',') && (e.preventDefault(), addTag())} onBlur={addTag} />
            </div></div>

          <div><label className="label">Unteraufgaben / Checkliste {liveSubs.length > 0 && `(${liveSubs.filter((s) => s.status === 'done').length}/${liveSubs.length})`}</label>
            <div className="space-y-1">
              {liveSubs.map((s) => (
                <div key={s.id} className="group flex items-center gap-2 rounded-md px-1 py-1 hover:bg-hover">
                  <Checkbox done={s.status === 'done'} onChange={() => void setDone(s, s.status !== 'done')} size={16} />
                  <input className={clsx('min-w-0 flex-1 bg-transparent text-[13.5px] outline-none', s.status === 'done' && 'text-muted line-through')} value={s.title} onChange={(e) => void saveTask({ ...s, title: e.target.value })} />
                  <button className="text-muted opacity-0 hover:text-danger group-hover:opacity-100 max-md:opacity-100" onClick={() => void trashTask(s)}><X size={14} /></button>
                </div>
              ))}
              <div className="flex items-center gap-2 px-1"><Plus size={16} className="text-muted" />
                <input className="h-8 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-muted/60" placeholder="Unteraufgabe hinzufügen…" value={subInput} onChange={(e) => setSubInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void addSub()} /></div>
            </div></div>
        </div>

        <div className="flex items-center gap-1 border-t border-line px-3 py-2.5">
          {!isNew && existing && <>
            <button className="btn btn-ghost h-8 px-2" title="Duplizieren" onClick={async () => { await duplicateTask(existing); closeEditor() }}><Copy size={15} /></button>
            <button className="btn btn-ghost h-8 px-2" title={existing.archived_at ? 'Aus Archiv holen' : 'Archivieren'} onClick={async () => { await archiveTask(existing, !existing.archived_at); closeEditor() }}><ArchiveIcon size={15} /></button>
            <button className="btn btn-ghost btn-danger h-8 px-2" title="In den Papierkorb" onClick={async () => { await trashTask(existing); closeEditor() }}><Trash2 size={15} /></button>
          </>}
          <button className="btn btn-primary ml-auto" onClick={() => void save()}>{isNew ? 'Erstellen' : 'Fertig'}</button>
        </div>
      </div>
    </div>
  )
}
