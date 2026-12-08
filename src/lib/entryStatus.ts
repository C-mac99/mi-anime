import type { Entry, Status } from './types';

/** Cambios al cambiar de estado: guarda inicio/fin si faltaban y completa el progreso. */
export function statusPatch(e: Entry, status: Status, today: string): Partial<Entry> {
  const p: Partial<Entry> = { status, progress: status === 'completado' && e.total ? e.total : e.progress };
  if (status === 'viendo' && !e.startedAt) p.startedAt = today;
  if (status === 'completado' && !e.completedAt) p.completedAt = today;
  return p;
}

/** Cambios al mover el progreso: el primero pasa a Viendo y el último a Completado, con sus fechas. */
export function progressPatch(e: Entry, value: number, today: string): Partial<Entry> {
  const progress = Math.max(0, e.total ? Math.min(e.total, value) : value);
  const p: Partial<Entry> = { progress };
  if (progress > 0 && e.status === 'pendiente') { p.status = 'viendo'; if (!e.startedAt) p.startedAt = today; }
  if (e.total && progress === e.total && (e.status === 'viendo' || p.status === 'viendo')) { p.status = 'completado'; if (!e.completedAt) p.completedAt = today; }
  return p;
}
