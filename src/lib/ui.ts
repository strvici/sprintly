import { create } from 'zustand'
import type { Task } from './types'

interface UI {
  editor: { id: string | null; defaults?: Partial<Task> } | null
  openTask: (id: string) => void
  newTask: (defaults?: Partial<Task>) => void
  closeEditor: () => void
}
export const useUI = create<UI>((set) => ({
  editor: null,
  openTask: (id) => set({ editor: { id } }),
  newTask: (defaults) => set({ editor: { id: null, defaults } }),
  closeEditor: () => set({ editor: null }),
}))

export function setTheme(t: 'light' | 'dark' | 'system') {
  try { if (t === 'system') localStorage.removeItem('theme'); else localStorage.setItem('theme', t) } catch { /* ignore */ }
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
}
export const getTheme = (): 'light' | 'dark' | 'system' => {
  try { const t = localStorage.getItem('theme'); return t === 'dark' || t === 'light' ? t : 'system' } catch { return 'system' }
}
