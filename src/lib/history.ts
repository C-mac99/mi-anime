/** Foto del ranking de un día: ids en orden (puesto = índice + 1). */
export interface Snapshot {
  day: string;
  order: string[];
}

export const MAX_SNAPSHOTS = 60;

export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const sameOrder = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Guarda el orden de hoy: reemplaza la foto de hoy, agrega una nueva si cambió, o no toca nada. */
export function recordSnapshot(history: Snapshot[], day: string, order: string[]): Snapshot[] {
  const last = history[history.length - 1];
  if (!last) return order.length ? [{ day, order }] : history;
  if (last.day === day) {
    if (sameOrder(last.order, order)) return history;
    const prev = history[history.length - 2];
    // Si hoy volvió a quedar igual que la foto anterior, la de hoy sobra.
    if (prev && sameOrder(prev.order, order)) return history.slice(0, -1);
    return [...history.slice(0, -1), { day, order }];
  }
  if (sameOrder(last.order, order)) return history;
  const next = [...history, { day, order }];
  return next.length > MAX_SNAPSHOTS ? next.slice(next.length - MAX_SNAPSHOTS) : next;
}

function minusDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d - n));
}

/** La foto más reciente de hace al menos `daysBack` días. */
export function baselineFor(history: Snapshot[], today: string, daysBack: number): Snapshot | undefined {
  const cutoff = minusDays(today, daysBack);
  let found: Snapshot | undefined;
  for (const s of history) if (s.day <= cutoff) found = s;
  return found;
}

export type Movement = { delta: number } | { isNew: true };

/** Cuántos puestos subió (positivo) o bajó (negativo) respecto de la foto base. */
export function movementOf(base: Snapshot | undefined, id: string, pos: number): Movement | null {
  if (!base) return null;
  const i = base.order.indexOf(id);
  if (i < 0) return { isNew: true };
  return { delta: i + 1 - pos };
}

/** Días en que cambió el puesto de un elemento (null = salió del ranking). */
export function timelineOf(history: Snapshot[], id: string): { day: string; pos: number | null }[] {
  const out: { day: string; pos: number | null }[] = [];
  for (const s of history) {
    const i = s.order.indexOf(id);
    const pos = i < 0 ? null : i + 1;
    const last = out[out.length - 1];
    if (!last ? pos !== null : last.pos !== pos) out.push({ day: s.day, pos });
  }
  return out;
}

/** La foto con solo esos elementos (para ver cambios de puesto dentro de un filtro). */
export function onlyIds(base: Snapshot | undefined, ids: Set<string>): Snapshot | undefined {
  return base && { day: base.day, order: base.order.filter((id) => ids.has(id)) };
}
