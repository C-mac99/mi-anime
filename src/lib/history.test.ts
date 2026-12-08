import { describe, expect, it } from 'vitest';
import { baselineFor, dayKey, movementOf, recordSnapshot, timelineOf, type Snapshot } from './history';

const snap = (day: string, ids: string[]): Snapshot => ({ day, order: ids });

describe('recordSnapshot', () => {
  it('agrega una foto nueva el primer cambio del día', () => {
    const h = recordSnapshot([snap('2026-12-01', ['a', 'b'])], '2026-12-08', ['b', 'a']);
    expect(h).toEqual([snap('2026-12-01', ['a', 'b']), snap('2026-12-08', ['b', 'a'])]);
  });

  it('el mismo día reemplaza la foto del día', () => {
    const h = recordSnapshot([snap('2026-12-01', ['a']), snap('2026-12-08', ['a', 'b'])], '2026-12-08', ['b', 'a']);
    expect(h).toEqual([snap('2026-12-01', ['a']), snap('2026-12-08', ['b', 'a'])]);
  });

  it('si el orden no cambió devuelve exactamente el mismo historial', () => {
    const before = [snap('2026-12-01', ['a', 'b'])];
    expect(recordSnapshot(before, '2026-12-08', ['a', 'b'])).toBe(before);
    expect(recordSnapshot([], '2026-12-08', [])).toEqual([]);
  });

  it('guarda como máximo 60 fotos (borra las más viejas)', () => {
    let h: Snapshot[] = [];
    for (let d = 1; d <= 70; d++) h = recordSnapshot(h, `2026-01-${String(d).padStart(2, '0')}`, d % 2 ? ['a', 'b'] : ['b', 'a']);
    expect(h).toHaveLength(60);
    expect(h[0].day).toBe('2026-01-11');
  });
});

describe('baselineFor y movementOf', () => {
  const h = [snap('2026-11-01', ['a', 'b', 'c']), snap('2026-12-01', ['c', 'a', 'b']), snap('2026-12-08', ['b', 'c', 'a'])];

  it('compara contra la foto más reciente de hace al menos N días', () => {
    expect(baselineFor(h, '2026-12-08', 7)?.day).toBe('2026-12-01');
    expect(baselineFor(h, '2026-12-08', 30)?.day).toBe('2026-11-01');
    expect(baselineFor(h, '2026-12-08', 1)?.day).toBe('2026-12-01');
    expect(baselineFor(h, '2026-12-08', 90)).toBeUndefined();
  });

  it('dice cuántos puestos subió o bajó, o si es nueva', () => {
    const base = baselineFor(h, '2026-12-08', 7)!;
    expect(movementOf(base, 'b', 1)).toEqual({ delta: 2 });
    expect(movementOf(base, 'c', 2)).toEqual({ delta: -1 });
    expect(movementOf(base, 'z', 4)).toEqual({ isNew: true });
    expect(movementOf(undefined, 'b', 1)).toBeNull();
  });
});

describe('timelineOf', () => {
  it('lista solo los días en que cambió el puesto', () => {
    const h = [snap('2026-11-01', ['a', 'b']), snap('2026-11-05', ['a', 'b', 'c']), snap('2026-12-01', ['b', 'a'])];
    expect(timelineOf(h, 'a')).toEqual([{ day: '2026-11-01', pos: 1 }, { day: '2026-12-01', pos: 2 }]);
    expect(timelineOf(h, 'c')).toEqual([{ day: '2026-11-05', pos: 3 }, { day: '2026-12-01', pos: null }]);
  });
});

describe('dayKey', () => {
  it('usa la fecha local AAAA-MM-DD', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});

describe('onlyIds', () => {
  it('deja en la foto solo los elementos del filtro, con sus puestos dentro del grupo', async () => {
    const { onlyIds, movementOf } = await import('./history');
    const base = onlyIds({ day: '2026-01-01', order: ['g1', 'h1', 'g2', 'h2'] }, new Set(['g1', 'g2']));
    expect(base?.order).toEqual(['g1', 'g2']);
    expect(movementOf(base, 'g2', 1)).toEqual({ delta: 1 });
    expect(onlyIds(undefined, new Set())).toBeUndefined();
  });
});
