import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { createProject, deleteProject, saveProject, useAll } from '../lib/data'
import { PROJECT_COLORS } from '../lib/types'
import { Empty, PageHead } from '../components/bits'

export default function Projects() {
  const { projects, all } = useAll()
  const [name, setName] = useState('')
  const [color, setColor] = useState(PROJECT_COLORS[0])
  async function add() { if (!name.trim()) return; await createProject(name.trim(), color); setName('') }
  return (
    <div>
      <PageHead title="Projekte" sub="Kategorien, um Aufgaben zu gruppieren" />
      <div className="card mb-5 flex flex-wrap items-center gap-3 p-3">
        <input className="input min-w-40 flex-1" placeholder="Neues Projekt…" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void add()} />
        <div className="flex gap-1.5">{PROJECT_COLORS.map((c) => <button key={c} aria-label={c} onClick={() => setColor(c)} className="h-6 w-6 rounded-full transition" style={{ background: c, outline: color === c ? `2px solid ${c}` : 'none', outlineOffset: 2 }} />)}</div>
        <button className="btn btn-primary" onClick={() => void add()}>Hinzufügen</button>
      </div>
      {!projects.length ? <Empty>Noch keine Projekte. In der Schnellerfassung kannst du mit <code>#Projektname</code> direkt zuordnen.</Empty> : (
        <div className="grid gap-2 md:grid-cols-2">
          {projects.map((p) => {
            const ts = all.filter((t) => t.project_id === p.id && !t.parent_id)
            const open = ts.filter((t) => t.status !== 'done').length
            return (
              <div key={p.id} className="card flex items-center gap-3 p-3">
                <input type="color" value={p.color} onChange={(e) => void saveProject({ ...p, color: e.target.value })} className="h-6 w-6 shrink-0 cursor-pointer rounded-full border-0 bg-transparent p-0" />
                <input className="min-w-0 flex-1 bg-transparent font-medium outline-none" value={p.name} onChange={(e) => void saveProject({ ...p, name: e.target.value })} />
                <span className="text-xs text-muted">{open} offen · {ts.length - open} erledigt</span>
                <button className="text-muted hover:text-danger" title="Projekt löschen" onClick={() => confirm(`Projekt „${p.name}“ löschen? Die Aufgaben bleiben erhalten.`) && void deleteProject(p)}><Trash2 size={15} /></button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
