import { useState } from 'react'
import { Plus } from 'lucide-react'
import { createTask, parseQuick, useAll } from '../lib/data'
import type { Task } from '../lib/types'

/** Schnellerfassung: "Titel !hoch #Projekt morgen" + Enter */
export default function QuickAdd({ defaults, placeholder = 'Neue Aufgabe… (z. B. Steuer !hoch #Haushalt morgen)' }: { defaults?: Partial<Task>; placeholder?: string }) {
  const [v, setV] = useState('')
  const { projects } = useAll()
  async function add() {
    if (!v.trim()) return
    const p = parseQuick(v, projects)
    setV('')
    await createTask({ ...defaults, ...p })
  }
  return (
    <div className="flex items-center gap-2 rounded-lg border border-line bg-surface px-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
      <Plus size={16} className="text-muted" />
      <input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void add()} placeholder={placeholder} enterKeyHint="done" className="h-10 w-full bg-transparent text-[14px] outline-none placeholder:text-muted/70" />
    </div>
  )
}
