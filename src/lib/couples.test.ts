import { describe, expect, it } from 'vitest';
import { initialState } from './defaults';
import { couplesOf, coupleName } from './couples';
import { applyRemote, toRecords } from './records';
import { getCollection, allCollectionKeys } from './store';
import type { Couple } from './types';

const couple = (id: string, a: Couple['a'], b: Couple['b'], scores = {}): Couple => ({ id, a, b, origin: 'Steins;Gate', scores, plus: [], addedAt: 1 });

describe('parejas', () => {
  it('tienen criterios propios por defecto (con final opcional)', () => {
    const c = initialState().criteria.pareja;
    expect(c.map((x) => x.name)).toEqual(['Química', 'Desarrollo de la relación', 'Final / desenlace', 'Momentos memorables', 'Cariño personal']);
    expect(c.find((x) => x.id === 'final')!.optional).toBe(true);
  });

  it('son una colección más del ranking, con nombre "A × B" y dos fotos', () => {
    const s = initialState();
    s.characters = [{ id: 'k', name: 'Kurisu Makise', origin: 'Steins;Gate', originType: 'anime', image: 'k.png', scores: {}, plus: [], addedAt: 1 }];
    s.couples = [couple('p1', { name: 'Rintarou Okabe', image: 'o.png' }, { characterId: 'k', name: 'Kurisu' }, { quimica: 10 })];
    expect(allCollectionKeys(s)).toContain('pareja');
    const col = getCollection(s, 'pareja')!;
    expect(col.items[0]).toMatchObject({ id: 'p1', name: 'Rintarou Okabe × Kurisu Makise', image: 'o.png', image2: 'k.png', href: '/pareja/p1', sub: 'Steins;Gate' });
    expect(coupleName(s, s.couples[0])).toBe('Rintarou Okabe × Kurisu Makise');
  });

  it('se encuentran las parejas de una waifu por id o por AniList', () => {
    const s = initialState();
    s.couples = [couple('p1', { name: 'Okabe' }, { characterId: 'k', name: 'Kurisu' }), couple('p2', { name: 'Bell' }, { anilistId: 7, name: 'Ais' }), couple('p3', { name: 'X' }, { name: 'Y' })];
    expect(couplesOf(s, { id: 'k' }).map((c) => c.id)).toEqual(['p1']);
    expect(couplesOf(s, { id: 'zz', anilistId: 7 }).map((c) => c.id)).toEqual(['p2']);
  });

  it('se sincronizan (parejas y sus criterios)', () => {
    const s = initialState();
    s.couples = [couple('p1', { name: 'Okabe' }, { name: 'Kurisu' })];
    s.criteria.pareja[0].weight = 99;
    const recs = toRecords(s);
    expect(recs.has('couple:p1')).toBe(true);
    expect(recs.has('criteria:pareja')).toBe(true);
    const { state } = applyRemote(initialState(), { cursor: 0, synced: {} }, [...recs.values()].map((r) => ({ ...r, deleted: false, ts: 5 })));
    expect(state.couples).toEqual(s.couples);
    expect(state.criteria.pareja[0].weight).toBe(99);
  });
});
