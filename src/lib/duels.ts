import { getCollection } from './store';
import type { AppState, Rateable } from './types';

/** Sesión de duelos de un grupo: inserción binaria guiada por las elecciones del dueño. */
export interface DuelSession {
  sorted: string[];
  pending: string[];
  lo: number;
  hi: number;
}

export function startSession(ids: string[]): DuelSession {
  if (!ids.length) return { sorted: [], pending: [], lo: 0, hi: 0 };
  return { sorted: [ids[0]], pending: ids.slice(1), lo: 0, hi: 1 };
}

export function currentDuel(s: DuelSession): { a: string; b: string } | null {
  if (!s.pending.length || !s.sorted.length) return null;
  const mid = Math.floor((s.lo + s.hi) / 2);
  return { a: s.pending[0], b: s.sorted[Math.min(mid, s.sorted.length - 1)] };
}

export function answerDuel(s: DuelSession, winner: string): DuelSession {
  const cand = s.pending[0];
  if (cand === undefined) return s;
  const mid = Math.floor((s.lo + s.hi) / 2);
  let { lo, hi } = s;
  if (winner === cand) hi = mid; else lo = mid + 1;
  if (lo < hi) return { ...s, lo, hi };
  const sorted = [...s.sorted.slice(0, lo), cand, ...s.sorted.slice(lo)];
  return { sorted, pending: s.pending.slice(1), lo: 0, hi: sorted.length };
}

/** Orden actual: primero las ya ordenadas, después las pendientes en su orden. */
export const finalOrder = (s: DuelSession) => [...s.sorted, ...s.pending];

export const progress = (s: DuelSession) => ({ done: s.sorted.length, total: s.sorted.length + s.pending.length });

/** Ajusta la sesión si el grupo cambió (se calificó, borró o agregó alguien). */
export function reconcile(s: DuelSession, ids: string[]): DuelSession {
  const set = new Set(ids);
  const sorted = s.sorted.filter((id) => set.has(id));
  const known = new Set([...s.sorted, ...s.pending]);
  const pending = [...s.pending.filter((id) => set.has(id)), ...ids.filter((id) => !known.has(id))];
  if (!sorted.length && pending.length) return startSession(pending);
  return { sorted, pending, lo: 0, hi: sorted.length };
}

export interface QuickGroup { key: string; score: number; ids: string[]; names: Record<string, string> }

const rated = (it: Rateable) => Object.values(it.scores).some((v) => typeof v === 'number');

/** Grupos de elementos empatados por nota rápida (sin criterios calificados), en su orden actual. */
export function quickGroups(state: AppState, colKey: string): QuickGroup[] {
  const col = getCollection(state, colKey);
  if (!col) return [];
  const by = new Map<number, typeof col.items>();
  for (const it of col.items) {
    if (rated(it) || !it.quickScore || it.quickScore <= 0) continue;
    by.set(it.quickScore, [...(by.get(it.quickScore) ?? []), it]);
  }
  return [...by.entries()]
    .filter(([, items]) => items.length > 1)
    .sort((a, b) => b[0] - a[0])
    .map(([score, items]) => {
      const ordered = items.map((it, i) => ({ it, i })).sort((x, y) => (x.it.quickRank ?? Infinity) - (y.it.quickRank ?? Infinity) || x.i - y.i).map((x) => x.it);
      return { key: `${colKey}:${score}`, score, ids: ordered.map((x) => x.id), names: Object.fromEntries(ordered.map((x) => [x.id, x.name])) };
    });
}

/** Guarda un orden dentro del grupo cambiando solo quickRank. */
export function applyGroupOrder(state: AppState, colKey: string, ids: string[]): AppState {
  const ranks = new Map<string, number>();
  const pool: Rateable[] =
    colKey === 'waifu' ? state.characters
    : colKey === 'anime' || colKey === 'manga' ? state.entries
    : state.lists.find((l) => 'list:' + l.id === colKey)?.items ?? [];
  const existing = pool.filter((x) => ids.includes(x.id)).map((x) => x.quickRank).filter((r): r is number => Number.isFinite(r));
  const base = existing.length ? Math.min(...existing) : 0;
  ids.forEach((id, i) => ranks.set(id, base + i));
  const fix = <T extends Rateable>(x: T): T => (ranks.has(x.id) && x.quickRank !== ranks.get(x.id) ? { ...x, quickRank: ranks.get(x.id) } : x);
  if (colKey === 'waifu') return { ...state, characters: state.characters.map(fix) };
  if (colKey === 'anime' || colKey === 'manga') return { ...state, entries: state.entries.map(fix) };
  return { ...state, lists: state.lists.map((l) => ('list:' + l.id === colKey ? { ...l, items: l.items.map(fix) } : l)) };
}
