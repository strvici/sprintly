import type { Table } from 'dexie'
import { clearLocal, db, type TableName } from './db'
import { supabase } from './supabase'
import { useSession } from './session'
import { isUuid, LOCAL_USER } from './identity'
import type { Base } from './types'

const TABLES: TableName[] = ['projects', 'sprints', 'tasks']
const REF_FIELDS = ['sprint_id', 'project_id', 'parent_id'] as const
let running = false
let again = false
let timer: ReturnType<typeof setTimeout> | undefined
let preparedFor: string | null = null

/** Plant einen Sync in Kürze ein (entprellt). */
export function triggerSync(delay = 400) {
  if (!supabase) return
  clearTimeout(timer)
  timer = setTimeout(() => void syncNow(), delay)
}

/** Echte Benutzer-ID (= auth.uid()) aus der Supabase-Session. Nie der lokale Platzhalter. */
async function authUid(): Promise<string | null> {
  const { data } = await supabase!.auth.getSession()
  const id = data.session?.user.id
  return isUuid(id) ? id : null
}

/**
 * Bereitet die lokalen Daten für den Sync mit genau diesem Konto vor (läuft einmal je Konto):
 *  - Datensätze aus dem lokalen Modus (user_id = "local" oder ungültig) werden dem Konto zugeordnet
 *    (gleiche IDs, daher keine Duplikate) und – falls nicht schon in der Outbox – zum Hochladen eingereiht.
 *  - Ausstehende Outbox-Einträge bekommen die korrekte user_id.
 *  - Reste eines ANDEREN Kontos (gültige fremde UUID) werden lokal entfernt; sie liegen auf dessen Server.
 */
async function prepareLocalData(uid: string) {
  if (preparedFor === uid) return
  const owner = (await db.meta.get('owner'))?.value
  if (isUuid(owner) && owner !== uid) await clearLocal()

  await db.transaction('rw', [db.tasks, db.projects, db.sprints, db.outbox, db.meta], async () => {
    const queued = new Set((await db.outbox.toArray()).map((o) => o.table + ':' + (o.row as Base).id))
    for (const table of TABLES) {
      const tbl = db[table] as unknown as Table<Base, string>
      for (const r of await tbl.toArray()) {
        if (r.user_id === uid) continue
        if (isUuid(r.user_id)) { // gehört einem anderen Konto
          await tbl.delete(r.id)
          for (const o of await db.outbox.where('table').equals(table).toArray()) if ((o.row as Base).id === r.id) await db.outbox.delete(o.id!)
          continue
        }
        await tbl.put({ ...r, user_id: uid }) // "local"/ungültig -> echtes Konto, ID bleibt gleich
        if (!queued.has(table + ':' + r.id)) { await db.outbox.add({ table, row: { ...r, user_id: uid } as never }); queued.add(table + ':' + r.id) }
      }
    }
    for (const o of await db.outbox.toArray()) {
      if ((o.row as Base).user_id !== uid) await db.outbox.update(o.id!, { row: { ...o.row, user_id: uid } as never })
    }
    await db.meta.put({ key: 'owner', value: uid })
  })
  preparedFor = uid
}

/** Letzte Absicherung vor dem Upload: nur gültige UUIDs und die echte auth.uid(). */
function clean(row: Base, uid: string): Base | null {
  if (!isUuid(row.id)) { console.warn('[sync] Datensatz mit ungültiger ID wird nicht hochgeladen', row.id); return null }
  const r = { ...row, user_id: uid } as Base & Record<string, unknown>
  for (const k of REF_FIELDS) if (k in r && r[k] != null && !isUuid(r[k])) r[k] = null
  return r
}

export async function syncNow() {
  if (!supabase) return
  if (!navigator.onLine) { useSession.getState().set({ sync: 'offline' }); return }
  if (running) { again = true; return }
  running = true
  useSession.getState().set({ sync: 'syncing', error: null })
  try {
    const uid = await authUid()
    if (!uid) { useSession.getState().set({ sync: 'idle', userId: LOCAL_USER }); return } // nicht angemeldet: nichts senden
    await prepareLocalData(uid)
    await push(uid)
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

async function push(uid: string) {
  const items = await db.outbox.orderBy('id').toArray()
  if (!items.length) return
  const maxId = items[items.length - 1].id!
  const byTable = new Map<TableName, Map<string, Base>>()
  for (const it of items) { // letzter Stand pro Datensatz gewinnt
    const c = clean(it.row as Base, uid)
    if (!c) continue
    const m = byTable.get(it.table) ?? new Map<string, Base>()
    m.set(c.id, c); byTable.set(it.table, m);
  }
  for (const table of TABLES) {
    const rows = [...(byTable.get(table)?.values() ?? [])]
    if (!rows.length) continue
    const { error } = await supabase!.from(table).upsert(rows, { onConflict: 'id' })
    if (error) throw error
  }
  await db.outbox.where('id').belowOrEqual(maxId).delete()
}

const OVERLAP_MS = 2000 // Cursor etwas zurücksetzen: spät committete Zeilen mit älterem synced_at nicht verpassen

async function pull() {
  for (const table of TABLES) {
    const key = 'cursor_' + table
    let cursor = (await db.meta.get(key))?.value ?? '1970-01-01T00:00:00Z'
    for (;;) {
      const { data, error } = await supabase!.from(table).select('*').gt('synced_at', cursor).order('synced_at', { ascending: true }).limit(500)
      if (error) throw error
      if (!data?.length) break
      const tbl = db[table] as unknown as Table<Base, string>
      for (const remote of data as (Base & { synced_at: string; due_time?: string | null })[]) {
        const local = await tbl.get(remote.id)
        const { synced_at, ...row } = remote
        void synced_at
        if (row.due_time) row.due_time = row.due_time.slice(0, 5)
        // Last write wins (updated_at): Eine neuere lokale (ggf. noch nicht hochgeladene) Änderung bleibt erhalten.
        if (!local || remote.updated_at > local.updated_at) await tbl.put(row)
      }
      const last = (data[data.length - 1] as { synced_at: string }).synced_at
      cursor = last
      await db.meta.put({ key, value: new Date(Math.max(0, new Date(last).getTime() - OVERLAP_MS)).toISOString() })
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
