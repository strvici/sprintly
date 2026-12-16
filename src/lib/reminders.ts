import { useEffect } from 'react'
import { db } from './db'
import { iso } from './dates'

/** Lokale Erinnerungen, solange die App geöffnet ist (Web-Push für geschlossene App folgt mit dem Backend-Cron). */
export function useReminders() {
  useEffect(() => {
    const tick = async () => {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
      const now = new Date()
      const d = iso(now)
      const hm = now.toTimeString().slice(0, 5)
      let seen: string[] = []
      try { seen = JSON.parse(localStorage.getItem('notified') ?? '[]') } catch { /* ignore */ }
      const due = (await db.tasks.where('due_date').equals(d).toArray()).filter((t) => !t.deleted_at && t.status !== 'done' && t.due_time && t.due_time <= hm && !seen.includes(t.id + d))
      for (const t of due) {
        new Notification('Sprintly · Fällig', { body: `${t.title} (${t.due_time})`, icon: '/icon-192.png', tag: t.id })
        seen.push(t.id + d)
      }
      if (due.length) try { localStorage.setItem('notified', JSON.stringify(seen.slice(-200))) } catch { /* ignore */ }
    }
    void tick()
    const i = setInterval(() => void tick(), 30_000)
    return () => clearInterval(i)
  }, [])
}
