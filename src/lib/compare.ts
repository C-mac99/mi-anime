import type { Criterion, Rateable, ScoreValue } from './types';

export interface CompareRow {
  id: string;
  name: string;
  values: (ScoreValue | undefined)[];
  plus: boolean[];
  /** Quién tiene la nota más alta (varios si empatan; vacío si nadie tiene nota). */
  winners: string[];
}

/** Criterio por criterio: valores lado a lado y quién gana. Un empate no suma victorias. */
export function compareRows(criteria: Criterion[], items: Rateable[]): { rows: CompareRow[]; wins: Record<string, number> } {
  const wins: Record<string, number> = Object.fromEntries(items.map((i) => [i.id, 0]));
  const rows = criteria.map((c) => {
    const values = items.map((i) => i.scores[c.id]);
    const nums = values.map((v) => (typeof v === 'number' ? v : -Infinity));
    const max = Math.max(...nums);
    const winners = max === -Infinity ? [] : items.filter((_, k) => nums[k] === max).map((i) => i.id);
    if (winners.length === 1) wins[winners[0]]++;
    return { id: c.id, name: c.name, values, plus: items.map((i) => i.plus.includes(c.id)), winners };
  });
  return { rows, wins };
}
