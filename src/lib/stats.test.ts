import { describe, expect, it } from 'vitest';
import { initialState } from './defaults';
import { byYear, criterionAverages, groupAverages, movers, summary, tierDistribution } from './stats';
import type { Entry } from './types';

const e = (id: string, h: number | undefined, extra: Partial<Entry> = {}): Entry =>
  ({ id, kind: 'anime', title: id, scores: h === undefined ? {} : { historia: h, personajes: h }, plus: [], status: 'completado', progress: 12, total: 12, addedAt: 1, ...extra });
const opts = { over: true, plusMult: 2 };

function st() {
  const s = initialState();
  s.entries = [
    e('a', 9, { genres: ['Drama', 'Sci-Fi'], studio: 'White Fox', year: 2011 }),
    e('b', 7, { genres: ['Drama'], studio: 'MAPPA', year: 2020 }),
    e('c', 8, { genres: ['Sci-Fi', 'Comedy'], studio: 'White Fox', year: 2020, status: 'viendo', progress: 5 }),
    e('d', undefined, { genres: ['Comedy'], status: 'pendiente', progress: 0, year: 2020 }),
    e('m', 6, { kind: 'manga', progress: 40 }),
  ];
  s.characters = [{ id: 'w', name: 'W', origin: 'x', originType: 'anime', scores: { diseno: 10 }, plus: ['diseno'], addedAt: 1 }];
  return s;
}

describe('estadísticas', () => {
  it('resumen: estados, episodios vistos, waifus y Belleza+', () => {
    const r = summary(st());
    expect(r.anime).toEqual({ viendo: 1, completado: 2, pendiente: 1, pausa: 0, abandonado: 0 });
    expect(r.episodes).toBe(12 + 12 + 5);
    expect(r.chapters).toBe(40);
    expect(r.waifus).toBe(1);
    expect(r.belleza).toBe(1);
  });

  it('promedio por género y por estudio, solo con lo calificado, de mayor a menor', () => {
    const s = st();
    expect(groupAverages(s, 'anime', opts, (x) => x.genres ?? [])).toEqual([
      { name: 'Sci-Fi', avg: 85, n: 2 }, { name: 'Drama', avg: 80, n: 2 }, { name: 'Comedy', avg: 80, n: 1 },
    ]);
    expect(groupAverages(s, 'anime', opts, (x) => (x.studio ? [x.studio] : []))[0]).toEqual({ name: 'White Fox', avg: 85, n: 2 });
  });

  it('promedio de cada criterio', () => {
    const avgs = criterionAverages(st(), 'anime');
    expect(avgs.find((x) => x.id === 'historia')).toMatchObject({ avg: 8, n: 3 });
    expect(avgs.find((x) => x.id === 'musica')).toMatchObject({ avg: null, n: 0 });
  });

  it('cuántas hay por tier, en el orden de los tiers', () => {
    const d = tierDistribution(st(), 'anime', opts);
    expect(d.map((x) => [x.label, x.n])).toEqual([['S−', 1], ['A−', 1], ['B−', 1]]);
  });

  it('por año: cuántas y su promedio', () => {
    expect(byYear(st(), 'anime', opts)).toEqual([{ year: 2011, n: 1, avg: 90 }, { year: 2020, n: 3, avg: 75 }]);
  });

  it('las que más subieron y bajaron', () => {
    const s = st();
    s.history = { anime: [{ day: '2026-11-01', order: ['c', 'b', 'a'] }] };
    const m = movers(s, 'anime', '2026-12-08', 30);
    expect(m.up.map((x) => [x.name, x.delta])).toEqual([['a', 2]]);
    expect(m.down.map((x) => [x.name, x.delta])).toEqual([['c', -1], ['b', -1]]);
  });
});
