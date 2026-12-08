import { describe, expect, it } from 'vitest';
import { initialState } from './defaults';
import { createFromTemplate, GENSHIN } from './templates';
import { getCollection } from './store';

describe('plantilla Genshin Impact', () => {
  it('trae personajes jugables de ambos géneros, sin repetidos, con criterios de jugabilidad', () => {
    const names = GENSHIN.items.map((i) => i.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names.length).toBeGreaterThan(90);
    expect(GENSHIN.items.some((i) => !i.female)).toBe(true);
    expect(GENSHIN.criteria.map((c) => c.name)).toContain('Daño / impacto en combate');
  });

  it('crea la tier list con todos y, si se pide, agrega las chicas a Waifus vinculadas', () => {
    const { state, listId } = createFromTemplate(initialState(), GENSHIN, { alsoWaifus: true, now: 5 });
    const list = state.lists.find((l) => l.id === listId)!;
    expect(list.name).toBe('Genshin Impact');
    expect(list.items).toHaveLength(GENSHIN.items.length);
    const females = GENSHIN.items.filter((i) => i.female).length;
    expect(state.characters).toHaveLength(females);
    expect(state.characters.every((c) => c.origin === 'Genshin Impact' && c.originType === 'juego')).toBe(true);
    const raiden = list.items.find((i) => i.name === 'Raiden Shogun')!;
    expect(state.characters.find((c) => c.id === raiden.characterId)?.name).toBe('Raiden Shogun');
    expect(list.items.find((i) => i.name === 'Zhongli')!.characterId).toBeUndefined();
  });

  it('no duplica waifus que ya tenías: las vincula', () => {
    const s0 = initialState();
    s0.characters = [{ id: 'mine', name: 'Raiden', origin: 'Genshin Impact', originType: 'juego', scores: { diseno: 11 }, plus: [], addedAt: 1, customImage: 'mia.png' }];
    const { state, listId } = createFromTemplate(s0, GENSHIN, { alsoWaifus: true, now: 5 });
    expect(state.characters.filter((c) => /raiden/i.test(c.name))).toHaveLength(1);
    const item = state.lists.find((l) => l.id === listId)!.items.find((i) => i.name === 'Raiden Shogun')!;
    expect(item.characterId).toBe('mine');
    const col = getCollection(state, 'list:' + listId)!;
    expect(col.items.find((i) => i.id === item.id)!.image).toBe('mia.png');
  });

  it('sin la opción no toca Waifus', () => {
    const { state } = createFromTemplate(initialState(), GENSHIN, { alsoWaifus: false, now: 5 });
    expect(state.characters).toHaveLength(0);
  });
});

describe('plantilla Gachas', () => {
  it('junta Genshin, Star Rail y Wuthering Waves, cada personaje con su juego', async () => {
    const { GACHAS } = await import('./templates');
    const groups = new Map<string, number>();
    for (const i of GACHAS.items) groups.set(i.group!, (groups.get(i.group!) ?? 0) + 1);
    expect([...groups.keys()]).toEqual(['Genshin Impact', 'Honkai: Star Rail', 'Wuthering Waves']);
    for (const n of groups.values()) expect(n).toBeGreaterThan(50);
    const keys = GACHAS.items.map((i) => i.group + '|' + i.name);
    expect(new Set(keys).size).toBe(keys.length);
    expect(GACHAS.items.find((i) => i.name === 'Camellya')).toMatchObject({ group: 'Wuthering Waves', female: true });
    expect(GACHAS.items.find((i) => i.name === 'Kafka')).toMatchObject({ group: 'Honkai: Star Rail', female: true });
    expect(GACHAS.items.find((i) => i.name === 'Jiyan')?.female).toBe(false);
  });

  it('las chicas van a Waifus con el juego como origen y los elementos guardan su juego', async () => {
    const { GACHAS } = await import('./templates');
    const { state, listId } = createFromTemplate(initialState(), GACHAS, { alsoWaifus: true, now: 5 });
    const list = state.lists.find((l) => l.id === listId)!;
    expect(list.name).toBe('Gachas');
    const kafka = list.items.find((i) => i.name === 'Kafka')!;
    expect(kafka.group).toBe('Honkai: Star Rail');
    expect(state.characters.find((c) => c.id === kafka.characterId)).toMatchObject({ origin: 'Honkai: Star Rail', originType: 'juego' });
    const col = getCollection(state, 'list:' + listId)!;
    expect(col.items.find((i) => i.id === kafka.id)!.group).toBe('Honkai: Star Rail');
  });

  it('convierte una lista de Genshin en Gachas sin perder notas ni duplicar', async () => {
    const { GACHAS, convertToTemplate } = await import('./templates');
    const made = createFromTemplate(initialState(), GENSHIN, { alsoWaifus: true, now: 5 });
    let s = made.state;
    const list0 = s.lists.find((l) => l.id === made.listId)!;
    const raiden0 = list0.items.find((i) => i.name === 'Raiden Shogun')!;
    s = { ...s, lists: s.lists.map((l) => (l.id === made.listId ? { ...l, items: [...l.items.map((i) => (i.id === raiden0.id ? { ...i, scores: { x: 9 } } : i)), { id: 'oc', name: 'Mi OC', scores: {}, plus: [], addedAt: 9 }] } : l)) };
    const waifusBefore = s.characters.length;
    const out = convertToTemplate(s, made.listId, GACHAS, { fromGroup: 'Genshin Impact', alsoWaifus: true, now: 10 });
    const list = out.lists.find((l) => l.id === made.listId)!;
    expect(list.name).toBe('Gachas');
    expect(list.criteria).toBe(list0.criteria);
    const raidens = list.items.filter((i) => i.name === 'Raiden Shogun');
    expect(raidens).toHaveLength(1);
    expect(raidens[0]).toMatchObject({ id: raiden0.id, scores: { x: 9 }, group: 'Genshin Impact', characterId: raiden0.characterId });
    expect(list.items.find((i) => i.id === 'oc')!.group).toBe('Genshin Impact');
    expect(list.items).toHaveLength(GACHAS.items.length + 1);
    const newFemales = list.items.filter((i) => i.group !== 'Genshin Impact' && GACHAS.items.find((t) => t.name === i.name && t.group === i.group)?.female);
    expect(newFemales.every((i) => out.characters.some((c) => c.id === i.characterId && c.origin === i.group))).toBe(true);
    expect(out.characters.length).toBeGreaterThan(waifusBefore + 80);
    // Las versiones alternas (March 7th Imaginaria) comparten la misma waifu.
    const march = list.items.filter((i) => i.name.startsWith('March 7th'));
    expect(new Set(march.map((i) => i.characterId)).size).toBe(1);
  });
});

describe('personajes distintos con nombre parecido', () => {
  it('The Herta no se une a Herta en Waifus', async () => {
    const { GACHAS } = await import('./templates');
    const { state, listId } = createFromTemplate(initialState(), GACHAS, { alsoWaifus: true, now: 1 });
    const l = state.lists.find((x) => x.id === listId)!;
    const id = (n: string) => l.items.find((i) => i.name === n)!.characterId;
    expect(id('The Herta')).not.toBe(id('Herta'));
    expect(id('Robin • Summeretto')).toBe(id('Robin'));
  });
});
