import { describe, expect, it } from 'vitest';
import { answerDuel, applyGroupOrder, currentDuel, finalOrder, quickGroups, reconcile, startSession } from './duels';
import { initialState } from './defaults';

describe('sesión de duelos (inserción binaria)', () => {
  it('ordena según la preferencia con pocas comparaciones', () => {
    const truth = ['e', 'b', 'a', 'd', 'c', 'g', 'f', 'h']; // preferencia real del dueño
    let s = startSession(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    let duels = 0;
    for (let d = currentDuel(s); d; d = currentDuel(s)) {
      duels++;
      const winner = truth.indexOf(d.a) < truth.indexOf(d.b) ? d.a : d.b;
      s = answerDuel(s, winner);
    }
    expect(finalOrder(s)).toEqual(truth);
    expect(duels).toBeLessThanOrEqual(17); // ~n·log2(n)
  });

  it('mientras no termina, las ya ordenadas van primero y el resto conserva su orden', () => {
    let s = startSession(['a', 'b', 'c', 'd']);
    s = answerDuel(s, currentDuel(s)!.a === 'b' ? 'b' : currentDuel(s)!.b); // b gana a a
    expect(finalOrder(s)).toEqual(['b', 'a', 'c', 'd']);
  });

  it('reconcile quita los que ya no están y agrega los nuevos al final de los pendientes', () => {
    let s = startSession(['a', 'b', 'c']);
    s = answerDuel(s, 'b');
    const r = reconcile(s, ['b', 'c', 'z']);
    expect(finalOrder(r)).toEqual(['b', 'c', 'z']);
    expect(currentDuel(r)).not.toBeNull();
  });
});

describe('quickGroups y applyGroupOrder', () => {
  const st = () => {
    const s = initialState();
    const ch = (id: string, q?: number, rank?: number, scores = {}) => ({ id, name: id, origin: 'x', originType: 'anime' as const, plus: [], addedAt: 1, scores, quickScore: q, quickRank: rank });
    s.characters = [ch('a', 8.5, 5), ch('b', 8.5, 3), ch('c', 8.5, 9), ch('r', 8.5, 1, { diseno: 9 }), ch('s', 9.5, 0), ch('t', 9.5, 2)];
    return s;
  };

  it('agrupa las de nota rápida igual (sin criterios calificados), en su orden actual', () => {
    const g = quickGroups(st(), 'waifu');
    expect(g.map((x) => [x.score, x.ids])).toEqual([[9.5, ['s', 't']], [8.5, ['b', 'a', 'c']]]);
  });

  it('guarda el nuevo orden en quickRank sin tocar notas', () => {
    const s = applyGroupOrder(st(), 'waifu', ['c', 'a', 'b']);
    const by = Object.fromEntries(s.characters.map((c) => [c.id, c.quickRank]));
    expect(by.c! < by.a! && by.a! < by.b!).toBe(true);
    expect(s.characters.find((c) => c.id === 'c')!.quickScore).toBe(8.5);
    expect(quickGroups(s, 'waifu')[1].ids).toEqual(['c', 'a', 'b']);
  });
});
