import type { Character } from './types';

/** Cambios para usar la foto de un resultado de AniList (la foto personalizada la taparía). */
export function withAniListPhoto(_ch: Character, r: { id: number; name: string; image?: string }): Partial<Character> {
  return { image: r.image, anilistId: r.id, customImage: undefined };
}
