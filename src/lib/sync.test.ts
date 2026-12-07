import { describe, expect, it, vi } from 'vitest';
import { AuthError, type Api } from './api';
import { initialState } from './defaults';
import type { RemoteRecord, SyncMeta } from './records';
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

describe('runSync', () => {
  it('sin conexión deja los cambios pendientes y no toca el estado', async () => {
    const start = withCharacter();
    const h = harness(start, { push: vi.fn(async () => { throw new TypeError('Failed to fetch'); }) });
    const res = await h.run();
    expect(res.status).toBe('offline');
    expect(res.pending).toBe(5); // personaje + 3 criterios + ajustes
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
