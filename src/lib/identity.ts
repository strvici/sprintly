/** Sentinel für den lokalen Modus (ohne Login). Darf NIE an Supabase gesendet werden. */
export const LOCAL_USER = 'local'

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID_RE.test(v)
