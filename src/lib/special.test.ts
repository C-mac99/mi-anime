import { describe, expect, it } from 'vitest';
import { initialState } from './defaults';
import { getCollection, pendingTies, rankCollection } from './store';
import type { AppState } from './types';

function state(): AppState {
  const s = initialState();
  const all = (n: number) => Object.fromEntries(s.criteria.waifu.map((c) => [c.id, n]));
  s.characters = [
    { id: 'novia', name: 'Mi novia', origin: 'La vida real', originType: 'otro', scores: all(15), plus: [], addedAt: 1, special: true },
    { id: 'a', name: 'A', origin: 'X', originType: 'anime', scores: all(10), plus: [], addedAt: 2 },
    { id: 'b', name: 'B', origin: 'X', originType: 'anime', scores: all(9), plus: [], addedAt: 3 },
  ];
  return s;
}

describe('tier especial', () => {
  it('queda aparte, arriba de todo, sin mover los puestos de las demás', () => {
    const s = state();
    const r = rankCollection(s, getCollection(s, 'waifu')!);
    expect(r.ranked.map((x) => [x.item.id, x.pos])).toEqual([['a', 1], ['b', 2]]);
    expect(r.special.map((x) => x.item.id)).toEqual(['novia']);
    expect(r.special[0].score).toBeGreaterThan(100);
  });

  it('no entra en empates', () => {
    const s = state();
    s.characters[1].scores = { ...s.characters[0].scores };
    expect(pendingTies(s).filter((t) => t.a.id === 'novia' || t.b.id === 'novia')).toEqual([]);
  });
});

describe('etiqueta de tipo', () => {
  it('las Loli van aparte (fuera del conteo) aunque pasen de 100; las demás etiquetas no cambian nada', async () => {
    const s = state();
    s.characters[0].special = undefined;
    s.characters[0].ageTag = 'Loli';
    s.characters[1].ageTag = 'Milf';
    const r = rankCollection(s, getCollection(s, 'waifu')!);
    expect(r.ranked.map((x) => [x.item.id, x.pos])).toEqual([['a', 1], ['b', 2]]);
    expect(r.minors.map((x) => x.item.id)).toEqual(['novia']);
    expect(r.minors[0].score).toBeGreaterThan(100);
    expect(pendingTies(s).some((t) => t.a.id === 'novia' || t.b.id === 'novia')).toBe(false);
  });
});
