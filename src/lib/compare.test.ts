import { describe, expect, it } from 'vitest';
import { compareRows } from './compare';
import { defaultWaifuCriteria } from './defaults';

const crit = defaultWaifuCriteria();
const a = { id: 'a', scores: { diseno: 12, personalidad: 8, pareja: 'na' as const }, plus: ['diseno'] };
const b = { id: 'b', scores: { diseno: 9, personalidad: 8, pareja: 10, carino: 7 }, plus: [] };
const c = { id: 'c', scores: { diseno: 9 }, plus: [] };

describe('compareRows', () => {
  it('marca al ganador de cada criterio y los empates', () => {
    const { rows } = compareRows(crit, [a, b, c]);
    const by = Object.fromEntries(rows.map((r) => [r.id, r]));
    expect(by.diseno.values).toEqual([12, 9, 9]);
    expect(by.diseno.winners).toEqual(['a']);
    expect(by.personalidad.winners).toEqual(['a', 'b']);
    expect(by.pareja.values).toEqual(['na', 10, undefined]);
    expect(by.pareja.winners).toEqual(['b']);
    expect(by.desarrollo.winners).toEqual([]);
  });

  it('cuenta cuántos criterios gana cada uno (empates no suman)', () => {
    const { wins } = compareRows(crit, [a, b, c]);
    expect(wins).toEqual({ a: 1, b: 2, c: 0 });
  });

  it('marca qué criterios tienen Plus en cada uno', () => {
    const { rows } = compareRows(crit, [a, b]);
    expect(rows.find((r) => r.id === 'diseno')!.plus).toEqual([true, false]);
  });
});
