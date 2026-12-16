import { useEffect, useState } from 'react'
import { Download, LogOut, RefreshCw } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, clearLocal } from '../lib/db'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import { syncNow } from '../lib/sync'
import { getTheme, setTheme } from '../lib/ui'
import { PageHead } from '../components/bits'

interface BIPEvent extends Event { prompt: () => Promise<void> }

export default function Settings() {
  const { email, sync, lastSync, error } = useSession()
  const pending = useLiveQuery(() => db.outbox.count(), [], 0)
  const [theme, setT] = useState(getTheme())
  const [perm, setPerm] = useState(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)
  const [install, setInstall] = useState<BIPEvent | null>(null)
  useEffect(() => { const h = (e: Event) => { e.preventDefault(); setInstall(e as BIPEvent) }; window.addEventListener('beforeinstallprompt', h); return () => window.removeEventListener('beforeinstallprompt', h) }, [])

  async function exportJson() {
    const data = { exported_at: new Date().toISOString(), tasks: await db.tasks.toArray(), projects: await db.projects.toArray(), sprints: await db.sprints.toArray() }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    a.download = `sprintly-export-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
  }
  async function logout() {
    if (pending && !confirm(`${pending} Änderungen sind noch nicht synchronisiert und gehen beim Abmelden verloren. Trotzdem abmelden?`)) return
    await supabase?.auth.signOut(); await clearLocal()
  }
  const Row = ({ t, d, children }: { t: string; d?: string; children: React.ReactNode }) => <div className="flex flex-wrap items-center justify-between gap-3 py-3"><div><div className="font-medium">{t}</div>{d && <div className="text-xs text-muted">{d}</div>}</div><div>{children}</div></div>

  return (
    <div className="max-w-2xl">
      <PageHead title="Einstellungen" />
      <div className="card divide-y divide-line px-4">
        <Row t="Darstellung"><select className="input w-auto" value={theme} onChange={(e) => { const v = e.target.value as typeof theme; setT(v); setTheme(v) }}><option value="system">System</option><option value="light">Hell</option><option value="dark">Dunkel</option></select></Row>
        <Row t="Erinnerungen" d="Benachrichtigung zur eingestellten Uhrzeit, solange die App geöffnet ist.">
          {perm === 'granted' ? <span className="text-ok">Aktiv</span> : perm === 'unsupported' ? <span className="text-muted">Nicht verfügbar</span> : <button className="btn" onClick={async () => setPerm(await Notification.requestPermission())}>Erlauben</button>}
        </Row>
        {install && <Row t="App installieren" d="Als eigenständige Desktop-App (Windows) oder Android-App."><button className="btn btn-primary" onClick={() => void install.prompt()}><Download size={14} />Installieren</button></Row>}
        <Row t="Synchronisierung" d={supabase ? (sync === 'error' ? `Fehler: ${error}` : `${pending} wartend${lastSync ? ' · zuletzt ' + new Date(lastSync).toLocaleTimeString('de-AT') : ''}`) : 'Lokaler Modus: Daten bleiben nur auf diesem Gerät. Supabase in .env eintragen, um zu synchronisieren.'}>
          {supabase && <button className="btn" onClick={() => void syncNow()} disabled={sync === 'syncing'}><RefreshCw size={14} className={sync === 'syncing' ? 'animate-spin' : ''} />Jetzt synchronisieren</button>}
        </Row>
        <Row t="Daten exportieren" d="Alle Aufgaben, Projekte und Sprints als JSON-Backup."><button className="btn" onClick={() => void exportJson()}><Download size={14} />Export</button></Row>
        {supabase && <Row t="Konto" d={email ?? ''}><button className="btn btn-danger" onClick={() => void logout()}><LogOut size={14} />Abmelden</button></Row>}
      </div>
      <div className="mt-5 text-xs leading-relaxed text-muted">
        <p><b>iPhone/iPad:</b> In Safari auf Teilen tippen, dann „Zum Home-Bildschirm“. <b>Windows:</b> In Edge oder Chrome in der Adressleiste auf „App installieren“ klicken.</p>
      </div>
    </div>
  )
}
