import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { addDays, addMonths } from 'date-fns'
import { db, type TableName } from './db'
import { triggerSync } from './sync'
import { useSession } from './session'
import { iso, nextOccurrence, today, daysUntil } from './dates'
import type { Base, Priority, Project, Sprint, Task } from './types'

export const nowIso = () => new Date().toISOString()
const uid = () => crypto.randomUUID()

/** Schreibt lokal + legt die Änderung in die Outbox (wird bei Verbindung synchronisiert). */
async function write<T extends Base>(table: TableName, row: T) {
  row.updated_at = nowIso()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tbl = db[table] as any
  await db.transaction('rw', [tbl, db.outbox], async () => {
    await tbl.put(row)
    await db.outbox.add({ table, row: { ...row } as unknown as Task })
  })
  triggerSync()
}

const base = (): Base => {
  const t = nowIso()
  return { id: uid(), user_id: useSession.getState().userId, created_at: t, updated_at: t, deleted_at: null }
}

export const lastPos = async (table: 'tasks' | 'projects') => {
  const all = await db[table].toArray()
  return all.reduce((m, r) => Math.max(m, r.position), 0) + 1000
}

// ---------- Aufgaben ----------
export async function createTask(p: Partial<Task> & { title: string }): Promise<Task> {
  const t: Task = {
    ...base(), description: '', status: 'todo', priority: 'medium', due_date: null, due_time: null,
    sprint_id: null, project_id: null, parent_id: null, tags: [], recurrence: null,
    position: await lastPos('tasks'), completed_at: null, archived_at: null, ...p,
  }
  await write('tasks', t)
  return t
}
export const saveTask = (t: Task) => write('tasks', t)

export async function setDone(t: Task, done: boolean) {
  if (done === (t.status === 'done')) return
  const n: Task = { ...t, status: done ? 'done' : 'todo', completed_at: done ? nowIso() : null }
  await write('tasks', n)
  // Wiederkehrende Aufgabe: nächste Instanz anlegen
  if (done && t.recurrence && !t.parent_id) {
    await createTask({
      title: t.title, description: t.description, priority: t.priority, project_id: t.project_id, tags: t.tags,
      recurrence: t.recurrence, due_time: t.due_time, due_date: nextOccurrence(t.due_date ?? today(), t.recurrence),
    })
  }
}
export const trashTask = async (t: Task) => {
  await write('tasks', { ...t, deleted_at: nowIso() })
  const subs = await db.tasks.where('parent_id').equals(t.id).toArray()
  for (const s of subs) if (!s.deleted_at) await write('tasks', { ...s, deleted_at: nowIso() })
}
export const restoreTask = async (t: Task) => {
  await write('tasks', { ...t, deleted_at: null })
  const subs = await db.tasks.where('parent_id').equals(t.id).toArray()
  for (const s of subs) if (s.deleted_at) await write('tasks', { ...s, deleted_at: null })
}
export const archiveTask = (t: Task, on = true) => write('tasks', { ...t, archived_at: on ? nowIso() : null })

export async function duplicateTask(t: Task) {
  const copy = await createTask({ ...t, id: uid(), title: t.title + ' (Kopie)', status: 'todo', completed_at: null, archived_at: null, created_at: nowIso(), position: t.position + 0.5 })
  const subs = (await db.tasks.where('parent_id').equals(t.id).toArray()).filter((s) => !s.deleted_at)
  for (const s of subs) await createTask({ ...s, id: uid(), parent_id: copy.id, status: 'todo', completed_at: null, created_at: nowIso() })
  return copy
}

/** Neue Position zwischen zwei Nachbarn (Float-Positionen, nur eine Zeile ändert sich). */
export function between(prev?: number, next?: number) {
  if (prev !== undefined && next !== undefined) return (prev + next) / 2
  if (prev !== undefined) return prev + 1000
  if (next !== undefined) return next - 1000
  return 1000
}

// ---------- Projekte ----------
export async function createProject(name: string, color: string) {
  const p: Project = { ...base(), name, color, position: await lastPos('projects') }
  await write('projects', p)
  return p
}
export const saveProject = (p: Project) => write('projects', p)
export async function deleteProject(p: Project) {
  await write('projects', { ...p, deleted_at: nowIso() })
  const ts = await db.tasks.where('project_id').equals(p.id).toArray()
  for (const t of ts) await write('tasks', { ...t, project_id: null })
}

// ---------- Sprints ----------
export async function createSprint(name: string, start: string, end: string) {
  const s: Sprint = { ...base(), name, start_date: start, end_date: end, status: 'planned', closed_at: null, report: null }
  await write('sprints', s)
  return s
}
export const saveSprint = (s: Sprint) => write('sprints', s)
export async function deleteSprint(s: Sprint) {
  await write('sprints', { ...s, deleted_at: nowIso() })
  const ts = await db.tasks.where('sprint_id').equals(s.id).toArray()
  for (const t of ts) if (t.status !== 'done') await write('tasks', { ...t, sprint_id: null })
}
/** Schließt einen Sprint. Erledigtes bleibt im Sprint (Historie), Offenes geht ins Backlog oder in den Zielsprint. */
export async function closeSprint(s: Sprint, moveTo: string | null) {
  const all = (await db.tasks.where('sprint_id').equals(s.id).toArray()).filter((t) => !t.deleted_at && !t.parent_id)
  const ts = all.filter((t) => t.status !== 'done')
  const report = { done: all.filter((t) => t.status === 'done').map((t) => t.id), open: ts.map((t) => ({ id: t.id, title: t.title })) }
  for (const t of ts) await write('tasks', { ...t, sprint_id: moveTo })
  await write('sprints', { ...s, status: 'closed', closed_at: nowIso(), report })
}

export function presetEnd(start: string, preset: '1w' | '2w' | '1m') {
  const d = new Date(start + 'T00:00:00')
  return iso(preset === '1m' ? addDays(addMonths(d, 1), -1) : addDays(d, preset === '1w' ? 6 : 13))
}

// ---------- Lesen ----------
export function useAll() {
  const tasks = useLiveQuery(() => db.tasks.toArray(), [])
  const projects = useLiveQuery(() => db.projects.toArray(), [])
  const sprints = useLiveQuery(() => db.sprints.toArray(), [])
  return useMemo(() => {
    const ts = (tasks ?? []).filter((t) => !t.deleted_at)
    const live = ts.filter((t) => !t.archived_at)
    const sp = (sprints ?? []).filter((s) => !s.deleted_at).sort((a, b) => a.start_date.localeCompare(b.start_date))
    const subs = new Map<string, Task[]>()
    for (const t of live) if (t.parent_id) subs.set(t.parent_id, [...(subs.get(t.parent_id) ?? []), t].sort((a, b) => a.position - b.position))
    const td = today()
    const current = sp.find((s) => s.status === 'active') ?? sp.find((s) => s.status === 'planned' && s.start_date <= td && s.end_date >= td) ?? null
    return {
      ready: tasks !== undefined && projects !== undefined && sprints !== undefined,
      all: ts, // inkl. archivierter, ohne gelöschte
      tasks: live.filter((t) => !t.parent_id), // Hauptaufgaben
      subs,
      trash: (tasks ?? []).filter((t) => t.deleted_at && !t.parent_id).sort((a, b) => (b.deleted_at ?? '').localeCompare(a.deleted_at ?? '')),
      projects: (projects ?? []).filter((p) => !p.deleted_at).sort((a, b) => a.position - b.position),
      sprints: sp,
      current,
    }
  }, [tasks, projects, sprints])
}

export const isOverdue = (t: Task) => !!t.due_date && t.status !== 'done' && t.due_date < today()
export const byPos = (a: Task, b: Task) => a.position - b.position

export function sprintStats(s: Sprint, tasks: Task[]) {
  const ts = tasks.filter((t) => t.sprint_id === s.id)
  const done = ts.filter((t) => t.status === 'done').length
  return {
    tasks: ts, total: ts.length, done, open: ts.length - done,
    pct: ts.length ? Math.round((done / ts.length) * 100) : 0,
    overdue: ts.filter(isOverdue),
    daysLeft: daysUntil(s.end_date),
  }
}

// ---------- Schnellerfassung ----------
/** "Steuer machen !hoch #Haushalt morgen" -> Titel, Priorität, Projekt, Datum */
export function parseQuick(input: string, projects: Project[]): Partial<Task> & { title: string } {
  let s = ' ' + input.trim() + ' '
  const out: Partial<Task> & { title: string } = { title: '' }
  const pr: Record<string, Priority> = { dringend: 'urgent', hoch: 'high', mittel: 'medium', niedrig: 'low' }
  s = s.replace(/\s!(dringend|hoch|mittel|niedrig)(?=\s)/i, (_m, k: string) => { out.priority = pr[k.toLowerCase()]; return ' ' })
  s = s.replace(/\s#(\S+)(?=\s)/, (m, k: string) => {
    const p = projects.find((x) => x.name.toLowerCase().replace(/\s/g, '') === k.toLowerCase())
    if (p) { out.project_id = p.id; return ' ' }
    return m
  })
  s = s.replace(/\s(heute|morgen|übermorgen)(?=\s)/i, (_m, k: string) => { out.due_date = iso(addDays(new Date(), { heute: 0, morgen: 1, übermorgen: 2 }[k.toLowerCase()] ?? 0)); return ' ' })
  out.title = s.trim().replace(/\s+/g, ' ')
  return out
}
