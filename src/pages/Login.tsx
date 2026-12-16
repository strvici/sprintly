import { useState } from 'react'
import { CheckCheck } from 'lucide-react'
import { supabase } from '../lib/supabase'

/** Nur Anmeldung. Konten werden ausschließlich im Supabase-Dashboard angelegt (Einzelnutzer-App). */
export default function Login() {
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setMsg(null)
    const { error } = await supabase!.auth.signInWithPassword({ email, password: pw })
    setBusy(false)
    if (error) setMsg(error.message === 'Invalid login credentials' ? 'E-Mail oder Passwort falsch.' : error.message)
  }

  return (
    <div className="grid h-full place-items-center p-4">
      <form onSubmit={submit} className="card anim-pop w-full max-w-sm space-y-4 p-6">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-white"><CheckCheck size={20} /></div>
          <div><div className="text-lg font-semibold tracking-tight">Sprintly</div><div className="text-xs text-muted">Backlog. Sprint. Erledigt.</div></div>
        </div>
        <div><label className="label">E-Mail</label><input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label className="label">Passwort</label><input className="input" type="password" required autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
        {msg && <p className="text-[13px] text-danger">{msg}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>Anmelden</button>
      </form>
    </div>
  )
}
