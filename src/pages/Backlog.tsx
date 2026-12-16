import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { byPos, saveTask, useAll } from '../lib/data'
import { PRIORITIES, type Priority } from '../lib/types'
import MultiList from '../components/MultiList'
import QuickAdd from '../components/QuickAdd'
import { Empty, PageHead } from '../components/bits'

export default function Backlog() {
  const { tasks, projects, subs } = useAll()
  const [q, setQ] = useState('')
  const [proj, setProj] = useState('')
  const [prio, setPrio] = useState<Priority | ''>('')
  const [sort, setSort] = useState<'manual' | 'prio' | 'due' | 'new'>('manual')
  const filtering = !!(q || proj || prio) || sort !== 'manual'

  const list = useMemo(() => {
    const ql = q.toLowerCase()
    let l = tasks.filter((t) => !t.sprint_id && t.status !== 'done')
    if (proj) l = l.filter((t) => t.project_id === (proj === 'none' ? null : proj))
    if (prio) l = l.filter((t) => t.priority === prio)
    if (ql) l = l.filter((t) => (t.title + ' ' + t.description + ' ' + t.tags.join(' ')).toLowerCase().includes(ql))
    const rank = (p: Priority) => PRIORITIES.find((x) => x.id === p)!.rank
    return [...l].sort(sort === 'prio' ? (a, b) => rank(a.priority) - rank(b.priority) || byPos(a, b) : sort === 'due' ? (a, b) => (a.due_date ?? '9').localeCompare(b.due_date ?? '9') || byPos(a, b) : sort === 'new' ? (a, b) => b.created_at.localeCompare(a.created_at) : byPos)
  }, [tasks, q, proj, prio, sort])

  return (
    <div>
      <PageHead title="Backlog" sub={`${list.length} Aufgaben · hier sammelst du alles, was irgendwann erledigt werden soll`} />
      <div className="mb-4"><QuickAdd /></div>
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-40 flex-1"><Search size={14} className="absolute left-3 top-3 text-muted" /><input className="input pl-8" placeholder="Suchen…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="input w-auto" value={proj} onChange={(e) => setProj(e.target.value)}><option value="">Alle Projekte</option><option value="none">Ohne Projekt</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select className="input w-auto" value={prio} onChange={(e) => setPrio(e.target.value as Priority | '')}><option value="">Alle Prioritäten</option>{PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
        <select className="input w-auto" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}><option value="manual">Manuell sortiert</option><option value="prio">Nach Priorität</option><option value="due">Nach Fälligkeit</option><option value="new">Neueste zuerst</option></select>
      </div>
      {filtering && <p className="mb-2 text-xs text-muted">Zum manuellen Sortieren per Ziehen Filter und Sortierung zurücksetzen. Verschieben in einen Sprint ist in der <b>Sprint-Planung</b> möglich.</p>}
      {!list.length && !filtering ? <Empty>Dein Backlog ist leer. Tippe oben eine Aufgabe ein und drücke Enter.</Empty> : (
        <MultiList
          cols={[{ id: 'backlog', header: null, tasks: list, empty: 'Keine Aufgaben gefunden' }]}
          projects={projects} subs={subs}
          onMove={(t, _c, pos) => void saveTask({ ...t, position: pos })}
        />
      )}
    </div>
  )
}
