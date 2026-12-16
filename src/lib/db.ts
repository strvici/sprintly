import Dexie, { type Table } from 'dexie'
import type { Project, Sprint, Task } from './types'

export type TableName = 'tasks' | 'projects' | 'sprints'
export interface OutboxItem { id?: number; table: TableName; row: Task | Project | Sprint }
export interface Meta { key: string; value: string }

class SprintlyDB extends Dexie {
  tasks!: Table<Task, string>
  projects!: Table<Project, string>
  sprints!: Table<Sprint, string>
  outbox!: Table<OutboxItem, number>
  meta!: Table<Meta, string>
  constructor() {
    super('sprintly')
    this.version(1).stores({
      tasks: 'id, sprint_id, project_id, parent_id, due_date, status, deleted_at',
      projects: 'id, deleted_at',
      sprints: 'id, status, deleted_at',
      outbox: '++id, table',
      meta: 'key',
    })
  }
}
export const db = new SprintlyDB()

export async function clearLocal() {
  await Promise.all([db.tasks.clear(), db.projects.clear(), db.sprints.clear(), db.outbox.clear(), db.meta.clear()])
}
