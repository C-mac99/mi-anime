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

describe('notas negativas', () => {
  const neg = { id: 'n', scores: { historia: -5, personajes: -5, animacion: -5, musica: -5, disfrute: -5, impacto: -5 }, plus: [] };

  it('cuentan con su valor negativo y el puntaje puede quedar bajo 0', () => {
    expect(computeScore(neg, crit, opts).score).toBe(-50);
  });

  it('con "Notas negativas" apagado cuentan como 0', () => {
    expect(computeScore(neg, crit, { ...opts, under: false }).score).toBe(0);
  });

  it('un puntaje bajo 0 cae en el tier NEG', async () => {
    const { tierLabel } = await import('./defaults');
    expect(tierLabel(-0.1)).toBe('NEG');
    expect(tierLabel(0)).toBe('D');
  });
});

describe('EX por puesto', () => {
  it('sobre 100: puestos 1–3 EX+, 4–10 EX y el resto EX−', async () => {
    const { tierLabel, tierOf } = await import('./defaults');
    expect(tierLabel(105, 1)).toBe('EX+');
    expect(tierLabel(101, 3)).toBe('EX+');
    expect(tierLabel(101, 4)).toBe('EX');
    expect(tierLabel(130, 10)).toBe('EX');
    expect(tierLabel(130, 11)).toBe('EX−');
    expect(tierOf(130, 2).letter).toBe('EX+');
    expect(tierOf(130, 5).letter).toBe('EX');
    expect(tierOf(130, 12).letter).toBe('EX−');
    expect(tierOf(130, 2).color.toUpperCase()).toBe('#F5F1F2');
  });

  it('sin puesto conocido se muestra como EX; bajo 100 no cambia nada', async () => {
    const { tierLabel } = await import('./defaults');
    expect(tierLabel(120)).toBe('EX');
    expect(tierLabel(98, 1)).toBe('S+');
  });
});

describe('etiquetas Plus', () => {
  it('Plus en Diseño se llama Belleza+; los demás llevan el nombre del criterio', async () => {
    const { plusLabels } = await import('./defaults');
    const crit = [{ id: 'diseno', name: 'Diseño', group: 'obj' as const, weight: 20, optional: false }, { id: 'personalidad', name: 'Personalidad', group: 'obj' as const, weight: 15, optional: false }];
    expect(plusLabels(crit, ['diseno'])).toEqual(['Belleza+']);
    expect(plusLabels(crit, ['personalidad', 'diseno'])).toEqual(['Personalidad+', 'Belleza+']);
    expect(plusLabels(crit, ['borrado'])).toEqual([]);
  });
});

describe('ranking por un solo criterio', () => {
  const crit = [
    { id: 'diseno', name: 'Diseño', group: 'obj' as const, weight: 20, optional: false },
    { id: 'carino', name: 'Cariño', group: 'pers' as const, weight: 20, optional: false },
  ];
  it('usa solo la nota de ese criterio (×10), con sobrepuntuación', () => {
    const r = computeScore({ id: 'a', scores: { diseno: 15, carino: 3 }, plus: ['carino'] }, crit, { over: true, plusMult: 2, only: 'diseno' });
    expect(r.score).toBe(150);
    expect(computeScore({ id: 'a', scores: { diseno: 15 }, plus: [] }, crit, { over: false, plusMult: 2, only: 'diseno' }).score).toBe(100);
  });
  it('sin nota en ese criterio (o nota rápida / fija) queda sin calificar', () => {
    expect(computeScore({ id: 'a', scores: { carino: 9 }, plus: [] }, crit, { over: true, plusMult: 2, only: 'diseno' }).score).toBeNull();
    expect(computeScore({ id: 'a', scores: {}, plus: [], quickScore: 9 }, crit, { over: true, plusMult: 2, only: 'diseno' }).score).toBeNull();
    expect(computeScore({ id: 'a', scores: { diseno: 'na' }, plus: [] }, crit, { over: true, plusMult: 2, only: 'diseno' }).score).toBeNull();
    expect(computeScore({ id: 'a', scores: {}, plus: [], fixedScore: 120 }, crit, { over: true, plusMult: 2, only: 'diseno' }).score).toBeNull();
  });
});
