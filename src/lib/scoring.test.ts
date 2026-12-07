import { describe, expect, it } from 'vitest';
import { defaultAnimeCriteria } from './defaults';
import { computeScore } from './scoring';

const crit = defaultAnimeCriteria();
const opts = { over: true, plusMult: 2 };

describe('nota rápida', () => {
  it('sin criterios calificados usa la nota rápida × 10 y la marca', () => {
    const r = computeScore({ id: 'a', scores: {}, plus: [], quickScore: 8.5 }, crit, opts);
    expect(r.score).toBe(85);
    expect(r.quick).toBe(true);
  });

  it('con un criterio calificado manda el puntaje ponderado', () => {
    const r = computeScore({ id: 'a', scores: { historia: 7 }, plus: [], quickScore: 10 }, crit, opts);
    expect(r.score).toBe(70);
    expect(r.quick).toBe(false);
  });

  it('sin nota rápida ni criterios queda sin puntaje', () => {
    expect(computeScore({ id: 'a', scores: {}, plus: [], quickScore: 0 }, crit, opts).score).toBeNull();
    expect(computeScore({ id: 'a', scores: {}, plus: [] }, crit, opts).score).toBeNull();
  });

  it('los criterios marcados "No aplica" no cuentan como calificados', () => {
    const r = computeScore({ id: 'a', scores: { romance: 'na' }, plus: [], quickScore: 9 }, crit, opts);
    expect(r.score).toBe(90);
    expect(r.quick).toBe(true);
  });
});

describe('empates con nota rápida', () => {
  it('no piden desempate y respetan el orden original de la lista', async () => {
    const { rankItems } = await import('./scoring');
    const items = [
      { id: 'b', scores: {}, plus: [], quickScore: 9.4, quickRank: 2 },
      { id: 'a', scores: {}, plus: [], quickScore: 9.4, quickRank: 1 },
      { id: 'c', scores: {}, plus: [], quickScore: 9.4 },
    ];
    const r = rankItems(items, crit, opts, 'waifu', {});
    expect(r.ranked.map((x) => x.item.id)).toEqual(['a', 'b', 'c']);
    expect(r.ties).toEqual([]);
    expect(r.ranked.every((x) => !x.tied)).toBe(true);
  });

  it('un empate real entre calificaciones sí pide desempate', async () => {
    const { rankItems } = await import('./scoring');
    const items = [{ id: 'x', scores: { historia: 8 }, plus: [] }, { id: 'y', scores: { historia: 8 }, plus: [] }];
    expect(rankItems(items, crit, opts, 'anime', {}).ties).toHaveLength(1);
  });
});
