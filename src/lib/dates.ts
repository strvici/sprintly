import { addDays, addMonths, differenceInCalendarDays, format, isWeekend, parseISO } from 'date-fns'
import { de } from 'date-fns/locale'

export const iso = (d: Date) => format(d, 'yyyy-MM-dd')
export const today = () => iso(new Date())
export const parse = (s: string) => parseISO(s)
export const fmt = (s: string, f = 'd. MMM') => format(parseISO(s), f, { locale: de })
export const fmtRange = (a: string, b: string) => `${fmt(a)} – ${fmt(b, 'd. MMM yyyy')}`

export function relativeDay(s: string) {
  const d = differenceInCalendarDays(parseISO(s), new Date())
  if (d === 0) return 'Heute'
  if (d === 1) return 'Morgen'
  if (d === -1) return 'Gestern'
  if (d > 1 && d < 7) return format(parseISO(s), 'EEEE', { locale: de })
  return fmt(s, parseISO(s).getFullYear() === new Date().getFullYear() ? 'd. MMM' : 'd. MMM yyyy')
}
export const daysUntil = (s: string) => differenceInCalendarDays(parseISO(s), new Date())

export function nextOccurrence(from: string, rule: string): string {
  const d = parseISO(from)
  if (rule === 'daily') return iso(addDays(d, 1))
  if (rule === 'weekly') return iso(addDays(d, 7))
  if (rule === 'monthly') return iso(addMonths(d, 1))
  if (rule === 'weekdays') { let n = addDays(d, 1); while (isWeekend(n)) n = addDays(n, 1); return iso(n) }
  return iso(addDays(d, 1))
}
