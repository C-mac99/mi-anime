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
