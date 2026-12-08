import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchByMalIds, type MediaResult } from './anilist';
import { initialState } from './defaults';
import { applyImport, planImport } from './importMal';
import type { MalItem } from './mal';

const item = (malId: number, extra: Partial<MalItem> = {}): MalItem => ({ malId, kind: 'anime', title: 'MAL ' + malId, type: 'TV', total: 12, progress: 12, status: 'completado', score: 9, ...extra });
const media = (malId: number, id: number): MediaResult => ({ id, type: 'ANIME', title: 'AniList ' + malId, cover: 'https://img/' + id, format: 'TV', year: 2011, total: 24, genres: ['Drama'], studio: 'White Fox' });

describe('fetchByMalIds', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('pide en lotes de 50 y reintenta el lote si AniList responde 429', async () => {
    const bodies: number[][] = [];
    let first429 = true;
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
      const ids = JSON.parse(init.body as string).variables.ids as number[];
      if (bodies.length === 1 && first429) { first429 = false; return new Response('{}', { status: 429, headers: { 'Retry-After': '1' } }); }
      bodies.push(ids);
      const list = ids.map((m) => ({ id: m + 100000, idMal: m, type: 'ANIME', format: 'TV', episodes: 12, chapters: null, seasonYear: 2020, startDate: { year: 2020 }, genres: [], title: { romaji: 't', english: null, userPreferred: 't' + m }, coverImage: { extraLarge: 'c', large: null, color: null }, studios: { nodes: [] } }));
      return new Response(JSON.stringify({ data: { Page: { media: list } } }), { status: 200 });
    }));
    const sleep = vi.fn(async () => {});
    const ids = Array.from({ length: 120 }, (_, i) => i + 1);
    const map = await fetchByMalIds(ids, 'ANIME', { sleep });
    expect(bodies.map((b) => b.length)).toEqual([50, 50, 20]);
    expect(sleep).toHaveBeenCalledWith(1000);
    expect(map.size).toBe(120);
    expect(map.get(7)?.id).toBe(100007);
  });
});

describe('applyImport', () => {
  it('crea obras nuevas con nota rápida, estado, progreso y datos de AniList', () => {
    const s = applyImport(initialState(), [item(9253, { score: 10, total: undefined })], new Map([[9253, media(9253, 9253)]]), 5);
    expect(s.entries).toHaveLength(1);
    expect(s.entries[0]).toMatchObject({ kind: 'anime', malId: 9253, anilistId: 9253, title: 'AniList 9253', cover: 'https://img/9253', quickScore: 10, status: 'completado', progress: 12, total: 24, studio: 'White Fox', scores: {}, plus: [], addedAt: 5 });
  });

  it('sin datos de AniList usa el título y total de MAL, sin portada', () => {
    const s = applyImport(initialState(), [item(1, { title: 'Tom & Jerry', type: 'Movie', score: 0 })], new Map(), 5);
    expect(s.entries[0]).toMatchObject({ title: 'Tom & Jerry', format: 'Película', total: 12, quickScore: undefined });
    expect(s.entries[0].cover).toBeUndefined();
  });

  it('una obra que ya existe solo gana malId, nota rápida y datos vacíos; no cambia estado ni notas', () => {
    const st = initialState();
    st.entries = [{ id: 'e1', kind: 'anime', anilistId: 9253, title: 'Mía', scores: { historia: 9 }, plus: [], status: 'viendo', progress: 3, addedAt: 1 }];
    const s = applyImport(st, [item(9253, { status: 'completado', progress: 24, score: 8 })], new Map([[9253, media(9253, 9253)]]), 5);
    expect(s.entries).toHaveLength(1);
    expect(s.entries[0]).toMatchObject({ id: 'e1', title: 'Mía', status: 'viendo', progress: 3, scores: { historia: 9 }, malId: 9253, quickScore: 8, cover: 'https://img/9253', total: 24 });
  });

  it('importar dos veces el mismo archivo no duplica', () => {
    const items = [item(1), item(2), item(3, { kind: 'manga' })];
    const once = applyImport(initialState(), items, new Map(), 5);
    const twice = applyImport(once, items, new Map(), 6);
    expect(twice.entries).toHaveLength(3);
    const plan = planImport(once, items);
    expect(plan.fresh).toHaveLength(0);
    expect(plan.existing).toHaveLength(3);
  });
});

describe('searchCharactersBatch', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('si un lote falla, busca esos personajes uno por uno y avisa del error', async () => {
    const { searchCharactersBatch } = await import('./anilist');
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
      calls++;
      const vars = JSON.parse(init.body as string).variables as Record<string, string>;
      const keys = Object.keys(vars);
      if (keys.length > 1) return new Response(JSON.stringify({ errors: [{ message: 'Max query complexity' }], data: null }), { status: 400 });
      const name = vars[keys[0]];
      const data = { c0: { characters: [{ id: name.length, name: { full: name + ' X', native: null, alternative: [] }, image: { large: 'img' }, media: { nodes: [] } }] } };
      return new Response(JSON.stringify({ data }), { status: 200 });
    }));
    const res = await searchCharactersBatch(['Ais', 'Kurisu', 'Mai'], { sleep: async () => {} });
    expect(res.results.map((r) => r[0]?.name)).toEqual(['Ais X', 'Kurisu X', 'Mai X']);
    expect(res.error).toBeUndefined();
    expect(calls).toBe(4);
  });

  it('avisa del error solo si alguna búsqueda individual también falla', async () => {
    const { searchCharactersBatch } = await import('./anilist');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ errors: [{ message: 'Caído' }], data: null }), { status: 500 })));
    const res = await searchCharactersBatch(['Ais', 'Kurisu'], { sleep: async () => {} });
    expect(res.results).toEqual([[], []]);
    expect(res.error).toContain('Caído');
  });
});

describe('searchCharactersBatch respeta el límite de AniList', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('espera entre consultas y, si falla la conexión, espera un minuto y reintenta', async () => {
    const { searchCharactersBatch } = await import('./anilist');
    let n = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      n++;
      if (n === 2) throw new TypeError('Failed to fetch');
      return new Response(JSON.stringify({ data: { c0: { characters: [] }, c1: { characters: [] }, c2: { characters: [] }, c3: { characters: [] }, c4: { characters: [] } } }), { status: 200 });
    }));
    const sleep = vi.fn(async () => {});
    const names = Array.from({ length: 10 }, (_, i) => 'P' + i);
    const res = await searchCharactersBatch(names, { sleep });
    expect(res.error).toBeUndefined();
    expect(res.stats).toEqual({ ok: 2, failed: 0 });
    expect(sleep).toHaveBeenCalledWith(65000);
    expect(sleep).toHaveBeenCalledWith(2200);
  });
});

describe('fetchRelations', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('pide de a 50 y solo usa secuelas, precuelas, historia principal e historias paralelas del mismo tipo', async () => {
    const { fetchRelations } = await import('./anilist');
    const sizes: number[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
      const ids = JSON.parse(init.body as string).variables.ids as number[];
      sizes.push(ids.length);
      const media = ids.map((id) => ({ id, relations: { edges: [
        { relationType: 'SEQUEL', node: { id: id + 1000, type: 'ANIME' } },
        { relationType: 'ALTERNATIVE', node: { id: id + 2000, type: 'ANIME' } },
        { relationType: 'SIDE_STORY', node: { id: id + 3000, type: 'ANIME' } },
        { relationType: 'ADAPTATION', node: { id: id + 4000, type: 'MANGA' } },
        { relationType: 'PREQUEL', node: { id: id + 5000, type: 'MANGA' } },
      ] } }));
      return new Response(JSON.stringify({ data: { Page: { media } } }), { status: 200 });
    }));
    const map = await fetchRelations(Array.from({ length: 60 }, (_, i) => i + 1), 'ANIME', { sleep: async () => {} });
    expect(sizes).toEqual([50, 10]);
    expect(map.get(1)).toEqual([1001, 3001]);
  });
});

describe('applyImport con fechas', () => {
  it('guarda las fechas en obras nuevas y completa las que faltan en las existentes', () => {
    const st = initialState();
    st.entries = [{ id: 'e1', kind: 'anime', malId: 5, title: 'Mía', scores: {}, plus: [], status: 'completado', progress: 1, addedAt: 1, completedAt: '2023-01-01' }];
    const s = applyImport(st, [item(1, { startedAt: '2024-01-01', completedAt: '2024-02-01' }), item(5, { startedAt: '2022-12-01', completedAt: '2022-12-31' })], new Map(), 5);
    expect(s.entries.find((e) => e.malId === 1)).toMatchObject({ startedAt: '2024-01-01', completedAt: '2024-02-01' });
    expect(s.entries.find((e) => e.malId === 5)).toMatchObject({ startedAt: '2022-12-01', completedAt: '2023-01-01' });
  });
});
