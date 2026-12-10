import type { Criterion, Rateable } from './types';

export interface ScoreOptions {
  /** Sobrepuntuación: si es false, toda nota > 10 cuenta como 10. */
  over: boolean;
  /** Notas negativas: si es false, toda nota bajo 0 cuenta como 0. Por defecto true. */
  under?: boolean;
  /** Criterios apagados en esta vista. */
  disabled?: Set<string>;
  /** Pesos alternativos para esta vista (id → peso). */
  weights?: Record<string, number>;
  plusMult: number;
  /** Ranking por un solo criterio: el puntaje es esa nota ×10 (sin nota rápida ni fija). */
  only?: string;
}

export interface ScoreResult {
  score: number | null;
  /** Cuántos criterios (que no son opcionales) faltan por calificar */
  missing: number;
  /** Peso efectivo de cada criterio (0–1) para este elemento */
  effective: Record<string, number>;
  /** true si el puntaje sale de la nota rápida (no hay ningún criterio calificado). */
  quick: boolean;
}

export function computeScore(item: Rateable, criteria: Criterion[], opts: ScoreOptions): ScoreResult {
  if (opts.only) {
    const v = item.fixedScore === undefined ? item.scores[opts.only] : undefined;
    if (v === undefined || v === 'na') return { score: null, missing: 1, effective: {}, quick: false };
    let val = opts.over ? v : Math.min(v, 10);
    if (opts.under === false) val = Math.max(val, 0);
    return { score: val * 10, missing: 0, effective: { [opts.only]: 1 }, quick: false };
  }
  if (item.fixedScore !== undefined) return { score: item.fixedScore, missing: 0, effective: {}, quick: !!item.fixedQuick };
  let num = 0, den = 0, missing = 0, rated = 0;
  const used: Record<string, number> = {};
  for (const c of criteria) {
    const v = item.scores[c.id];
    if (v === undefined) { if (!c.optional) missing++; continue; }
    if (v === 'na') continue;
    rated++;
    if (opts.disabled?.has(c.id)) continue;
    const base = opts.weights?.[c.id] ?? c.weight;
    const w = base * (item.plus.includes(c.id) ? opts.plusMult : 1);
    if (w <= 0) continue;
    let val = opts.over ? v : Math.min(v, 10);
    if (opts.under === false) val = Math.max(val, 0);
    num += val * w;
    den += w;
    used[c.id] = w;
  }
  const effective: Record<string, number> = {};
  for (const k in used) effective[k] = used[k] / den;
  if (rated === 0 && item.quickScore && item.quickScore > 0) {
    return { score: item.quickScore * 10, missing, effective, quick: true };
  }
  return { score: den ? (num / den) * 10 : null, missing, effective, quick: false };
}

/** Nota de un criterio a partir del puntaje ×10: 15, 9.5… */
export const fmtNote = (score: number | null | undefined) => (score === null || score === undefined ? '—' : String(Math.round(score) / 10));

export const fmt = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toFixed(1));

export const prefKey = (col: string, a: string, b: string) => {
  const [x, y] = a < b ? [a, b] : [b, a];
  return `${col}:${x}|${y}`;
};

export interface Ranked<T> { item: T; score: number; pos: number; tied: boolean; quick: boolean }

const EPS = 1e-9;

/** Ordena por puntaje y aplica tus desempates guardados. */
export function rankItems<T extends Rateable>(
  items: T[], criteria: Criterion[], opts: ScoreOptions, col: string, prefs: Record<string, string>,
): { ranked: Ranked<T>[]; unrated: T[]; ties: [T, T][] } {
  const scored: { item: T; score: number; quick: boolean }[] = [];
  const unrated: T[] = [];
  for (const it of items) {
    const r = computeScore(it, criteria, opts);
    if (r.score === null) unrated.push(it); else scored.push({ item: it, score: r.score, quick: r.quick });
  }
  scored.sort((a, b) => {
    if (Math.abs(a.score - b.score) > EPS) return b.score - a.score;
    // Las notas rápidas empatadas no se preguntan: mantienen el orden de su lista de origen.
    if (a.quick || b.quick) return (a.item.quickRank ?? Infinity) - (b.item.quickRank ?? Infinity) || Number(b.quick) - Number(a.quick);
    const w = prefs[prefKey(col, a.item.id, b.item.id)];
    if (w === a.item.id) return -1;
    if (w === b.item.id) return 1;
    return 0;
  });
  const ties: [T, T][] = [];
  const ranked = scored.map((s, i) => {
    const prev = scored[i - 1], next = scored[i + 1];
    const real = (x?: { quick: boolean }) => !!x && !x.quick && !s.quick;
    const tiedPrev = real(prev) && Math.abs(prev.score - s.score) <= EPS;
    const tiedNext = real(next) && Math.abs(next.score - s.score) <= EPS;
    if (tiedNext && !prefs[prefKey(col, s.item.id, next.item.id)]) ties.push([s.item, next.item]);
    return { item: s.item, score: s.score, pos: i + 1, tied: tiedPrev || tiedNext, quick: s.quick };
  });
  return { ranked, unrated, ties };
}
