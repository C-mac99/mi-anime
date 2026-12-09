import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { get, set } from 'idb-keyval';
import type { AppState, Character, Criterion, CustomList, Entry, ListItem, Rateable } from './types';
import { initialState, plusLabels } from './defaults';
import { coupleName, memberImage } from './couples';
import { computeScore, rankItems, type ScoreOptions } from './scoring';

export const STATE_KEY = 'mi-anime-state';
const KEY = STATE_KEY;

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

interface Store {
  state: AppState;
  ready: boolean;
  update: (fn: (s: AppState) => AppState) => void;
  replaceAll: (s: AppState) => void;
}

const Ctx = createContext<Store | null>(null);

/** Completa estados viejos o importados con lo que falte. */
export function normalize(raw: Partial<AppState> | undefined): AppState {
  const base = initialState();
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    criteria: { ...base.criteria, ...(raw.criteria ?? {}) },
    settings: { ...base.settings, ...(raw.settings ?? {}) },
    prefs: raw.prefs ?? {},
    history: raw.history ?? {},
    franchises: raw.franchises ?? [],
    couples: raw.couples ?? [],
    entries: raw.entries ?? [],
    characters: raw.characters ?? [],
    lists: raw.lists ?? [],
    version: 1,
  };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);
  const [ready, setReady] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    get(KEY).then((s) => { setState(normalize(s)); setReady(true); }).catch(() => setReady(true));
    if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  }, []);

  useEffect(() => {
    if (!ready) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { set(KEY, state).catch(console.error); }, 250);
  }, [state, ready]);

  const store = useMemo<Store>(() => ({
    state, ready,
    update: (fn) => setState((s) => fn(s)),
    replaceAll: (s) => setState(normalize(s)),
  }), [state, ready]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}

/* ---------- Colecciones: animes, mangas, waifus y tier lists propias ---------- */

export interface CollectionItem extends Rateable {
  name: string;
  sub: string;
  image?: string;
  href: string;
  provisional?: boolean;
  /** Etiquetas de Plus, p. ej. "Belleza+". */
  badges?: string[];
  /** Segunda foto y marca de pareja. */
  image2?: string;
  pair?: boolean;
  /** Va en la tier especial ♥, fuera del ranking. */
  special?: boolean;
  /** Menor de edad (etiqueta Loli): va en su propia fila, fuera del ranking. */
  minor?: boolean;
  /** Grupo dentro de una lista (juego / franquicia). */
  group?: string;
}

export interface Collection {
  key: string;
  name: string;
  criteria: Criterion[];
  items: CollectionItem[];
  rateHref: (id: string) => string;
}

const entryItem = (e: Entry): CollectionItem => ({
  id: e.id, scores: e.scores, plus: e.plus, quickScore: e.quickScore, quickRank: e.quickRank, name: e.title,
  sub: [e.format, e.year].filter(Boolean).join(' · '),
  image: e.customCover || e.cover, href: `/obra/${e.id}`,
  provisional: e.status !== 'completado',
});
const charItem = (c: Character): CollectionItem => ({
  id: c.id, scores: c.scores, plus: c.plus, quickScore: c.quickScore, quickRank: c.quickRank, name: c.name, sub: [c.origin, c.ageTag?.trim()].filter(Boolean).join(' · '),
  image: c.customImage || c.image, href: `/personaje/${c.id}`,
  ...(c.special ? { special: true } : {}),
  ...(isMinorTag(c.ageTag) ? { minor: true } : {}),
});

/** Etiquetas de tipo que se ofrecen (también se puede escribir otra). */
export const AGE_TAGS = ['Waifu', 'Milf', 'Loli'];
export const isMinorTag = (t?: string) => !!t && t.trim().toLowerCase() === 'loli';
const listItem = (l: CustomList, i: ListItem, ch?: Character): CollectionItem => ({
  id: i.id, scores: i.scores, plus: i.plus, name: i.name, sub: i.subtitle ?? '',
  image: i.customImage || (ch ? ch.customImage || ch.image : undefined) || i.image, href: `/tiers/${l.id}/item/${i.id}`,
  ...(i.group ? { group: i.group } : {}),
});

export function getCollection(state: AppState, key: string): Collection | null {
  const col = rawCollection(state, key);
  if (!col) return null;
  return { ...col, items: col.items.map((i) => (i.plus.length ? { ...i, badges: plusLabels(col.criteria, i.plus) } : i)) };
}

function rawCollection(state: AppState, key: string): Collection | null {
  if (key === 'anime' || key === 'manga') {
    return {
      key, name: key === 'anime' ? 'Animes' : 'Mangas', criteria: state.criteria[key],
      items: state.entries.filter((e) => e.kind === key && (e.status === 'completado' || e.status === 'viendo' || e.status === 'pausa' || e.status === 'abandonado')).map(entryItem),
      rateHref: (id) => `/obra/${id}`,
    };
  }
  if (key === 'pareja') {
    return {
      key, name: 'Parejas', criteria: state.criteria.pareja,
      items: (state.couples ?? []).map((c) => ({
        id: c.id, scores: c.scores, plus: c.plus, quickScore: c.quickScore, quickRank: c.quickRank,
        name: coupleName(state, c), sub: c.origin, image: memberImage(state, c.a), image2: memberImage(state, c.b), pair: true, href: `/pareja/${c.id}`,
      })),
      rateHref: (id) => `/pareja/${id}`,
    };
  }
  if (key === 'waifu') {
    return { key, name: 'Waifus', criteria: state.criteria.waifu, items: state.characters.map(charItem), rateHref: (id) => `/personaje/${id}` };
  }
  if (key.startsWith('list:')) {
    const l = state.lists.find((x) => x.id === key.slice(5));
    if (!l) return null;
    const chars = new Map(state.characters.map((c) => [c.id, c]));
    return { key, name: l.name, criteria: l.criteria, items: l.items.map((i) => listItem(l, i, i.characterId ? chars.get(i.characterId) : undefined)), rateHref: (id) => `/tiers/${l.id}/item/${id}` };
  }
  return null;
}

export const allCollectionKeys = (s: AppState) => ['anime', 'manga', 'waifu', 'pareja', ...s.lists.map((l) => 'list:' + l.id)];

export const defaultOpts = (s: AppState, over = true): ScoreOptions => ({ over, under: over, plusMult: s.settings.plusMult });

/** Ranking de una colección; lo marcado como tier especial va aparte (`special`) y no cuenta puestos. */
export function rankCollection(state: AppState, col: Collection, opts?: ScoreOptions) {
  const o = opts ?? defaultOpts(state);
  const scored = (pick: (i: CollectionItem) => boolean | undefined) => col.items.filter(pick).map((item) => ({ item, score: computeScore(item, col.criteria, o).score }));
  const special = scored((i) => i.special && !i.minor);
  // Las menores no se califican como waifus: van en su propia fila, sin puesto, pase lo que pase con su nota.
  const minors = scored((i) => i.minor);
  const items = special.length || minors.length ? col.items.filter((i) => !i.special && !i.minor) : col.items;
  return { ...rankItems(items, col.criteria, o, col.key, state.prefs), special, minors };
}

/** Empates exactos sin resolver (en el ranking libre y en el normal). */
export function pendingTies(state: AppState) {
  const out: { col: Collection; a: CollectionItem; b: CollectionItem; score: number }[] = [];
  const seen = new Set<string>();
  for (const key of allCollectionKeys(state)) {
    const col = getCollection(state, key);
    if (!col) continue;
    for (const over of [true, false]) {
      const opts = defaultOpts(state, over);
      const { ties, ranked } = rankCollection(state, col, opts);
      for (const [a, b] of ties) {
        const k = key + a.id + b.id;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push({ col, a, b, score: ranked.find((r) => r.item.id === a.id)!.score });
      }
    }
  }
  return out;
}

/* ---------- Ayudantes para editar ---------- */

export function patchEntry(s: AppState, id: string, patch: Partial<Entry>): AppState {
  return { ...s, entries: s.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)) };
}
export function patchCharacter(s: AppState, id: string, patch: Partial<Character>): AppState {
  return { ...s, characters: s.characters.map((c) => (c.id === id ? { ...c, ...patch } : c)) };
}
export function patchList(s: AppState, id: string, patch: Partial<CustomList>): AppState {
  return { ...s, lists: s.lists.map((l) => (l.id === id ? { ...l, ...patch } : l)) };
}
export function patchListItem(s: AppState, listId: string, itemId: string, patch: Partial<ListItem>): AppState {
  return { ...s, lists: s.lists.map((l) => (l.id === listId ? { ...l, items: l.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)) } : l)) };
}
/** Quita las preferencias de desempate que mencionan un id borrado. */
export function dropPrefs(s: AppState, id: string): AppState {
  const prefs: Record<string, string> = {};
  for (const [k, v] of Object.entries(s.prefs)) if (!k.includes(id)) prefs[k] = v;
  return { ...s, prefs };
}
