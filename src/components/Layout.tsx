import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Archive, CalendarDays, CheckCheck, CheckSquare, CloudOff, FolderKanban, Inbox, LayoutDashboard, Loader2, Menu, Plus, Settings, Timer, Zap, X, Cloud, AlertTriangle } from 'lucide-react'
import clsx from 'clsx'
import { db } from '../lib/db'
import { useSession } from '../lib/session'
import { useUI } from '../lib/ui'
import { syncNow } from '../lib/sync'
import TaskEditor from './TaskEditor'
import { useReminders } from '../lib/reminders'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/aufgaben', label: 'Meine Aufgaben', icon: CheckSquare },
  { to: '/backlog', label: 'Backlog', icon: Inbox },
  { to: '/sprint', label: 'Aktueller Sprint', icon: Zap },
  { to: '/planung', label: 'Sprint-Planung', icon: Timer },
  { to: '/kalender', label: 'Kalender', icon: CalendarDays },
  { to: '/projekte', label: 'Projekte', icon: FolderKanban },
  { to: '/archiv', label: 'Archiv', icon: Archive },
  { to: '/einstellungen', label: 'Einstellungen', icon: Settings },
]

function SyncBadge() {
  const { sync, error } = useSession()
  const pending = useLiveQuery(() => db.outbox.count(), [], 0)
  const map = {
    local: { icon: <CloudOff size={14} />, text: 'Nur lokal', cls: 'text-muted' },
    idle: { icon: <Cloud size={14} />, text: pending ? `${pending} wartend` : 'Synchronisiert', cls: pending ? 'text-muted' : 'text-ok' },
    syncing: { icon: <Loader2 size={14} className="animate-spin" />, text: 'Synchronisiert…', cls: 'text-muted' },
    offline: { icon: <CloudOff size={14} />, text: pending ? `Offline · ${pending} wartend` : 'Offline', cls: 'text-muted' },
    error: { icon: <AlertTriangle size={14} />, text: 'Sync-Fehler', cls: 'text-danger' },
  }[sync]
  return (
    <button title={error ?? undefined} onClick={() => void syncNow()} className={clsx('flex items-center gap-1.5 rounded-md px-2 py-1 text-xs hover:bg-hover', map.cls)}>
      {map.icon}{map.text}
    </button>
  )
}

export default function Layout() {
  const { newTask, editor } = useUI()
  const [more, setMore] = useState(false)
  const loc = useLocation()
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  useReminders()

  useEffect(() => { setMore(false) }, [loc.pathname])
  useEffect(() => {
    if (sp.get('new')) { newTask(); sp.delete('new'); setSp(sp, { replace: true }) }
  }, [sp, setSp, newTask])
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el.matches('input,textarea,select,[contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'n' || e.key === 'c') { e.preventDefault(); newTask() }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [newTask])

  const tab = (to: string, label: string, Icon: typeof Inbox) => (
    <NavLink to={to} end={to === '/'} className={({ isActive }) => clsx('flex flex-1 flex-col items-center gap-0.5 py-2 text-[10.5px]', isActive ? 'text-accent' : 'text-muted')}>
      <Icon size={21} />{label}
    </NavLink>
  )

  return (
    <div className="flex h-full">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-surface/60 p-3 md:flex">
        <div className="mb-3 flex items-center gap-2 px-2 py-1">
          <div className="grid h-7 w-7 place-items-center rounded-lg bg-accent text-white"><CheckCheck size={16} /></div>
          <span className="font-semibold tracking-tight">Sprintly</span>
        </div>
        <button onClick={() => newTask()} className="btn btn-primary mb-3 justify-start"><Plus size={16} />Neue Aufgabe<kbd className="ml-auto rounded bg-white/20 px-1 text-[10px]">N</kbd></button>
        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => clsx('flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13.5px] transition', isActive ? 'bg-accent-soft font-medium text-accent' : 'text-fg/80 hover:bg-hover')}>
              <Icon size={16} />{label}
            </NavLink>
          ))}
        </nav>
        <SyncBadge />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="safe-t flex items-center justify-between border-b border-line bg-surface/80 px-4 py-2 md:hidden">
          <span className="flex items-center gap-2 font-semibold"><span className="grid h-6 w-6 place-items-center rounded-md bg-accent text-white"><CheckCheck size={14} /></span>Sprintly</span>
          <SyncBadge />
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto"><div key={loc.pathname} className="anim-fade mx-auto max-w-6xl p-4 pb-28 md:p-8 md:pb-8"><Outlet /></div></main>
        <nav className="safe-b fixed inset-x-0 bottom-0 z-30 flex items-end border-t border-line bg-surface/95 backdrop-blur md:hidden">
          {tab('/', 'Start', LayoutDashboard)}
          {tab('/backlog', 'Backlog', Inbox)}
          <div className="flex flex-1 justify-center"><button aria-label="Neue Aufgabe" onClick={() => newTask()} className="-mt-5 grid h-14 w-14 place-items-center rounded-full bg-accent text-white shadow-lg shadow-accent/30 active:scale-95"><Plus size={26} /></button></div>
          {tab('/sprint', 'Sprint', Zap)}
          <button onClick={() => setMore(true)} className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[10.5px] text-muted"><Menu size={21} />Mehr</button>
        </nav>
      </div>

      {more && (
        <div className="fixed inset-0 z-40 md:hidden" onClick={() => setMore(false)}>
          <div className="anim-fade absolute inset-0 bg-black/40" />
          <div className="anim-pop safe-b absolute inset-x-0 bottom-0 rounded-t-2xl border-t border-line bg-surface p-3" onClick={(e) => e.stopPropagation()}>
            <div className="mb-1 flex items-center justify-between px-2"><span className="font-medium">Menü</span><button className="btn btn-ghost h-8 w-8 p-0" onClick={() => setMore(false)}><X size={18} /></button></div>
            {NAV.filter((n) => !['/', '/backlog', '/sprint'].includes(n.to)).map(({ to, label, icon: Icon }) => (
              <button key={to} onClick={() => nav(to)} className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-[15px] active:bg-hover"><Icon size={18} className="text-muted" />{label}</button>
            ))}
          </div>
        </div>
      )}
      {editor && <TaskEditor />}
    </div>
  )
}
