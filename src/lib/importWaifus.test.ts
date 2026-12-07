import { describe, expect, it } from 'vitest';
import type { CharacterCandidate } from './anilist';
import { initialState } from './defaults';
import { applyWaifuImport, pickCharacter, tierRule } from './importWaifus';

const cand = (id: number, name: string, titles: string[], alt: string[] = []): CharacterCandidate =>
  ({ id, name, alternatives: alt, image: 'https://img/' + id, media: titles.map((t) => ({ type: 'ANIME', titles: [t] })) });

describe('tierRule', () => {
  it('pasa los tiers anteriores a nota rápida (y Plus en diseño para los de diseño)', () => {
    expect(tierRule('LA WAIFU')).toEqual({ quick: 10, plus: [] });
    expect(tierRule('TOP 5').quick).toBe(9.8);
    expect(tierRule('Top 60').quick).toBe(9.4);
    expect(tierRule('S').quick).toBe(9.2);
    expect(tierRule('A').quick).toBe(8.5);
    expect(tierRule('Diseños GOD')).toEqual({ quick: 9.6, plus: ['diseno'] });
    expect(tierRule('Sepa judas').quick).toBeUndefined();
  });
});

describe('pickCharacter', () => {
  it('elige al personaje cuya obra coincide, aunque no sea el primer resultado', () => {
    const list = [cand(1, 'Mai Kawakami', ['Ijiranaide, Nagatoro-san']), cand(2, 'Mai Sakurajima', ['Seishun Buta Yarou wa Bunny Girl Senpai no Yume wo Minai'])];
    expect(pickCharacter('Mai', 'AoButa', list)?.id).toBe(2);
  });

  it('acepta la obra escrita en inglés o con un nombre corto conocido', () => {
    expect(pickCharacter('Yukino', 'Oregairu', [cand(5, 'Yukino Yukinoshita', ['Yahari Ore no Seishun Love Comedy wa Machigatteiru.'])])?.id).toBe(5);
    expect(pickCharacter('Rin Tohsaka', 'Fate/stay night', [cand(7, 'Rin Toosaka', ['Fate/stay night: Unlimited Blade Works'], ['Rin Tohsaka'])])?.id).toBe(7);
  });

  it('si ninguna obra coincide, no adivina', () => {
    expect(pickCharacter('Sakura', 'Cardcaptor Sakura', [cand(9, 'Sakura Haruno', ['Naruto'])])).toBeNull();
  });
});

describe('applyWaifuImport', () => {
  it('crea personajes con foto, obra, nota rápida, Plus y etiqueta del tier anterior', () => {
    const rows: [string, string, string][] = [['Diseños GOD', 'Chizuru', 'Rent-a-Girlfriend'], ['Sepa judas', 'Pino', 'Ergo Proxy']];
    const s = applyWaifuImport(initialState(), rows, [cand(3, 'Chizuru Mizuhara', ['Kanojo, Okarishimasu']), null], 5);
    expect(s.characters).toHaveLength(2);
    expect(s.characters[0]).toMatchObject({ name: 'Chizuru Mizuhara', anilistId: 3, image: 'https://img/3', origin: 'Rent-a-Girlfriend', originType: 'anime', quickScore: 9.6, plus: ['diseno'], tags: ['Lista anterior: Diseños GOD'] });
    expect(s.characters[1]).toMatchObject({ name: 'Pino', origin: 'Ergo Proxy', quickScore: undefined, plus: [] });
    expect(s.characters[1].image).toBeUndefined();
  });

  it('no duplica: reconoce las que ya existen por AniList o por nombre y obra', () => {
    const st = initialState();
    st.characters = [
      { id: 'x', anilistId: 3, name: 'Chizuru Mizuhara', origin: 'Kanojo', originType: 'anime', scores: { diseno: 10 }, plus: [], addedAt: 1 },
      { id: 'y', name: 'Zelda', origin: 'The Legend of Zelda', originType: 'juego', scores: {}, plus: [], addedAt: 1 },
    ];
    const rows: [string, string, string][] = [['A', 'Chizuru', 'Rent-a-Girlfriend'], ['B', 'zelda', 'the legend of zelda']];
    const s = applyWaifuImport(st, rows, [cand(3, 'Chizuru Mizuhara', ['Kanojo, Okarishimasu']), null], 5);
    expect(s.characters).toHaveLength(2);
    expect(s.characters[0]).toMatchObject({ id: 'x', scores: { diseno: 10 }, quickScore: 8.5 });
  });
});

describe('Sepa judas', () => {
  it('no se importan: la lista a cargar tiene 252 personajes', async () => {
    const { waifusToImport } = await import('./importWaifus');
    const rows = waifusToImport();
    expect(rows).toHaveLength(252);
    expect(rows.some((r) => r[0] === 'Sepa judas')).toBe(false);
  });

  it('quitar las ya cargadas solo borra las de Sepa judas sin calificar', async () => {
    const { removeUnknownImported } = await import('./importWaifus');
    const st = initialState();
    const base = { originType: 'anime' as const, plus: [], addedAt: 1, origin: 'x' };
    st.characters = [
      { ...base, id: '1', name: 'Pino', scores: {}, tags: ['Lista anterior: Sepa judas'] },
      { ...base, id: '2', name: 'Revy', scores: { diseno: 9 }, tags: ['Lista anterior: Sepa judas'] },
      { ...base, id: '3', name: 'Ais', scores: {}, tags: ['Lista anterior: LA WAIFU'] },
    ];
    expect(removeUnknownImported(st).characters.map((c) => c.id)).toEqual(['2', '3']);
  });
});

describe('reconocer duplicados sin AniList', () => {
  const manual = (id: string, name: string, origin: string, extra = {}) =>
    ({ id, name, origin, originType: 'anime' as const, scores: { diseno: 10 }, plus: [], addedAt: 1, image: 'https://img/' + id, ...extra });

  it('"Ais" de "Danmachi" es la misma que "Aiz Wallenstein" de su título largo', () => {
    const st = initialState();
    st.characters = [manual('m1', 'Aiz Wallenstein', 'Dungeon ni Deai wo Motomeru no wa Machigatteiru Darou ka')];
    const s = applyWaifuImport(st, [['LA WAIFU', 'Ais', 'Danmachi']], [null], 5);
    expect(s.characters).toHaveLength(1);
    expect(s.characters[0]).toMatchObject({ id: 'm1', quickScore: 10, tags: ['Lista anterior: LA WAIFU'] });
  });

  it('no confunde personajes de nombre parecido de otra obra', () => {
    const st = initialState();
    st.characters = [manual('m1', 'Mei Misaki', 'Another')];
    const s = applyWaifuImport(st, [['TOP 5', 'Mai', 'AoButa']], [null], 5);
    expect(s.characters).toHaveLength(2);
  });
});

describe('mergeImportedDuplicates', () => {
  it('une la importada con la que ya tenías: conserva la tuya y le pasa etiqueta y orden', async () => {
    const { mergeImportedDuplicates } = await import('./importWaifus');
    const st = initialState();
    st.characters = [
      { id: 'm1', name: 'Kurisu Makise', origin: 'Steins;Gate', originType: 'anime', scores: { diseno: 10 }, plus: [], addedAt: 1, image: 'https://img/k' },
      { id: 'i1', name: 'Kurisu', origin: 'Steins;Gate', originType: 'anime', scores: {}, plus: [], addedAt: 2, quickScore: 9.8, quickRank: 1, tags: ['Lista anterior: TOP 5'] },
      { id: 'i2', name: 'Mai', origin: 'AoButa', originType: 'anime', scores: {}, plus: [], addedAt: 2, quickScore: 9.8, quickRank: 2, tags: ['Lista anterior: TOP 5'] },
    ];
    st.prefs = { 'waifu:i1|m1': 'i1' };
    const { state, merged } = mergeImportedDuplicates(st);
    expect(merged).toBe(1);
    expect(state.characters.map((c) => c.id)).toEqual(['m1', 'i2']);
    expect(state.characters[0]).toMatchObject({ image: 'https://img/k', scores: { diseno: 10 }, quickScore: 9.8, quickRank: 1, tags: ['Lista anterior: TOP 5'] });
    expect(state.prefs).toEqual({});
  });
});
