export interface RemoteRecord {
  kind: string;
  id: string;
  data: unknown | null;
  deleted: boolean;
  ts: number;
  rev?: number;
}

export const KINDS = new Set(['entry', 'character', 'list', 'criteria', 'settings', 'pref']);

interface Row { kind: string; id: string; data: string | null; deleted: number; ts: number; rev: number }

export async function pullSince(db: D1Database, since: number) {
  const { results } = await db.prepare('SELECT kind, id, data, deleted, ts, rev FROM records WHERE rev > ? ORDER BY rev LIMIT 2000').bind(since).all<Row>();
  const meta = await db.prepare("SELECT v FROM meta WHERE k = 'rev'").first<{ v: number }>();
  const records: RemoteRecord[] = results.map((r) => ({
    kind: r.kind, id: r.id, deleted: !!r.deleted, ts: r.ts, rev: r.rev, data: r.data === null ? null : JSON.parse(r.data),
  }));
  // Si hay más de 2000 cambios, el cursor avanza solo hasta el último entregado.
  const rev = results.length === 2000 ? results[results.length - 1].rev : meta?.v ?? 0;
  return { records, rev };
}

export function validRecord(r: unknown): r is RemoteRecord {
  if (!r || typeof r !== 'object') return false;
  const x = r as Record<string, unknown>;
  return typeof x.kind === 'string' && KINDS.has(x.kind) && typeof x.id === 'string' && x.id.length > 0 && x.id.length <= 200
    && typeof x.ts === 'number' && Number.isFinite(x.ts) && typeof x.deleted === 'boolean';
}

/** Guarda cada registro solo si es más reciente que el guardado (gana el último cambio). */
export async function pushRecords(db: D1Database, records: RemoteRecord[]) {
  if (!records.length) {
    const meta = await db.prepare("SELECT v FROM meta WHERE k = 'rev'").first<{ v: number }>();
    return { rev: meta?.v ?? 0, applied: 0 };
  }
  const stmts: D1PreparedStatement[] = [];
  for (const r of records) {
    stmts.push(db.prepare("UPDATE meta SET v = v + 1 WHERE k = 'rev'"));
    stmts.push(db.prepare(
      `INSERT INTO records (kind, id, data, deleted, ts, rev)
       VALUES (?1, ?2, ?3, ?4, ?5, (SELECT v FROM meta WHERE k = 'rev'))
       ON CONFLICT(kind, id) DO UPDATE SET data = excluded.data, deleted = excluded.deleted, ts = excluded.ts, rev = excluded.rev
       WHERE excluded.ts >= records.ts`,
    ).bind(r.kind, r.id, r.deleted ? null : JSON.stringify(r.data ?? null), r.deleted ? 1 : 0, Math.round(r.ts)));
  }
  stmts.push(db.prepare("SELECT v FROM meta WHERE k = 'rev'"));
  const res = await db.batch(stmts);
  let applied = 0;
  for (let i = 1; i < res.length - 1; i += 2) applied += res[i].meta.changes ?? 0;
  const rev = (res[res.length - 1].results[0] as { v: number }).v;
  return { rev, applied };
}
