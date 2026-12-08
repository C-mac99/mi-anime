import { describe, expect, it } from 'vitest';
import { applyFranchiseGroups, franchiseScore, groupByRelations, obraItems } from './franchise';
import { initialState } from './defaults';
import type { Entry } from './types';

describe('franchiseScore', () => {
  it('promedia las partes calificadas', () => {
    expect(franchiseScore([{ id: 'a', score: 90, quick: false }, { id: 'b', score: 70, quick: false }], [], 2)).toEqual({ score: 80, quick: false });
  });

  it('una parte que "carrea" pesa doble', () => {
    expect(franchiseScore([{ id: 'a', score: 90, quick: false }, { id: 'b', score: 60, quick: false }], ['a'], 2).score).toBe(80);
  });

  it('ignora las sin nota; si ninguna tiene nota queda sin puntaje; solo notas rápidas se marca rápida', () => {
    expect(franchiseScore([{ id: 'a', score: null, quick: false }, { id: 'b', score: 70, quick: true }], [], 2)).toEqual({ score: 70, quick: true });
    expect(franchiseScore([{ id: 'a', score: null, quick: false }], [], 2)).toEqual({ score: null, quick: false });
  });
});

describe('groupByRelations', () => {
  it('une las obras conectadas por secuelas/precuelas aunque sea en cadena', () => {
    const entries = [{ id: 'sg', anilistId: 1 }, { id: 'sg0', anilistId: 2 }, { id: 'movie', anilistId: 3 }, { id: 'other', anilistId: 9 }];
    const rel = new Map([[1, [2]], [2, [1, 3]], [9, [99]]]);
    expect(groupByRelations(entries, rel).map((g) => g.sort())).toEqual([['movie', 'sg', 'sg0']]);
  });
});

const entry = (id: string, title: string, scores: Entry['scores'], extra: Partial<Entry> = {}): Entry =>
  ({ id, kind: 'anime', title, scores, plus: [], status: 'completado', progress: 1, addedAt: 1, ...extra });

describe('applyFranchiseGroups', () => {
  it('crea franquicias con el título de la parte más antigua y no toca las que ya tienen franquicia', () => {
    const s = initialState();
    s.entries = [entry('sg0', 'Steins;Gate 0', {}, { year: 2018 }), entry('sg', 'Steins;Gate', {}, { year: 2011 }), entry('x', 'X', {})];
    s.franchises = [{ id: 'f0', kind: 'anime', name: 'Mía', members: ['x'], carry: [] }];
    const r = applyFranchiseGroups(s, [['sg', 'sg0'], ['x', 'sg']]);
    expect(r.franchises).toHaveLength(2);
    expect(r.franchises![1]).toMatchObject({ kind: 'anime', name: 'Steins;Gate', members: ['sg', 'sg0'], carry: [] });
  });
});

describe('obraItems', () => {
  it('reemplaza las partes de cada franquicia por un solo elemento con el promedio', () => {
    const s = initialState();
    s.entries = [entry('a', 'SG', { historia: 9 }), entry('b', 'SG0', { historia: 7 }), entry('c', 'Solo', { historia: 8 })];
    s.franchises = [{ id: 'f1', kind: 'anime', name: 'Steins;Gate', members: ['a', 'b'], carry: [] }];
    const items = obraItems(s, 'anime', { over: true, plusMult: 2 });
    expect(items.map((i) => [i.id, i.name, i.fixedScore])).toEqual([['f:f1', 'Steins;Gate', 80], ['c', 'Solo', undefined]]);
    expect(items[0].href).toBe('/franquicia/f1');
  });
});
