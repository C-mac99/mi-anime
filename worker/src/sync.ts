export interface RemoteRecord {
  kind: string;
  id: string;
  data: unknown | null;
  deleted: boolean;
  ts: number;
  rev?: number;
}

export const KINDS = new Set(['entry', 'character', 'list', 'criteria', 'settings', 'pref', 'history', 'franchise', 'couple']);

interface Row { kind: string; id: string; data: string | null; deleted: number; ts: number; rev: number }

/** Registros por página al bajar. */
export const PULL_PAGE = 500;
/** Máximo de registros por subida (el cliente sube en tandas de este tamaño). */
export const MAX_PUSH = 200;
/** Filas por INSERT: 6 parámetros cada una, D1 admite hasta 100 por consulta. */
const ROWS_PER_INSERT = 16;

/** Lee contador y registros en una misma transacción, para no saltarse cambios que llegan en medio. */
export async function pullSince(db: D1Database, since: number) {
  const [meta, rows] = await db.batch([
    db.prepare("SELECT v FROM meta WHERE k = 'rev'"),
    db.prepare("SELECT kind, id, data, deleted, ts, rev FROM records WHERE rev > ? AND rev <= (SELECT v FROM meta WHERE k = 'rev') ORDER BY rev LIMIT ?").bind(since, PULL_PAGE),
  ]);
  const results = rows.results as Row[];
  const metaV = (meta.results[0] as { v: number } | undefined)?.v ?? 0;
  const more = results.length === PULL_PAGE;
  const records: RemoteRecord[] = results.map((r) => ({
    kind: r.kind, id: r.id, deleted: !!r.deleted, ts: r.ts, rev: r.rev, data: r.data === null ? null : JSON.parse(r.data),
  }));
  return { records, rev: more ? results[results.length - 1].rev : Math.max(metaV, since), more };
}

export function validRecord(r: unknown): r is RemoteRecord {
  if (!r || typeof r !== 'object') return false;
  const x = r as Record<string, unknown>;
  return typeof x.kind === 'string' && KINDS.has(x.kind) && typeof x.id === 'string' && x.id.length > 0 && x.id.length <= 200
    && typeof x.ts === 'number' && Number.isFinite(x.ts) && typeof x.deleted === 'boolean'
    && (x.deleted || (x.data !== null && x.data !== undefined));
}

/**
 * Guarda cada registro solo si es más reciente que el guardado (gana el último cambio).
 * Todo va en una sola tanda (transacción): primero se reservan `n` números de rev y luego
 * se insertan en grupos de pocas filas para respetar los límites de D1.
 */
export async function pushRecords(db: D1Database, records: RemoteRecord[]) {
  const n = records.length;
  if (!n) {
    const meta = await db.prepare("SELECT v FROM meta WHERE k = 'rev'").first<{ v: number }>();
    return { rev: meta?.v ?? 0, applied: 0 };
  }
  const stmts: D1PreparedStatement[] = [db.prepare("UPDATE meta SET v = v + ? WHERE k = 'rev'").bind(n)];
  for (let i = 0; i < n; i += ROWS_PER_INSERT) {
    const group = records.slice(i, i + ROWS_PER_INSERT);
    const values = group.map(() => "(?, ?, ?, ?, ?, (SELECT v FROM meta WHERE k = 'rev') - ?)").join(', ');
    const args = group.flatMap((r, j) => [
      r.kind, r.id, r.deleted ? null : JSON.stringify(r.data ?? null), r.deleted ? 1 : 0, Math.round(r.ts), n - 1 - (i + j),
    ]);
    stmts.push(db.prepare(
      `INSERT INTO records (kind, id, data, deleted, ts, rev) VALUES ${values}
       ON CONFLICT(kind, id) DO UPDATE SET data = excluded.data, deleted = excluded.deleted, ts = excluded.ts, rev = excluded.rev
       WHERE excluded.ts >= records.ts`,
    ).bind(...args));
  }
  stmts.push(db.prepare("SELECT v FROM meta WHERE k = 'rev'"));
  const res = await db.batch(stmts);
  let applied = 0;
  for (let i = 1; i < res.length - 1; i++) applied += res[i].meta.changes ?? 0;
  const rev = (res[res.length - 1].results[0] as { v: number }).v;
  return { rev, applied };
}
