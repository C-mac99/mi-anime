import { HSR_CHARACTERS, WUWA_CHARACTERS } from '../data/gachas';
import { GENSHIN_CHARACTERS } from '../data/genshin';
import { nameLike, originLike } from './importWaifus';
import { uid } from './store';
import type { AppState, Character, Criterion, ListItem } from './types';

export interface TemplateItem {
  name: string; subtitle: string; image?: string; female?: boolean; group?: string;
  /** Otra persona aunque el nombre se parezca (The Herta ≠ Herta): en Waifus solo se une por nombre exacto. */
  distinct?: boolean;
}

export interface Template {
  id: string;
  name: string;
  /** Origen de las waifus que crea (si el personaje no trae su propio grupo). */
  origin: string;
  criteria: Omit<Criterion, 'id'>[];
  items: TemplateItem[];
}

const GAMEPLAY: Omit<Criterion, 'id'>[] = [
  { name: 'Daño / impacto en combate', group: 'obj', weight: 25, optional: false },
  { name: 'Utilidad en el equipo', group: 'obj', weight: 20, optional: false },
  { name: 'Comodidad de uso', group: 'obj', weight: 10, optional: false },
  { name: 'Diseño', group: 'obj', weight: 15, optional: false },
  { name: 'Historia y personalidad', group: 'pers', weight: 10, optional: false },
  { name: 'Cariño personal', group: 'pers', weight: 20, optional: false },
];

export const GENSHIN: Template = {
  id: 'genshin',
  name: 'Genshin Impact',
  origin: 'Genshin Impact',
  criteria: GAMEPLAY,
  items: GENSHIN_CHARACTERS,
};

const inGroup = (group: string, items: TemplateItem[]) => items.map((i) => ({ ...i, group }));

export const GACHAS: Template = {
  id: 'gachas',
  name: 'Gachas',
  origin: '',
  criteria: GAMEPLAY,
  items: [
    ...inGroup('Genshin Impact', GENSHIN_CHARACTERS),
    ...inGroup('Honkai: Star Rail', HSR_CHARACTERS),
    ...inGroup('Wuthering Waves', WUWA_CHARACTERS),
  ],
};

export const TEMPLATES = [GACHAS, GENSHIN];

/** Juegos / franquicias de una plantilla, en orden. */
export const templateGroups = (t: Template) => [...new Set(t.items.map((i) => i.group).filter(Boolean) as string[])];

/** Arma el elemento de la lista; si es chica y se pide, la agrega (o vincula) en Waifus. */
function makeItem(t: Template, it: TemplateItem, characters: Character[], alsoWaifus: boolean, at: number): ListItem {
  const item: ListItem = { id: uid(), name: it.name, subtitle: it.subtitle, image: it.image, scores: {}, plus: [], addedAt: at };
  if (it.group) item.group = it.group;
  if (alsoWaifus && it.female) item.characterId = linkWaifu(characters, it, it.group || t.origin, at);
  return item;
}

function linkWaifu(characters: Character[], it: TemplateItem, origin: string, at: number) {
  let ch = characters.find((c) => (it.distinct ? c.name.toLowerCase() === it.name.toLowerCase() : nameLike(it.name, c.name)) && originLike(origin, c.origin));
  if (!ch) {
    ch = { id: uid(), name: it.name, origin, originType: 'juego', image: it.image, scores: {}, plus: [], addedAt: at };
    characters.push(ch);
  }
  return ch.id;
}

/** Crea una tier list desde una plantilla; opcionalmente agrega (o vincula) las chicas en Waifus. */
export function createFromTemplate(s: AppState, t: Template, opts: { alsoWaifus: boolean; now: number; listId?: string }) {
  const listId = opts.listId ?? uid();
  const characters = s.characters.slice();
  const items = t.items.map((it, i) => makeItem(t, it, characters, opts.alsoWaifus, opts.now + i));
  const criteria: Criterion[] = t.criteria.map((c) => ({ ...c, id: uid() }));
  const lists = [...s.lists, { id: listId, name: t.name, criteria, items, createdAt: opts.now }];
  return { state: { ...s, lists, characters }, listId };
}

/**
 * Convierte una lista existente (p. ej. la de Genshin) en la de la plantilla: lo que ya tenía queda
 * con sus notas y pasa al grupo `fromGroup`; se agregan los personajes que faltan.
 */
export function convertToTemplate(s: AppState, listId: string, t: Template, opts: { fromGroup: string; alsoWaifus: boolean; now: number }): AppState {
  const list = s.lists.find((l) => l.id === listId);
  if (!list) return s;
  const characters = s.characters.slice();
  const items = list.items.map((i) => (i.group ? i : { ...i, group: opts.fromGroup }));
  const had = items.slice();
  t.items.forEach((it, k) => {
    const group = it.group || opts.fromGroup;
    if (had.some((i) => i.group === group && nameLike(i.name, it.name))) return;
    items.push(makeItem(t, it, characters, opts.alsoWaifus, opts.now + k));
  });
  const lists = s.lists.map((l) => (l.id === listId ? { ...l, name: t.name, items } : l));
  return { ...s, lists, characters };
}
