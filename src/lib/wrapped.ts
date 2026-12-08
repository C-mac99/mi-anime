import { baselineFor } from './history';
import { computeScore } from './scoring';
import { defaultOpts, getCollection, rankCollection, type CollectionItem } from './store';
import type { AppState } from './types';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export interface Pick { name: string; score: number; image?: string; image2?: string; href: string }

const pick = (it: CollectionItem, score: number): Pick => ({ name: it.name, score, image: it.image, image2: it.image2, href: it.href });

/** Tu año en resumen. Lo terminado se cuenta por fecha de fin; las waifus, por fecha en que las agregaste. */
export function wrapped(s: AppState, year: number) {
  const inYear = (d?: string) => !!d && d.startsWith(String(year));
  const opts = defaultOpts(s);
  const done = s.entries.filter((e) => inYear(e.completedAt));
  const animeDone = done.filter((e) => e.kind === 'anime');

  const months = new Map<number, number>();
  for (const e of done) { const m = Number(e.completedAt!.slice(5, 7)) - 1; months.set(m, (months.get(m) ?? 0) + 1); }
  const best = [...months.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];

  const genres = new Map<string, number>();
  for (const e of animeDone) for (const g of e.genres ?? []) genres.set(g, (genres.get(g) ?? 0) + 1);
  const topG = [...genres.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];

  const animeCol = getCollection(s, 'anime')!;
  const scoredDone = animeDone
    .map((e) => ({ e, sc: computeScore(e, s.criteria.anime, opts).score }))
    .filter((x): x is { e: typeof x.e; sc: number } => x.sc !== null)
    .sort((a, b) => b.sc - a.sc);
  const topAnimeItem = scoredDone[0] ? animeCol.items.find((i) => i.id === scoredDone[0].e.id) : undefined;

  const waifuCol = getCollection(s, 'waifu')!;
  const ranked = rankCollection(s, waifuCol).ranked;
  const addedThisYear = new Set(s.characters.filter((c) => new Date(c.addedAt).getFullYear() === year).map((c) => c.id));
  const topNew = ranked.find((r) => addedThisYear.has(r.item.id));
  const base = baselineFor(s.history?.waifu ?? [], `${year}-01-01`, 0) ?? (s.history?.waifu ?? []).find((h) => h.day.startsWith(String(year)));
  const basePos = (id: string) => { const i = base?.order.indexOf(id) ?? -1; return i < 0 ? null : i + 1; };
  const rises = base ? ranked.map((r) => ({ r, delta: (basePos(r.item.id) ?? base.order.length + 1) - r.pos })).sort((a, b) => b.delta - a.delta) : [];

  return {
    year,
    animeDone: animeDone.length,
    mangaDone: done.filter((e) => e.kind === 'manga').length,
    episodes: animeDone.reduce((n, e) => n + (e.total ?? e.progress ?? 0), 0),
    busiestMonth: best ? { month: MONTHS[best[0]], n: best[1] } : null,
    topGenre: topG ? { name: topG[0], n: topG[1] } : null,
    topAnime: topAnimeItem ? pick(topAnimeItem, scoredDone[0].sc) : null,
    waifusAdded: addedThisYear.size,
    topNewWaifu: topNew ? pick(topNew.item, topNew.score) : null,
    topWaifu: ranked[0] ? pick(ranked[0].item, ranked[0].score) : null,
    newTop3Waifus: ranked.filter((r) => r.pos <= 3 && r.score >= 100 && (basePos(r.item.id) ?? Infinity) > 3).map((r) => pick(r.item, r.score)),
    biggestWaifuRise: rises[0] && rises[0].delta > 0 ? { ...pick(rises[0].r.item, rises[0].r.score), delta: rises[0].delta, pos: rises[0].r.pos } : null,
    topCouple: (() => { const c = getCollection(s, 'pareja'); const r = c ? rankCollection(s, c).ranked[0] : undefined; return r ? pick(r.item, r.score) : null; })(),
  };
}

export type Wrapped = ReturnType<typeof wrapped>;
