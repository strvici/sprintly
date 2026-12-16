export type Priority = 'low' | 'medium' | 'high' | 'urgent'
export type Status = 'todo' | 'doing' | 'done'
export type SprintStatus = 'planned' | 'active' | 'closed'

export interface Base {
  id: string
  user_id: string
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface Task extends Base {
  title: string
  description: string
  status: Status
  priority: Priority
  due_date: string | null // yyyy-MM-dd
  due_time: string | null // HH:mm
  sprint_id: string | null
  project_id: string | null
  parent_id: string | null
  tags: string[]
  recurrence: string | null // daily | weekdays | weekly | monthly
  position: number
  completed_at: string | null
  archived_at: string | null
}

export interface Project extends Base {
  name: string
  color: string
  position: number
}

export interface Sprint extends Base {
  name: string
  start_date: string
  end_date: string
  status: SprintStatus
  closed_at: string | null
  /** Momentaufnahme beim Abschluss, damit Historie auch nicht Erledigtes zeigt */
  report: { done: string[]; open: { id: string; title: string }[] } | null
}

export const PRIORITIES: { id: Priority; label: string; color: string; rank: number }[] = [
  { id: 'urgent', label: 'Dringend', color: '#e5484d', rank: 0 },
  { id: 'high', label: 'Hoch', color: '#f76b15', rank: 1 },
  { id: 'medium', label: 'Mittel', color: '#d6a500', rank: 2 },
  { id: 'low', label: 'Niedrig', color: '#8b8d98', rank: 3 },
]
export const STATUSES: { id: Status; label: string }[] = [
  { id: 'todo', label: 'Offen' },
  { id: 'doing', label: 'In Arbeit' },
  { id: 'done', label: 'Erledigt' },
]
export const RECURRENCES = [
  { id: '', label: 'Nie' },
  { id: 'daily', label: 'Täglich' },
  { id: 'weekdays', label: 'Werktags' },
  { id: 'weekly', label: 'Wöchentlich' },
  { id: 'monthly', label: 'Monatlich' },
]
export const PROJECT_COLORS = ['#5b5bd6', '#0090ff', '#12a594', '#30a46c', '#d6a500', '#f76b15', '#e5484d', '#d6409f', '#8e4ec6', '#8b8d98']
