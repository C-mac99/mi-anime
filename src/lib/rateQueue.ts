import { getCollection, patchCharacter, patchEntry, patchListItem, rankCollection } from './store';
import type { AppState, Rateable } from './types';

export type QueueFilter = 'sin-notas' | 'incompletas' | 'todas';

/**
 * Ids a calificar en serie, en el orden del ranking (y al final las sin calificar).
 * "sin-notas": ninguna nota por criterio (aunque tenga nota rápida importada).
 * "incompletas": le falta algún criterio obligatorio.
 */
export function rateQueue(s: AppState, key: string, filter: QueueFilter): string[] {
  const col = getCollection(s, key);
  if (!col) return [];
  const { ranked, unrated, special, minors } = rankCollection(s, col);
  const items = [...special.map((r) => r.item), ...ranked.map((r) => r.item), ...minors.map((r) => r.item), ...unrated];
  const required = col.criteria.filter((c) => !c.optional);
  const keep = (i: Rateable) => {
    if (filter === 'todas') return true;
    const n = Object.keys(i.scores).length;
    if (filter === 'sin-notas') return n === 0;
    return required.some((c) => i.scores[c.id] === undefined);
  };
  return items.filter(keep).map((i) => i.id);
}

/** Guarda notas y Plus en el registro real de la colección. */
export function patchRateable(s: AppState, key: string, id: string, patch: Pick<Rateable, 'scores' | 'plus'>): AppState {
  if (key === 'waifu') return patchCharacter(s, id, patch);
  if (key === 'anime' || key === 'manga') return patchEntry(s, id, patch);
  if (key === 'pareja') return { ...s, couples: (s.couples ?? []).map((c) => (c.id === id ? { ...c, ...patch } : c)) };
  if (key.startsWith('list:')) return patchListItem(s, key.slice(5), id, patch);
  return s;
}
