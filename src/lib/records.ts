import type { AppState, Character, Couple, Criterion, CustomList, Entry, Franchise, Settings } from './types';
import type { Snapshot } from './history';

export type RecKey = string;

export interface RemoteRecord {
  kind: string;
  id: string;
  data: unknown | null;
  deleted: boolean;
  ts: number;
  rev?: number;
}

export interface SyncMeta {
  /** Último `rev` del servidor ya aplicado. */
  cursor: number;
  /** Hash y hora de la última versión sincronizada de cada registro. */
  synced: Record<RecKey, { h: string; ts: number }>;
  /** Cambios locales aún no subidos: hash del contenido y hora en que se detectó ese contenido. */
  pending?: Record<RecKey, { h: string; ts: number }>;
  /** Tipos que conocía la versión que hizo esta sincronización (ver KNOWN_KINDS_TAG). */
  kinds?: string;
}

/** Tipos de registro que entiende esta versión de la app. Al agregar uno nuevo, súmalo aquí. */
export const KNOWN_KINDS = new Set(['entry', 'character', 'list', 'criteria', 'settings', 'pref', 'history', 'franchise', 'couple']);
/** Si cambia, la app vuelve a bajar todo una vez para recuperar lo que una versión vieja ignoró. */
export const KNOWN_KINDS_TAG = [...KNOWN_KINDS].sort().join(',');

/** Marca de tiempo para datos locales que nunca se sincronizaron: pierden contra la nube. */
const NEVER_SYNCED = 1;

const key = (kind: string, id: string): RecKey => `${kind}:${id}`;

export function toRecords(s: AppState): Map<RecKey, { kind: string; id: string; data: unknown }> {
  const m = new Map<RecKey, { kind: string; id: string; data: unknown }>();
  const put = (kind: string, id: string, data: unknown) => m.set(key(kind, id), { kind, id, data });
  for (const e of s.entries) put('entry', e.id, e);
  for (const c of s.characters) put('character', c.id, c);
  for (const l of s.lists) put('list', l.id, l);
  for (const k of ['anime', 'manga', 'waifu', 'pareja'] as const) put('criteria', k, s.criteria[k]);
  put('settings', 'main', s.settings);
  for (const [k, winner] of Object.entries(s.prefs)) put('pref', k, { winner });
  for (const [k, snaps] of Object.entries(s.history ?? {})) put('history', k, snaps);
  for (const f of s.franchises ?? []) put('franchise', f.id, f);
  for (const c of s.couples ?? []) put('couple', c.id, c);
  return m;
}

/** JSON con claves ordenadas, para que el mismo contenido dé siempre el mismo hash. */
function stable(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
  const o = v as Record<string, unknown>;
  return '{' + Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + stable(o[k])).join(',') + '}';
}

export function hashData(data: unknown): string {
  const s = stable(data);
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 ^ c, 2246822507);
  }
  return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36) + s.length.toString(36);
}

/** Cambios locales que faltan subir (los quitados viajan como borrados). */
export function localChanges(s: AppState, meta: SyncMeta, now: number): RemoteRecord[] {
  const out: RemoteRecord[] = [];
  const recs = toRecords(s);
  const tsFor = (k: RecKey, h: string) => (meta.pending?.[k]?.h === h ? meta.pending[k].ts : now);
  for (const [k, r] of recs) {
    const h = hashData(r.data);
    if (meta.synced[k]?.h === h) continue;
    out.push({ kind: r.kind, id: r.id, data: r.data, deleted: false, ts: tsFor(k, h) });
  }
  for (const k of Object.keys(meta.synced)) {
    if (recs.has(k) || meta.synced[k].h === 'deleted') continue;
    const i = k.indexOf(':');
    out.push({ kind: k.slice(0, i), id: k.slice(i + 1), data: null, deleted: true, ts: tsFor(k, 'deleted') });
  }
  return out;
}

/** Anota la hora de cada cambio local nuevo (antes de tocar la red) y olvida los que ya no están pendientes. */
export function stampPending(s: AppState, meta: SyncMeta, now: number): SyncMeta {
  const pending: NonNullable<SyncMeta['pending']> = {};
  for (const c of localChanges(s, meta, now)) {
    const k = key(c.kind, c.id);
    pending[k] = { h: c.deleted ? 'deleted' : hashData(c.data), ts: c.ts };
  }
  return { ...meta, pending };
}

/** Registra lo subido como sincronizado y limpia sus pendientes. */
export function markPushed(meta: SyncMeta, pushed: RemoteRecord[]): SyncMeta {
  const synced = { ...meta.synced };
  const pending = { ...(meta.pending ?? {}) };
  for (const r of pushed) {
    const k = key(r.kind, r.id);
    synced[k] = { h: r.deleted ? 'deleted' : hashData(r.data), ts: r.ts };
    delete pending[k];
  }
  return { ...meta, synced, pending };
}

/** Aplica cambios remotos: gana el más reciente; un cambio local pendiente más nuevo se conserva. */
export function applyRemote(s: AppState, meta: SyncMeta, remote: RemoteRecord[]): { state: AppState; meta: SyncMeta } {
  const recs = toRecords(s);
  let state = s;
  const synced = { ...meta.synced };
  const pending = { ...(meta.pending ?? {}) };
  let cursor = meta.cursor;

  for (const r of remote) {
    if (r.rev !== undefined) cursor = Math.max(cursor, r.rev);
    // Un tipo que esta versión no sabe guardar: si lo marcáramos como sincronizado, al no
    // estar en el estado se subiría como borrado (así se perdieron parejas desde una pestaña vieja).
    if (!KNOWN_KINDS.has(r.kind)) continue;
    const k = key(r.kind, r.id);
    const local = recs.get(k);
    const localHash = local ? hashData(local.data) : 'deleted';
    const dirty = synced[k] ? synced[k].h !== localHash : !!local;
    if (dirty) {
      const localTs = pending[k]?.ts ?? synced[k]?.ts ?? NEVER_SYNCED;
      if (localTs > r.ts) continue;
    }
    if (synced[k] && synced[k].ts > r.ts && !dirty) continue;
    const remoteHash = r.deleted ? 'deleted' : hashData(r.data);
    if (!dirty && remoteHash === localHash) { synced[k] = { h: remoteHash, ts: r.ts }; continue; }
    state = r.deleted ? removeRecord(state, r.kind, r.id) : putRecord(state, r.kind, r.id, r.data);
    synced[k] = { h: r.deleted ? 'deleted' : hashData(r.data), ts: r.ts };
    delete pending[k];
  }
  return { state, meta: { ...meta, cursor, synced, pending } };
}

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  const i = list.findIndex((x) => x.id === item.id);
  if (i < 0) return [...list, item];
  const next = list.slice();
  next[i] = item;
  return next;
}

function putRecord(s: AppState, kind: string, id: string, data: unknown): AppState {
  switch (kind) {
    case 'entry': return { ...s, entries: upsert(s.entries, data as Entry) };
    case 'character': return { ...s, characters: upsert(s.characters, data as Character) };
    case 'list': return { ...s, lists: upsert(s.lists, data as CustomList) };
    case 'criteria':
      if (id !== 'anime' && id !== 'manga' && id !== 'waifu' && id !== 'pareja') return s;
      return { ...s, criteria: { ...s.criteria, [id]: data as Criterion[] } };
    case 'settings': return { ...s, settings: { ...s.settings, ...(data as Settings) } };
    case 'pref': return { ...s, prefs: { ...s.prefs, [id]: (data as { winner: string }).winner } };
    case 'history': return { ...s, history: { ...(s.history ?? {}), [id]: data as Snapshot[] } };
    case 'franchise': return { ...s, franchises: upsert(s.franchises ?? [], data as Franchise) };
    case 'couple': return { ...s, couples: upsert(s.couples ?? [], data as Couple) };
    default: return s;
  }
}

function removeRecord(s: AppState, kind: string, id: string): AppState {
  switch (kind) {
    case 'entry': return { ...s, entries: s.entries.filter((x) => x.id !== id) };
    case 'character': return { ...s, characters: s.characters.filter((x) => x.id !== id) };
    case 'list': return { ...s, lists: s.lists.filter((x) => x.id !== id) };
    case 'pref': { const prefs = { ...s.prefs }; delete prefs[id]; return { ...s, prefs }; }
    case 'history': { const history = { ...(s.history ?? {}) }; delete history[id]; return { ...s, history }; }
    case 'franchise': return { ...s, franchises: (s.franchises ?? []).filter((x) => x.id !== id) };
    case 'couple': return { ...s, couples: (s.couples ?? []).filter((x) => x.id !== id) };
    default: return s;
  }
}
