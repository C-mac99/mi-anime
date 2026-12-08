import { describe, expect, it, vi } from 'vitest';
import { AuthError, type Api } from './api';
import { initialState } from './defaults';
import { hashData, toRecords, type RemoteRecord, type SyncMeta } from './records';
import { runSync } from './sync';
import type { AppState } from './types';

function harness(initial: AppState, api: Partial<Api>) {
  let state = initial;
  const fake: Api = {
    login: vi.fn(),
    pull: vi.fn(async () => ({ records: [], rev: 0 })),
    push: vi.fn(async () => ({ rev: 1 })),
    uploadImage: vi.fn(async () => 'https://api/img/abc'),
    ...api,
  };
  const meta: SyncMeta = { cursor: 0, synced: {} };
  return {
    fake,
    get state() { return state; },
    run: () => runSync({ api: fake, token: 't', meta, now: () => 1000, getState: () => state, update: (fn) => { state = fn(state); } }),
  };
}

function withCharacter(image?: string): AppState {
  const s = initialState();
  s.characters = [{ id: 'c1', name: 'Kurisu', origin: 'Steins;Gate', originType: 'anime', scores: {}, plus: [], addedAt: 1, customImage: image }];
  return s;
}

describe('runSync: cambios sin conexión', () => {
  it('un cambio hecho sin conexión guarda su hora y gana a un cambio remoto más viejo', async () => {
    let s = withCharacter();
    const synced: SyncMeta['synced'] = {};
    for (const [k, r] of toRecords(s)) synced[k] = { h: hashData(r.data), ts: 50 };
    let meta: SyncMeta = { cursor: 1, synced, pending: {} };
    s = { ...s, characters: [{ ...s.characters[0], name: 'Editado sin conexión (t=200)' }] };
    const deps = (api: Partial<Api>, now: number) => ({
      api: { login: vi.fn(), pull: vi.fn(async () => ({ records: [], rev: 1 })), push: vi.fn(async () => ({ rev: 1 })), uploadImage: vi.fn(), ...api } as Api,
      token: 't', meta, now: () => now, getState: () => s, update: (f: (x: AppState) => AppState) => { s = f(s); },
    });

    const off = await runSync(deps({ pull: vi.fn(async () => { throw new TypeError('Failed to fetch'); }) }, 200));
    expect(off.status).toBe('offline');
    expect(off.pending).toBe(1);
    meta = off.meta;

    const remote = { kind: 'character', id: 'c1', data: { ...s.characters[0], name: 'Remoto (t=100)' }, deleted: false, ts: 100, rev: 2 };
    await runSync(deps({ pull: vi.fn(async () => ({ records: [remote], rev: 2 })) }, 300));
    expect(s.characters[0].name).toBe('Editado sin conexión (t=200)');
  });

  it('si se cierra la sesión a mitad de la sincronización, no sube ni aplica nada', async () => {
    const start = withCharacter();
    let state = start;
    let cancelled = false;
    const push = vi.fn(async () => ({ rev: 1 }));
    const res = await runSync({
      api: { login: vi.fn(), uploadImage: vi.fn(), push, pull: vi.fn(async () => { cancelled = true; return { records: [{ kind: 'entry', id: 'x', data: { id: 'x' }, deleted: false, ts: 9, rev: 1 }], rev: 1 }; }) },
      token: 't', meta: { cursor: 0, synced: {} }, now: () => 1000,
      getState: () => state, update: (f) => { state = f(state); }, cancelled: () => cancelled,
    });
    expect(push).not.toHaveBeenCalled();
    expect(state).toBe(start);
    expect(res.status).toBe('off');
  });
});

describe('runSync', () => {
  it('sin conexión deja los cambios pendientes y no toca el estado', async () => {
    const start = withCharacter();
    const h = harness(start, { push: vi.fn(async () => { throw new TypeError('Failed to fetch'); }) });
    const res = await h.run();
    expect(res.status).toBe('offline');
    expect(res.pending).toBe(6); // personaje + 4 grupos de criterios + ajustes
    expect(h.state).toBe(start);
  });

  it('una sesión vencida cierra la sesión sin borrar los datos locales', async () => {
    const start = withCharacter();
    const h = harness(start, { pull: vi.fn(async () => { throw new AuthError('Sesión inválida'); }) });
    const res = await h.run();
    expect(res.signedOut).toBe(true);
    expect(res.status).toBe('off');
    expect(h.state).toBe(start);
  });

  it('sube las fotos en data URL aparte y el registro lleva la URL', async () => {
    let pushed: RemoteRecord[] = [];
    const h = harness(withCharacter('data:image/jpeg;base64,AAAA'), { push: vi.fn(async (_t: string, r: RemoteRecord[]) => { pushed = r; return { rev: 5 }; }) });
    const res = await h.run();
    expect(h.fake.uploadImage).toHaveBeenCalledWith('t', 'data:image/jpeg;base64,AAAA');
    expect(h.state.characters[0].customImage).toBe('https://api/img/abc');
    const rec = pushed.find((r) => r.kind === 'character')!;
    expect((rec.data as { customImage: string }).customImage).toBe('https://api/img/abc');
    expect(JSON.stringify(pushed)).not.toContain('data:image');
    expect(res.status).toBe('ok');
    expect(res.pending).toBe(0);
  });
});

describe('runSync tras una actualización que aprende tipos nuevos', () => {
  it('vuelve a bajar todo desde el principio una vez, para traer lo que antes ignoró', async () => {
    const { KNOWN_KINDS_TAG } = await import('./records');
    const pull = vi.fn(async (_t: string, since: number) => ({ records: [], rev: Math.max(since, 9) }));
    const fake = { login: vi.fn(), pull, push: vi.fn(async () => ({ rev: 9 })), uploadImage: vi.fn() } as unknown as Api;
    let s = initialState();
    const run = (meta: SyncMeta) => runSync({ api: fake, token: 't', meta, now: () => 1000, getState: () => s, update: (fn) => { s = fn(s); } });
    const first = await run({ cursor: 7, synced: {} });
    expect(pull.mock.calls[0][1]).toBe(0);
    expect(first.meta.kinds).toBe(KNOWN_KINDS_TAG);
    await run(first.meta);
    expect(pull.mock.calls[1][1]).toBe(9);
  });
});
