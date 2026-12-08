import { describe, expect, it } from 'vitest';
import { progressPatch, statusPatch } from './entryStatus';
import type { Entry } from './types';

const e = (extra: Partial<Entry> = {}): Entry => ({ id: 'x', kind: 'anime', title: 'X', scores: {}, plus: [], status: 'pendiente', progress: 0, total: 12, addedAt: 1, ...extra });

describe('fechas automáticas', () => {
  it('al pasar a Viendo guarda la fecha de inicio (si no tenía)', () => {
    expect(statusPatch(e(), 'viendo', '2026-12-08')).toEqual({ status: 'viendo', progress: 0, startedAt: '2026-12-08' });
    expect(statusPatch(e({ startedAt: '2026-01-01' }), 'viendo', '2026-12-08').startedAt).toBeUndefined();
  });

  it('al pasar a Completado guarda la fecha de fin y completa episodios', () => {
    expect(statusPatch(e({ status: 'viendo', progress: 5, startedAt: '2026-11-01' }), 'completado', '2026-12-08')).toEqual({ status: 'completado', progress: 12, completedAt: '2026-12-08' });
  });

  it('el último episodio marca Completado con fecha; el primero marca Viendo con fecha', () => {
    expect(progressPatch(e({ status: 'viendo', progress: 11 }), 12, '2026-12-08')).toEqual({ progress: 12, status: 'completado', completedAt: '2026-12-08' });
    expect(progressPatch(e(), 1, '2026-12-08')).toEqual({ progress: 1, status: 'viendo', startedAt: '2026-12-08' });
  });
});
