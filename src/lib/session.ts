import { create } from 'zustand'

type SyncState = 'idle' | 'syncing' | 'offline' | 'error' | 'local'
interface SessionStore {
  userId: string
  email: string | null
  sync: SyncState
  lastSync: string | null
  error: string | null
  set: (p: Partial<Omit<SessionStore, 'set'>>) => void
}
export const useSession = create<SessionStore>((set) => ({
  userId: 'local',
  email: null,
  sync: 'idle',
  lastSync: null,
  error: null,
  set: (p) => set(p),
}))
