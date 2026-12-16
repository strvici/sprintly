import { useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import { supabase, LOCAL_USER } from './lib/supabase'
import { useSession } from './lib/session'
import { startRealtime, syncNow } from './lib/sync'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import MyTasks from './pages/MyTasks'
import Backlog from './pages/Backlog'
import SprintView from './pages/SprintView'
import Planning from './pages/Planning'
import CalendarPage from './pages/CalendarPage'
import Projects from './pages/Projects'
import Archive from './pages/Archive'
import Settings from './pages/Settings'

export default function App() {
  const [ready, setReady] = useState(!supabase)
  const userId = useSession((s) => s.userId)
  const set = useSession((s) => s.set)

  useEffect(() => {
    if (!supabase) { set({ userId: LOCAL_USER, sync: 'local' }); return }
    const apply = (u: { id: string; email?: string } | null | undefined) => {
      if (u) { set({ userId: u.id, email: u.email ?? null }); startRealtime(); void syncNow() }
      else set({ userId: LOCAL_USER, email: null })
    }
    void supabase.auth.getSession().then(({ data }) => { apply(data.session?.user); setReady(true) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => apply(s?.user))
    return () => sub.subscription.unsubscribe()
  }, [set])

  if (!ready) return <div className="grid h-full place-items-center text-muted">Lädt…</div>
  if (supabase && userId === LOCAL_USER) return <Login />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="aufgaben" element={<MyTasks />} />
        <Route path="backlog" element={<Backlog />} />
        <Route path="sprint" element={<SprintView />} />
        <Route path="planung" element={<Planning />} />
        <Route path="kalender" element={<CalendarPage />} />
        <Route path="projekte" element={<Projects />} />
        <Route path="archiv" element={<Archive />} />
        <Route path="einstellungen" element={<Settings />} />
        <Route path="*" element={<Dashboard />} />
      </Route>
    </Routes>
  )
}
