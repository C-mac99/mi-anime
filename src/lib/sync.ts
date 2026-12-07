import { AuthError, type Api } from './api';
import { applyRemote, localChanges, markPushed, type SyncMeta } from './records';
import type { AppState } from './types';

export type SyncStatus = 'off' | 'syncing' | 'ok' | 'offline' | 'error';

export interface SyncDeps {
  api: Api;
  token: string;
  meta: SyncMeta;
  now: () => number;
  getState: () => AppState;
  update: (fn: (s: AppState) => AppState) => void;
}

export interface SyncResult {
  status: SyncStatus;
  meta: SyncMeta;
  pending: number;
  error?: string;
  signedOut?: boolean;
}

const PAGE = 2000;
const isData = (s?: string) => !!s && s.startsWith('data:');

/** Sube fotos guardadas como data URL y las reemplaza por su URL en la nube. */
async function uploadImages(d: SyncDeps) {
  const s = d.getState();
  const jobs: { url: string; apply: (url: string) => (s: AppState) => AppState }[] = [];
  for (const e of s.entries) if (isData(e.customCover)) jobs.push({ url: e.customCover!, apply: (u) => (st) => ({ ...st, entries: st.entries.map((x) => (x.id === e.id && x.customCover === e.customCover ? { ...x, customCover: u } : x)) }) });
  for (const c of s.characters) if (isData(c.customImage)) jobs.push({ url: c.customImage!, apply: (u) => (st) => ({ ...st, characters: st.characters.map((x) => (x.id === c.id && x.customImage === c.customImage ? { ...x, customImage: u } : x)) }) });
  for (const l of s.lists) for (const i of l.items) if (isData(i.customImage)) {
    jobs.push({ url: i.customImage!, apply: (u) => (st) => ({ ...st, lists: st.lists.map((x) => (x.id === l.id ? { ...x, items: x.items.map((y) => (y.id === i.id && y.customImage === i.customImage ? { ...y, customImage: u } : y)) } : x)) }) });
  }
  for (const j of jobs) {
    const url = await d.api.uploadImage(d.token, j.url);
    d.update(j.apply(url));
  }
}

/** Un ciclo completo: fotos → bajar (gana lo más reciente) → subir lo pendiente. */
export async function runSync(d: SyncDeps): Promise<SyncResult> {
  let meta = d.meta;
  let pendingCount = 0;
  try {
    await uploadImages(d);

    for (;;) {
      const { records, rev } = await d.api.pull(d.token, meta.cursor);
      const before = d.getState();
      const res = applyRemote(before, meta, records);
      if (res.state !== before) d.update((cur) => (cur === before ? res.state : applyRemote(cur, meta, records).state));
      meta = { ...res.meta, cursor: Math.max(res.meta.cursor, records.length < PAGE ? rev : res.meta.cursor) };
      if (records.length < PAGE) break;
    }

    const now = d.now();
    const changes = localChanges(d.getState(), meta, now);
    pendingCount = changes.length;
    if (changes.length) {
      const pending = { ...(meta.pending ?? {}) };
      for (const c of changes) pending[`${c.kind}:${c.id}`] ??= c.ts;
      meta = { ...meta, pending };
      for (let i = 0; i < changes.length; i += 500) {
        const chunk = changes.slice(i, i + 500);
        await d.api.push(d.token, chunk);
        meta = markPushed(meta, chunk);
        pendingCount -= chunk.length;
      }
    }
    return { status: 'ok', meta, pending: 0 };
  } catch (e) {
    if (e instanceof AuthError) return { status: 'off', meta, pending: pendingCount, signedOut: true, error: e.message };
    if (e instanceof TypeError) return { status: 'offline', meta, pending: pendingCount };
    return { status: 'error', meta, pending: pendingCount, error: e instanceof Error ? e.message : String(e) };
  }
}
