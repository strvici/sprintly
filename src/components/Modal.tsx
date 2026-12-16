import type { ReactNode } from 'react'
import { X } from 'lucide-react'

export default function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="anim-fade absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="anim-pop safe-b relative max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl border border-line bg-surface p-5 shadow-2xl md:max-w-md md:rounded-2xl">
        <div className="mb-4 flex items-center justify-between"><h3 className="font-semibold tracking-tight">{title}</h3><button className="btn btn-ghost h-8 w-8 p-0" onClick={onClose}><X size={18} /></button></div>
        {children}
      </div>
    </div>
  )
}
