import { GENSHIN_CHARACTERS } from '../data/genshin';
import { nameLike, originLike } from './importWaifus';
import { uid } from './store';
import type { AppState, Character, Criterion, ListItem } from './types';

export interface Template {
  id: string;
  name: string;
  origin: string;
  criteria: Omit<Criterion, 'id'>[];
  items: { name: string; subtitle: string; image?: string; female?: boolean }[];
}

export const GENSHIN: Template = {
  id: 'genshin',
  name: 'Genshin Impact',
  origin: 'Genshin Impact',
  criteria: [
    { name: 'Daño / impacto en combate', group: 'obj', weight: 25, optional: false },
    { name: 'Utilidad en el equipo', group: 'obj', weight: 20, optional: false },
    { name: 'Comodidad de uso', group: 'obj', weight: 10, optional: false },
    { name: 'Diseño', group: 'obj', weight: 15, optional: false },
    { name: 'Historia y personalidad', group: 'pers', weight: 10, optional: false },
    { name: 'Cariño personal', group: 'pers', weight: 20, optional: false },
  ],
  items: GENSHIN_CHARACTERS,
};

export const TEMPLATES = [GENSHIN];

/** Crea una tier list desde una plantilla; opcionalmente agrega (o vincula) las chicas en Waifus. */
export function createFromTemplate(s: AppState, t: Template, opts: { alsoWaifus: boolean; now: number; listId?: string }) {
  const listId = opts.listId ?? uid();
  const characters = s.characters.slice();
  const items: ListItem[] = t.items.map((it, i) => {
    const item: ListItem = { id: uid(), name: it.name, subtitle: it.subtitle, image: it.image, scores: {}, plus: [], addedAt: opts.now + i };
    if (opts.alsoWaifus && it.female) {
      let ch = characters.find((c) => nameLike(it.name, c.name) && originLike(t.origin, c.origin));
      if (!ch) {
        const created: Character = { id: uid(), name: it.name, origin: t.origin, originType: 'juego', image: it.image, scores: {}, plus: [], addedAt: opts.now + i };
        characters.push(created);
        ch = created;
      }
      item.characterId = ch.id;
    }
    return item;
  });
  const criteria: Criterion[] = t.criteria.map((c) => ({ ...c, id: uid() }));
  const lists = [...s.lists, { id: listId, name: t.name, criteria, items, createdAt: opts.now }];
  return { state: { ...s, lists, characters }, listId };
}
