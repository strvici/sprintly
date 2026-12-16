# Sprintly – Backlog + Sprints als PWA

Persönlicher Todo-Manager: Aufgaben im Backlog sammeln, per Drag-and-drop in Sprints planen.
Läuft als installierbare PWA auf Windows, iOS und Android, offline-fähig, synchronisiert über Supabase.

## Schnellstart lokal (ohne Backend)
```bash
npm install
npm run dev        # http://localhost:5173
```
Ohne `.env` läuft die App im **lokalen Modus** (kein Login, Daten nur in diesem Browser).

## Einrichtung mit Sync (ca. 20 Min., alles kostenlos)

### 1. Supabase (Datenbank + Login)
1. Konto auf https://supabase.com anlegen → **New project** (Region: Frankfurt).
2. **SQL Editor → New query**: Inhalt von `supabase/schema.sql` einfügen → **Run**.
3. **Project Settings → API**: `Project URL` und `anon public` Key kopieren.
4. **Dein Konto anlegen:** Die App hat bewusst keine Registrierung. Lege dich im Dashboard an:
   **Authentication → Users → Add user → Create new user** (E-Mail + Passwort, „Auto Confirm User“ anhaken).
5. **Registrierung serverseitig sperren:** **Authentication → Sign In / Providers → „Allow new users to sign up“ ausschalten** (Save).
   Danach kann niemand mehr über die Auth-API ein Konto erstellen; deine Anmeldung funktioniert weiter.

### 2. Konfiguration
```bash
cp .env.example .env     # dann URL und Key eintragen
```

### 3. Hosting (eine Variante wählen)
**Cloudflare Pages** (empfohlen): Repo auf GitHub pushen → Cloudflare Dashboard → Workers & Pages → Create → Pages → Repo verbinden.
Build command `npm run build`, Output `dist`, Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.

**Vercel**: Repo importieren, Framework „Vite“, dieselben zwei Environment Variables.

### 4. Installieren
- **Windows:** URL in Edge/Chrome öffnen → Symbol „App installieren“ in der Adressleiste (oder Einstellungen → Installieren).
- **iPhone/iPad:** In **Safari** öffnen → Teilen → **Zum Home-Bildschirm**.
- **Android:** Chrome → Menü → App installieren.

## Bedienung
- `N` oder `+`: neue Aufgabe. Schnellerfassung: `Steuer machen !hoch #Haushalt morgen`
- **Backlog** sammeln → **Sprint-Planung**: Aufgaben links aus dem Backlog nach rechts in den Sprint ziehen (am Handy am Griff ⋮⋮ ziehen).
- **Aktueller Sprint**: Liste oder Board, Fortschritt, Abschließen (offene Aufgaben → Backlog oder nächster Sprint).

## Technik
Vite + React + TypeScript, Tailwind, dnd-kit, Dexie (IndexedDB), Supabase (Postgres, Auth, Realtime), vite-plugin-pwa.

**Sync:** Die UI liest/schreibt immer lokal (IndexedDB). Jede Änderung landet in einer Outbox und wird bei Verbindung per Upsert an Supabase geschickt; neue Änderungen anderer Geräte kommen per Realtime + Cursor (`synced_at`). Konflikte: *Last write wins* pro Datensatz (auch serverseitig per Trigger). Löschen ist „weich“ (`deleted_at`) → Papierkorb.

## Bekannte Grenzen
- iOS: Hintergrund-Sync gibt es nicht – die App synchronisiert beim Öffnen und per Realtime, solange sie läuft.
- Erinnerungen erscheinen aktuell, solange die App geöffnet ist. Echtes Web-Push (App geschlossen) und der Kalender-Sync (ICS-Feed, später Google/Outlook) sind die nächsten Meilensteine.
- Supabase-Free pausiert Projekte nach ~1 Woche Inaktivität (Klick im Dashboard reaktiviert).
