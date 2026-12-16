// Läuft nach "vite build". Cloudflare lehnt die SPA-Regel "/* /index.html 200" als Endlosschleife ab
// (Fehler 100324), weil /index.html selbst von /* getroffen wird. Der SPA-Fallback kommt stattdessen
// aus wrangler.jsonc (assets.not_found_handling = "single-page-application") bzw. automatisch bei Pages.
// Falls eine veraltete _redirects-Datei im Repo liegt (public/_redirects), wird hier nur die
// schleifende Regel aus dist/_redirects entfernt; alle anderen Regeln bleiben erhalten.
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const file = 'dist/_redirects'
if (!existsSync(file)) { console.log('[redirects] dist/_redirects existiert nicht – nichts zu tun.'); process.exit(0) }

const norm = (p) => p.replace(/\/$/, '') || '/'
const loops = (line) => {
  const [from, to] = line.trim().split(/\s+/)
  if (!from || !to || from.startsWith('#') || /^https?:/.test(to)) return false
  // Quelle fängt das eigene Ziel ab: "/*" oder exakt gleicher Pfad
  const t = norm(to.split('?')[0])
  return from === '/*' || norm(from) === t || (from.endsWith('/*') && t.startsWith(from.slice(0, -1)))
}
const lines = readFileSync(file, 'utf8').split(/\r?\n/)
const kept = lines.filter((l) => { const bad = loops(l); if (bad) console.warn(`[redirects] entferne Endlosschleifen-Regel: "${l.trim()}"`); return !bad })
const rest = kept.filter((l) => l.trim() && !l.trim().startsWith('#'))
if (!rest.length) { rmSync(file); console.log('[redirects] dist/_redirects war nur die schleifende Regel und wurde entfernt.') }
else { writeFileSync(file, kept.join('\n')); console.log('[redirects] dist/_redirects bereinigt.') }
