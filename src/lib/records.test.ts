import { describe, expect, it } from 'vitest';
import { initialState } from './defaults';
import { applyRemote, localChanges, markPushed, toRecords, type SyncMeta } from './records';
import type { AppState } from './types';

const empty = (): SyncMeta => ({ cursor: 0, synced: {} });

function sample(): AppState {
  const s = initialState();
  s.entries = [{ id: 'a1', kind: 'anime', title: 'Steins;Gate', scores: { historia: 10 }, plus: [], status: 'completado', progress: 24, total: 24, addedAt: 1 }];
  s.characters = [{ id: 'c1', name: 'Kurisu', origin: 'Steins;Gate', originType: 'anime', scores: {}, plus: [], addedAt: 1 }];
  s.lists = [{ id: 'l1', name: 'Openings', criteria: [], items: [], createdAt: 1 }];
  s.prefs = { 'waifu:c1|c2': 'c1' };
  return s;
}

const asRemote = (s: AppState, ts: number) =>
  [...toRecords(s).values()].map((r) => ({ ...r, deleted: false, ts }));

describe('toRecords', () => {
  it('genera una clave por cada cosa sincronizable', () => {
    const keys = [...toRecords(sample()).keys()].sort();
    expect(keys).toEqual([
      'character:c1', 'criteria:anime', 'criteria:manga', 'criteria:pareja', 'criteria:waifu',
      'entry:a1', 'list:l1', 'pref:waifu:c1|c2', 'settings:main',
    ].sort());
  });
});

describe('applyRemote', () => {
  it('reconstruye el mismo estado en un dispositivo vacío', () => {
    const s = sample();
    const { state } = applyRemote(initialState(), empty(), asRemote(s, 5));
    expect(state.entries).toEqual(s.entries);
    expect(state.characters).toEqual(s.characters);
    expect(state.lists).toEqual(s.lists);
    expect(state.prefs).toEqual(s.prefs);
    expect(state.criteria).toEqual(s.criteria);
    expect(state.settings).toEqual(s.settings);
  });

  it('en un dispositivo vacío los criterios de la nube ganan a los de fábrica', () => {
    const cloud = initialState();
    cloud.criteria.anime[0].weight = 99;
    const remote = asRemote(cloud, 2).filter((r) => r.kind === 'criteria');
    const { state } = applyRemote(initialState(), empty(), remote);
    expect(state.criteria.anime[0].weight).toBe(99);
  });

  it('conserva un cambio local pendiente más nuevo que el remoto', () => {
    const local = sample();
    let meta = markPushed(empty(), asRemote(local, 10));
    local.entries[0] = { ...local.entries[0], title: 'Local nuevo' };
    const pending = localChanges(local, meta, 100);
    expect(pending.map((r) => r.id)).toEqual(['a1']);
    meta = { ...meta, pending: { 'entry:a1': { h: 'x', ts: 100 } } };
    const remote = [{ kind: 'entry', id: 'a1', data: { ...local.entries[0], title: 'Remoto viejo' }, deleted: false, ts: 50 }];
    const { state } = applyRemote(local, meta, remote);
    expect(state.entries[0].title).toBe('Local nuevo');
  });

  it('un borrado remoto quita el elemento y no lo vuelve a subir', () => {
    const local = sample();
    const meta = markPushed(empty(), asRemote(local, 10));
    const res = applyRemote(local, meta, [{ kind: 'entry', id: 'a1', data: null, deleted: true, ts: 20 }]);
    expect(res.state.entries).toEqual([]);
    expect(localChanges(res.state, res.meta, 30)).toEqual([]);
  });
});

describe('applyRemote sin cambios reales', () => {
  it('re-aplicar lo mismo que ya está sincronizado devuelve el mismo estado', () => {
    const local = sample();
    const pushed = asRemote(local, 10);
    const meta = markPushed(empty(), pushed);
    const res = applyRemote(local, meta, pushed.map((r, i) => ({ ...r, rev: i + 1 })));
    expect(res.state).toBe(local);
    expect(res.meta.cursor).toBe(pushed.length);
  });
});

describe('localChanges', () => {
  it('un elemento quitado localmente viaja como borrado', () => {
    const local = sample();
    const meta = markPushed(empty(), asRemote(local, 10));
    const after = { ...local, entries: [] };
    expect(localChanges(after, meta, 40)).toEqual([{ kind: 'entry', id: 'a1', data: null, deleted: true, ts: 40 }]);
  });

  it('sin cambios no sube nada', () => {
    const local = sample();
    const meta = markPushed(empty(), asRemote(local, 10));
    expect(localChanges(local, meta, 40)).toEqual([]);
  });
});

describe('historial de rankings', () => {
  it('se sincroniza como un registro por colección', () => {
    const s = sample();
    s.history = { waifu: [{ day: '2026-12-01', order: ['c1'] }] };
    const recs = toRecords(s);
    expect(recs.get('history:waifu')?.data).toEqual([{ day: '2026-12-01', order: ['c1'] }]);
    const { state } = applyRemote(initialState(), empty(), [...recs.values()].map((r) => ({ ...r, deleted: false, ts: 5 })));
    expect(state.history).toEqual({ waifu: [{ day: '2026-12-01', order: ['c1'] }] });
  });
});

describe('franquicias', () => {
  it('se sincronizan como un registro cada una', () => {
    const s = sample();
    s.franchises = [{ id: 'f1', kind: 'anime', name: 'Steins;Gate', members: ['a1'], carry: [] }];
    const recs = toRecords(s);
    expect(recs.get('franchise:f1')?.data).toEqual(s.franchises[0]);
    const { state } = applyRemote(initialState(), empty(), [...recs.values()].map((r) => ({ ...r, deleted: false, ts: 5 })));
    expect(state.franchises).toEqual(s.franchises);
    const res = applyRemote(state, empty(), [{ kind: 'franchise', id: 'f1', data: null, deleted: true, ts: 9 }]);
    expect(res.state.franchises).toEqual([]);
  });
});

describe('registros de un tipo que esta versión no conoce', () => {
  it('no se marcan como sincronizados, así no se suben como borrados', () => {
    // Una versión vieja de la app (abierta en otra pestaña) recibe un tipo nuevo, p. ej. parejas.
    const remote = [{ kind: 'futuro', id: 'p1', data: { x: 1 }, deleted: false, ts: 100, rev: 5 }];
    const { state, meta } = applyRemote(initialState(), { cursor: 0, synced: {} }, remote);
    expect(meta.cursor).toBe(5);
    expect(meta.synced['futuro:p1']).toBeUndefined();
    expect(localChanges(state, meta, 200).filter((c) => c.deleted)).toEqual([]);
  });
});
