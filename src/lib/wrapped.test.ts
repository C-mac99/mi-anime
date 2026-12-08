import { describe, expect, it } from 'vitest';
import { initialState } from './defaults';
import { wrapped } from './wrapped';
import type { Entry } from './types';

const e = (id: string, h: number, extra: Partial<Entry> = {}): Entry =>
  ({ id, kind: 'anime', title: id.toUpperCase(), scores: { historia: h }, plus: [], status: 'completado', progress: 12, total: 12, addedAt: 1, ...extra });

function st() {
  const s = initialState();
  s.entries = [
    e('a', 9, { completedAt: '2026-03-10', genres: ['Drama', 'Sci-Fi'] }),
    e('b', 10, { completedAt: '2026-03-20', genres: ['Drama'], total: 24 }),
    e('c', 8, { completedAt: '2026-07-01', genres: ['Comedy'] }),
    e('old', 10, { completedAt: '2025-12-31', genres: ['Comedy'] }),
    e('m', 7, { kind: 'manga', completedAt: '2026-03-02' }),
  ];
  const ch = (id: string, d: number, added: number) => ({ id, name: id, origin: 'x', originType: 'anime' as const, scores: { diseno: d }, plus: [], addedAt: added });
  s.characters = [ch('w1', 10, Date.UTC(2025, 5, 1)), ch('w2', 9, Date.UTC(2026, 1, 1)), ch('w3', 11, Date.UTC(2026, 4, 1))];
  s.history = { waifu: [{ day: '2025-12-20', order: ['w1', 'w2'] }, { day: '2026-06-01', order: ['w3', 'w1', 'w2'] }] };
  return s;
}

describe('wrapped', () => {
  it('cuenta lo terminado en el año, episodios y el mes con más', () => {
    const w = wrapped(st(), 2026);
    expect(w.animeDone).toBe(3);
    expect(w.mangaDone).toBe(1);
    expect(w.episodes).toBe(12 + 24 + 12);
    expect(w.busiestMonth).toEqual({ month: 'marzo', n: 3 });
  });

  it('elige el mejor anime terminado en el año y el género del año', () => {
    const w = wrapped(st(), 2026);
    expect(w.topAnime?.name).toBe('B');
    expect(w.topGenre).toEqual({ name: 'Drama', n: 2 });
  });

  it('waifus: cuántas agregaste, la mejor nueva, la #1 actual y las que entraron al top 3', () => {
    const w = wrapped(st(), 2026);
    expect(w.waifusAdded).toBe(2);
    expect(w.topNewWaifu?.name).toBe('w3');
    expect(w.topWaifu?.name).toBe('w3');
    expect(w.newTop3Waifus.map((x) => x.name)).toEqual(['w3']);
    expect(w.biggestWaifuRise).toMatchObject({ name: 'w3' });
  });

  it('un año sin nada devuelve ceros sin romperse', () => {
    const w = wrapped(initialState(), 2026);
    expect(w.animeDone).toBe(0);
    expect(w.topAnime).toBeNull();
    expect(w.busiestMonth).toBeNull();
  });
});
