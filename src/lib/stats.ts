import { TIERS, tierLabel } from './defaults';
import { baselineFor, movementOf } from './history';
import { computeScore, type ScoreOptions } from './scoring';
import { defaultOpts, getCollection, rankCollection } from './store';
import type { AppState, Entry, EntryKind, Status } from './types';

const STATUSES: Status[] = ['viendo', 'completado', 'pendiente', 'pausa', 'abandonado'];

export function summary(s: AppState) {
  const count = (kind: EntryKind) => Object.fromEntries(STATUSES.map((st) => [st, s.entries.filter((e) => e.kind === kind && e.status === st).length])) as Record<Status, number>;
  const sum = (kind: EntryKind) => s.entries.filter((e) => e.kind === kind).reduce((n, e) => n + (e.progress || 0), 0);
  return {
    anime: count('anime'), manga: count('manga'),
    episodes: sum('anime'), chapters: sum('manga'),
    waifus: s.characters.length, couples: (s.couples ?? []).length,
    belleza: s.characters.filter((c) => c.plus.includes('diseno')).length,
  };
}

function scored(s: AppState, kind: EntryKind, opts: ScoreOptions) {
  const crit = s.criteria[kind];
  return s.entries.filter((e) => e.kind === kind).map((e) => ({ e, score: computeScore(e, crit, opts).score }));
}

/** Promedio por grupo (género, estudio…), solo con lo calificado. De mayor a menor; a igual promedio, más obras primero. */
export function groupAverages(s: AppState, kind: EntryKind, opts: ScoreOptions, keys: (e: Entry) => string[]) {
  const acc = new Map<string, { sum: number; n: number }>();
  for (const { e, score } of scored(s, kind, opts)) {
    if (score === null) continue;
    for (const k of keys(e)) { const a = acc.get(k) ?? { sum: 0, n: 0 }; a.sum += score; a.n++; acc.set(k, a); }
  }
  return [...acc.entries()].map(([name, a]) => ({ name, avg: Math.round((a.sum / a.n) * 10) / 10, n: a.n }))
    .sort((x, y) => y.avg - x.avg || y.n - x.n || x.name.localeCompare(y.name));
}

/** Nota promedio que pones en cada criterio. */
export function criterionAverages(s: AppState, key: 'anime' | 'manga' | 'waifu' | 'pareja') {
  const items = key === 'waifu' ? s.characters : key === 'pareja' ? s.couples ?? [] : s.entries.filter((e) => e.kind === key);
  return s.criteria[key].map((c) => {
    const vals = items.map((i) => i.scores[c.id]).filter((v): v is number => typeof v === 'number');
    return { id: c.id, name: c.name, n: vals.length, avg: vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null };
  });
}

/** Cuántas hay en cada tier (solo los tiers con alguna), en el orden de los tiers. */
export function tierDistribution(s: AppState, colKey: string, opts?: ScoreOptions) {
  const col = getCollection(s, colKey);
  if (!col) return [];
  const ranked = rankCollection(s, col, opts ?? defaultOpts(s)).ranked;
  const counts = new Map<string, number>();
  for (const r of ranked) { const l = tierLabel(r.score, r.pos); counts.set(l, (counts.get(l) ?? 0) + 1); }
  const stepLabel = (t: (typeof TIERS)[number]) => (t.letter.startsWith('EX') || t.letter === 'NEG' || t.sym === '•' ? t.letter : t.letter + (t.sym === '+' ? '+' : '−'));
  const order = TIERS.map((t) => ({ label: stepLabel(t), color: t.color, n: counts.get(stepLabel(t)) ?? 0 })).filter((o) => o.n > 0);
  return order;
}

/** Por año: cuántas obras tienes y su promedio (de las calificadas). */
export function byYear(s: AppState, kind: EntryKind, opts: ScoreOptions) {
  const acc = new Map<number, { n: number; sum: number; rated: number }>();
  for (const { e, score } of scored(s, kind, opts)) {
    if (!e.year) continue;
    const a = acc.get(e.year) ?? { n: 0, sum: 0, rated: 0 };
    a.n++;
    if (score !== null) { a.sum += score; a.rated++; }
    acc.set(e.year, a);
  }
  return [...acc.entries()].sort((x, y) => x[0] - y[0])
    .map(([year, a]) => ({ year, n: a.n, avg: a.rated ? Math.round((a.sum / a.rated) * 10) / 10 : null }));
}

/** Las que más subieron y bajaron respecto de hace `days` días. */
export function movers(s: AppState, colKey: string, today: string, days: number, limit = 5) {
  const col = getCollection(s, colKey);
  const base = baselineFor(s.history?.[colKey] ?? [], today, days);
  if (!col || !base) return { up: [], down: [] };
  const moves = rankCollection(s, col).ranked.map((r) => {
    const m = movementOf(base, r.item.id, r.pos);
    return { id: r.item.id, name: r.item.name, image: r.item.image, href: r.item.href, pos: r.pos, delta: m && 'delta' in m ? m.delta : 0 };
  });
  return {
    up: moves.filter((m) => m.delta > 0).sort((a, b) => b.delta - a.delta || a.pos - b.pos).slice(0, limit),
    down: moves.filter((m) => m.delta < 0).sort((a, b) => a.delta - b.delta || a.pos - b.pos).slice(0, limit),
  };
}
