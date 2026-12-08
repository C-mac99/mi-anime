import { computeScore, type ScoreOptions } from './scoring';
import { getCollection, uid, type CollectionItem } from './store';
import type { AppState, EntryKind, Franchise } from './types';

/** Promedio de las partes con nota; las que "carrean" pesan `mult` veces. */
export function franchiseScore(parts: { id: string; score: number | null; quick: boolean }[], carry: string[], mult: number) {
  let num = 0, den = 0, allQuick = true;
  for (const p of parts) {
    if (p.score === null) continue;
    const w = carry.includes(p.id) ? mult : 1;
    num += p.score * w; den += w;
    if (!p.quick) allQuick = false;
  }
  return den ? { score: num / den, quick: allQuick } : { score: null, quick: false };
}

/** Grupos de obras conectadas por relaciones de AniList (en cadena), solo entre las que están en tu lista. */
export function groupByRelations(entries: { id: string; anilistId?: number }[], relations: Map<number, number[]>): string[][] {
  const byAni = new Map(entries.filter((e) => e.anilistId).map((e) => [e.anilistId!, e.id]));
  const parent = new Map(entries.map((e) => [e.id, e.id]));
  const find = (x: string): string => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x)!)!); x = parent.get(x)!; } return x; };
  for (const [ani, rels] of relations) {
    const a = byAni.get(ani);
    if (!a) continue;
    for (const r of rels) { const b = byAni.get(r); if (b) parent.set(find(a), find(b)); }
  }
  const groups = new Map<string, string[]>();
  for (const e of entries) { const root = find(e.id); groups.set(root, [...(groups.get(root) ?? []), e.id]); }
  return [...groups.values()].filter((g) => g.length > 1);
}

/** Crea franquicias para los grupos, sin tocar obras que ya estén en una. Nombre: la parte más antigua. */
export function applyFranchiseGroups(state: AppState, groups: string[][]): AppState {
  const franchises = [...(state.franchises ?? [])];
  const taken = new Set(franchises.flatMap((f) => f.members));
  for (const g of groups) {
    const members = g.filter((id) => !taken.has(id));
    if (members.length < 2) continue;
    const entries = members.map((id) => state.entries.find((e) => e.id === id)!).filter(Boolean);
    const first = [...entries].sort((a, b) => (a.year ?? Infinity) - (b.year ?? Infinity))[0];
    franchises.push({ id: uid(), kind: first.kind, name: first.title, members, carry: [] });
    members.forEach((id) => taken.add(id));
  }
  return { ...state, franchises };
}

/** Elementos del ranking "por obra": una entrada por franquicia (con su promedio) más las obras sueltas. */
export function obraItems(state: AppState, kind: EntryKind, opts: ScoreOptions): CollectionItem[] {
  const col = getCollection(state, kind);
  if (!col) return [];
  const byId = new Map(col.items.map((i) => [i.id, i]));
  const inFranchise = new Set<string>();
  const out: CollectionItem[] = [];
  for (const f of state.franchises ?? []) {
    if (f.kind !== kind) continue;
    const parts = f.members.map((id) => byId.get(id)).filter((x): x is CollectionItem => !!x);
    if (!parts.length) continue;
    parts.forEach((p) => inFranchise.add(p.id));
    const fs = franchiseScore(parts.map((p) => { const r = computeScore(p, col.criteria, opts); return { id: p.id, score: r.score, quick: r.quick }; }), f.carry, opts.plusMult);
    out.push({
      id: 'f:' + f.id, name: f.name, sub: `Obra completa · ${parts.length} partes`, image: f.cover ?? parts[0].image,
      href: '/franquicia/' + f.id, scores: {}, plus: [], fixedScore: fs.score ?? undefined, fixedQuick: fs.quick,
    });
  }
  for (const it of col.items) if (!inFranchise.has(it.id)) out.push(it);
  return out;
}
