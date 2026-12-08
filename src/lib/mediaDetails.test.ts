import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchMediaDetails, relationLabel, visibleCharacters } from './anilist';

describe('fetchMediaDetails', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('trae personajes con su rol y obras relacionadas listas para agregar', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: { Media: {
      characters: { edges: [
        { role: 'MAIN', node: { id: 1, name: { full: 'Kurisu Makise' }, image: { large: 'k.png' }, gender: 'Female' } },
        { role: 'MAIN', node: { id: 2, name: { full: 'Rintarou Okabe' }, image: { large: 'o.png' }, gender: 'Male' } },
        { role: 'SUPPORTING', node: { id: 3, name: { full: 'Mayuri Shiina' }, image: { large: 'm.png' }, gender: 'Female' } },
      ] },
      relations: { edges: [
        { relationType: 'SEQUEL', node: { id: 30484, type: 'ANIME', format: 'TV', episodes: 23, chapters: null, seasonYear: 2018, startDate: { year: 2018 }, genres: ['Sci-Fi'], title: { romaji: 'Steins;Gate 0', english: null, userPreferred: 'Steins;Gate 0' }, coverImage: { extraLarge: 'sg0.png', large: null, color: null }, studios: { nodes: [{ name: 'White Fox' }] } } },
        { relationType: 'ADAPTATION', node: { id: 5, type: 'MANGA', format: 'MANGA', episodes: null, chapters: 20, seasonYear: null, startDate: { year: 2010 }, genres: [], title: { romaji: 'Steins;Gate', english: null, userPreferred: 'Steins;Gate' }, coverImage: { extraLarge: null, large: 'sgm.png', color: null }, studios: { nodes: [] } } },
      ] },
    } } }), { status: 200 })));
    const d = await fetchMediaDetails(9253);
    expect(d.characters.map((c) => [c.name, c.role, c.gender])).toEqual([['Kurisu Makise', 'Principal', 'Female'], ['Rintarou Okabe', 'Principal', 'Male'], ['Mayuri Shiina', 'Secundario', 'Female']]);
    expect(d.related[0]).toMatchObject({ relation: 'Secuela', type: 'SEQUEL', media: { id: 30484, type: 'ANIME', title: 'Steins;Gate 0', cover: 'sg0.png', total: 23, year: 2018 } });
    expect(d.related[1]).toMatchObject({ relation: 'Adaptación', media: { type: 'MANGA', total: 20 } });
  });
});

describe('visibleCharacters y relationLabel', () => {
  const cs = [{ id: 1, name: 'A', gender: 'Female', role: 'Principal' }, { id: 2, name: 'B', gender: 'Male', role: 'Principal' }, { id: 3, name: 'C', gender: null, role: 'Secundario' }];
  it('por defecto muestra femeninas y las de género desconocido', () => {
    expect(visibleCharacters(cs as never, true).map((c) => c.id)).toEqual([1, 3]);
    expect(visibleCharacters(cs as never, false)).toHaveLength(3);
  });
  it('traduce el tipo de relación', () => {
    expect(relationLabel('PREQUEL')).toBe('Precuela');
    expect(relationLabel('SIDE_STORY')).toBe('Historia paralela');
    expect(relationLabel('RARE_THING')).toBe('Relacionada');
  });
});
