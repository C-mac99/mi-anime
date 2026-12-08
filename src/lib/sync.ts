import { AuthError, type Api } from './api';
import { applyRemote, KNOWN_KINDS_TAG, localChanges, markPushed, stampPending, type SyncMeta } from './records';
import type { AppState } from './types';

export type SyncStatus = 'off' | 'syncing' | 'ok' | 'offline' | 'error';

export interface SyncDeps {
  api: Api;
  token: string;
  meta: SyncMeta;
  now: () => number;
  getState: () => AppState;
  update: (fn: (s: AppState) => AppState) => void;
  /** true si se cerró la sesión mientras corría: entonces no se aplica ni se sube nada. */
  cancelled?: () => boolean;
}

export interface SyncResult {
  status: SyncStatus;
  meta: SyncMeta;
  pending: number;
  error?: string;
  signedOut?: boolean;
}

/** Registros por subida: el servidor acepta hasta 200. */
export const PUSH_CHUNK = 200;
const isData = (s?: string) => !!s && s.startsWith('data:');
class Cancelled extends Error {}

/** Sube fotos guardadas como data URL y las reemplaza por su URL en la nube. */
async function uploadImages(d: SyncDeps, check: () => void) {
  const s = d.getState();
  const jobs: { url: string; apply: (url: string) => (s: AppState) => AppState }[] = [];
  for (const e of s.entries) if (isData(e.customCover)) jobs.push({ url: e.customCover!, apply: (u) => (st) => ({ ...st, entries: st.entries.map((x) => (x.id === e.id && x.customCover === e.customCover ? { ...x, customCover: u } : x)) }) });
  for (const c of s.characters) if (isData(c.customImage)) jobs.push({ url: c.customImage!, apply: (u) => (st) => ({ ...st, characters: st.characters.map((x) => (x.id === c.id && x.customImage === c.customImage ? { ...x, customImage: u } : x)) }) });
  for (const l of s.lists) for (const i of l.items) if (isData(i.customImage)) {
    jobs.push({ url: i.customImage!, apply: (u) => (st) => ({ ...st, lists: st.lists.map((x) => (x.id === l.id ? { ...x, items: x.items.map((y) => (y.id === i.id && y.customImage === i.customImage ? { ...y, customImage: u } : y)) } : x)) }) });
  }
  for (const j of jobs) {
    const url = await d.api.uploadImage(d.token, j.url);
    check();
    d.update(j.apply(url));
  }
}

/** Un ciclo completo: anotar cambios locales → fotos → bajar (gana lo más reciente) → subir lo pendiente. */
export async function runSync(d: SyncDeps): Promise<SyncResult> {
  const check = () => { if (d.cancelled?.()) throw new Cancelled(); };
  // Primero, sin tocar la red: así un cambio hecho sin conexión conserva su hora.
  let meta = stampPending(d.getState(), d.meta, d.now());
  // Versión nueva con tipos nuevos: bajar todo otra vez (lo ya igual solo se marca, no se duplica).
  if (meta.kinds !== KNOWN_KINDS_TAG) meta = { ...meta, cursor: 0, kinds: KNOWN_KINDS_TAG };
  let pendingCount = Object.keys(meta.pending ?? {}).length;
  try {
    await uploadImages(d, check);

    for (;;) {
      const { records, rev, more } = await d.api.pull(d.token, meta.cursor);
      check();
      const before = d.getState();
      const res = applyRemote(before, meta, records);
      if (res.state !== before) d.update((cur) => (cur === before ? res.state : applyRemote(cur, meta, records).state));
      meta = { ...res.meta, cursor: Math.max(res.meta.cursor, rev) };
      if (!more || !records.length) break;
    }

    meta = stampPending(d.getState(), meta, d.now());
    const changes = localChanges(d.getState(), meta, d.now());
    pendingCount = changes.length;
    for (let i = 0; i < changes.length; i += PUSH_CHUNK) {
      const chunk = changes.slice(i, i + PUSH_CHUNK);
      check();
      await d.api.push(d.token, chunk);
      meta = markPushed(meta, chunk);
      pendingCount -= chunk.length;
    }
    return { status: 'ok', meta, pending: 0 };
  } catch (e) {
    if (e instanceof Cancelled) return { status: 'off', meta: d.meta, pending: 0 };
    if (e instanceof AuthError) return { status: 'off', meta, pending: pendingCount, signedOut: true, error: e.message };
    if (e instanceof TypeError) return { status: 'offline', meta, pending: pendingCount };
    return { status: 'error', meta, pending: pendingCount, error: e instanceof Error ? e.message : String(e) };
  }
}
