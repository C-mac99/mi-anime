import { describe, expect, it } from 'vitest';
import { PULL_PAGE, pullSince, pushRecords, type RemoteRecord } from '../src/sync';

interface Stmt { sql: string; args: unknown[] }

/** D1 falso: guarda las consultas y devuelve resultados preparados. */
function fakeDb(batchResults: (stmts: Stmt[]) => unknown[]) {
  const calls = { batches: [] as Stmt[][], single: [] as Stmt[] };
  const mk = (sql: string, args: unknown[] = []): Stmt & Record<string, unknown> => {
    const st = {
      sql, args,
      bind: (...a: unknown[]) => mk(sql, a),
      first: async () => { calls.single.push(st); return { v: 0 }; },
      all: async () => { calls.single.push(st); return { results: [] }; },
      run: async () => { calls.single.push(st); return { meta: { changes: 0 } }; },
    };
    return st;
  };
  const db = {
    prepare: (sql: string) => mk(sql),
    batch: async (stmts: Stmt[]) => { calls.batches.push(stmts); return batchResults(stmts); },
  };
  return { db: db as unknown as D1Database, calls };
}

const recs = (n: number): RemoteRecord[] =>
  Array.from({ length: n }, (_, i) => ({ kind: 'entry', id: 'e' + i, data: { id: 'e' + i, title: 'T' + i }, deleted: false, ts: 1000 + i }));

describe('pushRecords respeta los límites de D1 del plan gratis', () => {
  it('200 registros van en una sola tanda de pocas consultas con ≤100 parámetros cada una', async () => {
    const { db, calls } = fakeDb((stmts) => stmts.map((s, i) => (i === stmts.length - 1 ? { results: [{ v: 200 }], meta: {} } : { results: [], meta: { changes: 1 } })));
    const res = await pushRecords(db, recs(200));
    expect(calls.batches).toHaveLength(1);
    const stmts = calls.batches[0];
    expect(stmts.length).toBeLessThanOrEqual(45);
    for (const s of stmts) expect(s.args.length).toBeLessThanOrEqual(100);
    expect(res.rev).toBe(200);
  });
});

describe('pullSince entrega un cursor coherente', () => {
  it('lee registros y contador en una misma transacción y no adelanta el cursor más allá de lo entregado', async () => {
    const rows = [{ kind: 'entry', id: 'a', data: '{"id":"a"}', deleted: 0, ts: 5, rev: 3 }];
    const { db, calls } = fakeDb(() => [{ results: [{ v: 3 }] }, { results: rows }]);
    const res = await pullSince(db, 2);
    expect(calls.batches).toHaveLength(1);
    expect(calls.single).toHaveLength(0);
    expect(res.rev).toBe(3);
    expect(res.more).toBe(false);
    expect(res.records[0]).toEqual({ kind: 'entry', id: 'a', data: { id: 'a' }, deleted: false, ts: 5, rev: 3 });
  });

  it('con una página llena avisa que hay más y el cursor queda en el último entregado', async () => {
    const rows = Array.from({ length: PULL_PAGE }, (_, i) => ({ kind: 'entry', id: 'r' + i, data: '{}', deleted: 0, ts: 1, rev: i + 1 }));
    const { db } = fakeDb(() => [{ results: [{ v: PULL_PAGE + 50 }] }, { results: rows }]);
    const res = await pullSince(db, 0);
    expect(res.more).toBe(true);
    expect(res.rev).toBe(PULL_PAGE);
  });
});

describe('validRecord', () => {
  it('acepta el historial de rankings', async () => {
    const { validRecord } = await import('../src/sync');
    expect(validRecord({ kind: 'history', id: 'waifu', data: [], deleted: false, ts: 1 })).toBe(true);
  });
});

describe('validRecord franquicias', () => {
  it('acepta franquicias', async () => {
    const { validRecord } = await import('../src/sync');
    expect(validRecord({ kind: 'franchise', id: 'f1', data: { name: 'x' }, deleted: false, ts: 1 })).toBe(true);
  });
});

describe('validRecord parejas', () => {
  it('acepta parejas', async () => {
    const { validRecord } = await import('../src/sync');
    expect(validRecord({ kind: 'couple', id: 'p1', data: { a: {} }, deleted: false, ts: 1 })).toBe(true);
  });
});
