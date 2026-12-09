import { describe, expect, it } from 'vitest';
import { initialState } from './defaults';
import { patchRateable, rateQueue } from './rateQueue';
import type { AppState } from './types';

function state(): AppState {
  const s = initialState();
  const all = (n: number) => Object.fromEntries(s.criteria.waifu.map((c) => [c.id, n]));
  s.characters = [
    { id: 'nada', name: 'Sin notas', origin: 'X', originType: 'anime', scores: {}, plus: [], addedAt: 1 },
    { id: 'rapida', name: 'Importada', origin: 'X', originType: 'anime', scores: {}, plus: [], quickScore: 9, addedAt: 2 },
    { id: 'media', name: 'A medias', origin: 'X', originType: 'anime', scores: { diseno: 8 }, plus: [], addedAt: 3 },
    { id: 'llena', name: 'Completa', origin: 'X', originType: 'anime', scores: all(10), plus: [], addedAt: 4 },
  ];
  return s;
}

describe('rateQueue', () => {
  it('"sin notas" trae las que no tienen ninguna nota por criterio (aunque tengan nota rápida)', () => {
    expect(rateQueue(state(), 'waifu', 'sin-notas')).toEqual(['rapida', 'nada']);
  });
  it('"incompletas" suma las que tienen criterios obligatorios sin nota', () => {
    expect(rateQueue(state(), 'waifu', 'incompletas').sort()).toEqual(['media', 'nada', 'rapida']);
  });
  it('"todas" sigue el orden del ranking', () => {
    expect(rateQueue(state(), 'waifu', 'todas')[0]).toBe('llena');
    expect(rateQueue(state(), 'waifu', 'todas')).toHaveLength(4);
  });
});

describe('patchRateable', () => {
  it('guarda la nota en la waifu, la obra, la pareja o el elemento de la lista', () => {
    let s = state();
    s.entries = [{ id: 'e', kind: 'anime', title: 'T', scores: {}, plus: [], status: 'completado', progress: 1, addedAt: 1 }];
    s.lists = [{ id: 'l', name: 'L', criteria: [], items: [{ id: 'i', name: 'I', scores: {}, plus: [], addedAt: 1 }], createdAt: 1 }];
    s.couples = [{ id: 'p', a: { characterId: 'nada', name: 'A' }, b: { characterId: 'llena', name: 'B' }, origin: '', scores: {}, plus: [], addedAt: 1 }];
    s = patchRateable(s, 'waifu', 'nada', { scores: { diseno: 7 }, plus: ['diseno'] });
    s = patchRateable(s, 'anime', 'e', { scores: { historia: 8 }, plus: [] });
    s = patchRateable(s, 'list:l', 'i', { scores: { x: 6 }, plus: [] });
    s = patchRateable(s, 'pareja', 'p', { scores: { quimica: 5 }, plus: [] });
    expect(s.characters[0]).toMatchObject({ scores: { diseno: 7 }, plus: ['diseno'] });
    expect(s.entries[0].scores).toEqual({ historia: 8 });
    expect(s.lists[0].items[0].scores).toEqual({ x: 6 });
    expect(s.couples![0].scores).toEqual({ quimica: 5 });
  });
});
