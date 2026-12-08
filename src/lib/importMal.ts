import { formatLabel, type MediaResult } from './anilist';
import type { MalItem } from './mal';
import { uid } from './store';
import type { AppState, Entry } from './types';

function findExisting(entries: Entry[], it: MalItem, m?: MediaResult) {
  return entries.find((e) => e.kind === it.kind && ((e.malId && e.malId === it.malId) || (m && e.anilistId === m.id)));
}

/** Separa lo nuevo de lo que ya está en la app. */
export function planImport(state: AppState, items: MalItem[], media: Map<number, MediaResult> = new Map()) {
  const fresh: MalItem[] = [];
  const existing: MalItem[] = [];
  for (const it of items) (findExisting(state.entries, it, media.get(it.malId)) ? existing : fresh).push(it);
  return { fresh, existing };
}

/** Agrega las obras nuevas y completa las existentes sin tocar su estado, progreso ni calificaciones. */
export function applyImport(state: AppState, items: MalItem[], media: Map<number, MediaResult>, now: number): AppState {
  const entries = state.entries.slice();
  for (const it of items) {
    const m = media.get(it.malId);
    const quick = it.score > 0 ? it.score : undefined;
    const prev = findExisting(entries, it, m);
    if (prev) {
      const i = entries.indexOf(prev);
      entries[i] = {
        ...prev,
        malId: prev.malId ?? it.malId,
        quickScore: prev.quickScore ?? quick,
        anilistId: prev.anilistId ?? m?.id,
        cover: prev.cover ?? m?.cover,
        color: prev.color ?? m?.color,
        format: prev.format ?? m?.format ?? formatLabel(it.type),
        year: prev.year ?? m?.year,
        total: prev.total ?? m?.total ?? it.total,
        genres: prev.genres?.length ? prev.genres : m?.genres.slice(0, 3),
        studio: prev.studio ?? m?.studio,
        startedAt: prev.startedAt ?? it.startedAt,
        completedAt: prev.completedAt ?? it.completedAt,
      };
      continue;
    }
    entries.push({
      id: uid(), kind: it.kind, malId: it.malId, anilistId: m?.id,
      title: m?.title ?? it.title, cover: m?.cover, color: m?.color,
      format: m?.format ?? formatLabel(it.type), year: m?.year,
      total: m?.total ?? it.total, progress: it.progress, status: it.status,
      genres: m?.genres.slice(0, 3), studio: m?.studio,
      scores: {}, plus: [], quickScore: quick, addedAt: now,
      startedAt: it.startedAt, completedAt: it.completedAt,
    });
  }
  return { ...state, entries };
}
