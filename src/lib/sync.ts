import { db, type TableName } from './db'
import { supabase } from './supabase'
import { useSession } from './session'
import type { Base } from './types'

const TABLES: TableName[] = ['projects', 'sprints', 'tasks']
let running = false
let again = false
let timer: ReturnType<typeof setTimeout> | undefined

/** Plant einen Sync in Kürze ein (entprellt). */
export function triggerSync(delay = 400) {
  if (!supabase) return
  clearTimeout(timer)
  timer = setTimeout(() => void syncNow(), delay)
}

export async function syncNow() {
  if (!supabase || useSession.getState().userId === 'local') return
  if (!navigator.onLine) { useSession.getState().set({ sync: 'offline' }); return }
  if (running) { again = true; return }
  running = true
  useSession.getState().set({ sync: 'syncing', error: null })
  try {
    await push()
    await pull()
    useSession.getState().set({ sync: 'idle', lastSync: new Date().toISOString() })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e)
    useSession.getState().set({ sync: navigator.onLine ? 'error' : 'offline', error: msg })
  } finally {
    running = false
    if (again) { again = false; triggerSync(200) }
  }
}

async function push() {
  const items = await db.outbox.orderBy('id').toArray()
  if (!items.length) return
  const maxId = items[items.length - 1].id!
  const latest = new Map<string, (typeof items)[number]>()
  for (const it of items) latest.set(it.table + ':' + (it.row as Base).id, it) // letzter Stand pro Datensatz gewinnt
  for (const table of TABLES) {
    const rows = [...latest.values()].filter((i) => i.table === table).map((i) => i.row)
    if (!rows.length) continue
    // Elternaufgaben zuerst ist nicht nötig (keine FK-Constraints auf sprint/project/parent).
    const { error } = await supabase!.from(table).upsert(rows, { onConflict: 'id' })
    if (error) throw error
  }
  await db.outbox.where('id').belowOrEqual(maxId).delete()
}

async function pull() {
  for (const table of TABLES) {
    const key = 'cursor_' + table
    let cursor = (await db.meta.get(key))?.value ?? '1970-01-01T00:00:00Z'
    for (;;) {
      const { data, error } = await supabase!.from(table).select('*').gt('synced_at', cursor).order('synced_at', { ascending: true }).limit(500)
      if (error) throw error
      if (!data?.length) break
      const pending = new Set((await db.outbox.where('table').equals(table).toArray()).map((o) => (o.row as Base).id))
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const tbl = db[table] as any
      for (const remote of data as (Base & { synced_at: string; due_time?: string | null })[]) {
        const local = (await tbl.get(remote.id)) as Base | undefined
        const { synced_at, ...row } = remote
        void synced_at
        if (row.due_time) row.due_time = row.due_time.slice(0, 5)
        // Last write wins; lokale ungepushte Änderungen werden nicht überschrieben
        if (!local || (!pending.has(remote.id) && remote.updated_at >= local.updated_at) || (pending.has(remote.id) && remote.updated_at > local.updated_at)) {
          await tbl.put(row)
        }
      }
      cursor = (data[data.length - 1] as { synced_at: string }).synced_at
      await db.meta.put({ key, value: cursor })
      if (data.length < 500) break
    }
  }
}

let channelStarted = false
export function startRealtime() {
  if (!supabase || channelStarted) return
  channelStarted = true
  supabase
    .channel('sprintly-sync')
    .on('postgres_changes', { event: '*', schema: 'public' }, () => triggerSync(150))
    .subscribe()
  window.addEventListener('online', () => triggerSync(100))
  window.addEventListener('offline', () => useSession.getState().set({ sync: 'offline' }))
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') triggerSync(100) })
  setInterval(() => triggerSync(0), 60_000) // Sicherheitsnetz, falls Realtime unterbrochen wurde
}
