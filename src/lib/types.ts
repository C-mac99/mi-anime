import type { Snapshot } from './history';

export type Group = 'obj' | 'pers';

export interface Criterion {
  id: string;
  name: string;
  group: Group;
  weight: number;
  /** Puede marcarse "No aplica" (romance, cierre, nostalgia, pareja…) */
  optional: boolean;
}

/** Nota 1–15 en pasos de 0.5, 'na' = no aplica. Sin clave = sin calificar. */
export type ScoreValue = number | 'na';

export interface Rateable {
  id: string;
  scores: Record<string, ScoreValue>;
  plus: string[];
  /** Nota rápida 1–10 (p. ej. la de MyAnimeList): cuenta solo si no hay criterios calificados. */
  quickScore?: number;
  /** Posición en la lista de donde vino la nota rápida: desempata sin preguntar. */
  quickRank?: number;
  /** Puntaje ya calculado (p. ej. el promedio de una franquicia): reemplaza a los criterios. */
  fixedScore?: number;
  fixedQuick?: boolean;
}

export type EntryKind = 'anime' | 'manga';
export type Status = 'viendo' | 'completado' | 'pendiente' | 'pausa' | 'abandonado';

export interface Entry extends Rateable {
  kind: EntryKind;
  anilistId?: number;
  malId?: number;
  title: string;
  cover?: string;
  customCover?: string;
  color?: string;
  format?: string;
  year?: number;
  total?: number;
  progress: number;
  status: Status;
  /** Fechas AAAA-MM-DD en que empezaste y terminaste. */
  startedAt?: string;
  completedAt?: string;
  genres?: string[];
  studio?: string;
  addedAt: number;
}

/** Obra completa: varias temporadas/películas que se rankean juntas por su promedio. */
export interface Franchise {
  id: string;
  kind: EntryKind;
  name: string;
  members: string[];
  /** Partes que "carrean" la nota: pesan doble en el promedio. */
  carry: string[];
  cover?: string;
}

/** Integrante de una pareja: una de tus waifus, un personaje de AniList o un nombre libre. */
export interface CoupleMember {
  characterId?: string;
  anilistId?: number;
  name: string;
  image?: string;
}

export interface Couple extends Rateable {
  a: CoupleMember;
  b: CoupleMember;
  origin: string;
  addedAt: number;
}

export type OriginType = 'anime' | 'manga' | 'juego' | 'otro';

export interface Character extends Rateable {
  anilistId?: number;
  name: string;
  image?: string;
  customImage?: string;
  origin: string;
  originType: OriginType;
  /** Etiquetas libres, p. ej. el tier de una lista anterior. */
  tags?: string[];
  partner?: string;
  /** Tier especial ♥: arriba de todo y fuera del conteo (no mueve los puestos de las demás). */
  special?: boolean;
  /** Tipo por edad: Waifu, Milf, Loli… Solo "Loli" cambia algo: va en su propia fila, fuera del ranking. */
  ageTag?: string;
  addedAt: number;
}

export interface ListItem extends Rateable {
  name: string;
  /** Vinculado a una waifu: comparte su foto y nombre. */
  characterId?: string;
  subtitle?: string;
  image?: string;
  customImage?: string;
  /** Juego o franquicia dentro de la lista (p. ej. en Gachas), para filtrar. */
  group?: string;
  addedAt: number;
}

export interface CustomList {
  id: string;
  name: string;
  criteria: Criterion[];
  items: ListItem[];
  createdAt: number;
}

export interface Settings {
  overMax: number;
  /** Nota mínima por criterio (negativa = degradar). */
  underMin: number;
  plusMult: number;
}

export interface AppState {
  version: 1;
  entries: Entry[];
  characters: Character[];
  lists: CustomList[];
  criteria: { anime: Criterion[]; manga: Criterion[]; waifu: Criterion[]; pareja: Criterion[] };
  /** Desempates: clave "colección:idA|idB" (ids ordenados) → id ganador */
  prefs: Record<string, string>;
  /** Fotos diarias de cada ranking (clave de colección → fotos). */
  history?: Record<string, Snapshot[]>;
  franchises?: Franchise[];
  couples?: Couple[];
  settings: Settings;
}
