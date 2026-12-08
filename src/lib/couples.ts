import type { AppState, Character, Couple, CoupleMember } from './types';

const charOf = (s: AppState, m: CoupleMember) => (m.characterId ? s.characters.find((c) => c.id === m.characterId) : undefined);

export const memberName = (s: AppState, m: CoupleMember) => charOf(s, m)?.name ?? m.name;
export const memberImage = (s: AppState, m: CoupleMember) => { const c = charOf(s, m); return c ? c.customImage || c.image : m.image; };
export const coupleName = (s: AppState, c: Couple) => `${memberName(s, c.a)} × ${memberName(s, c.b)}`;

/** Parejas en las que aparece un personaje (por id en tu app o por AniList). */
export function couplesOf(s: AppState, ch: Pick<Character, 'id' | 'anilistId'>): Couple[] {
  const is = (m: CoupleMember) => m.characterId === ch.id || (!!ch.anilistId && m.anilistId === ch.anilistId);
  return (s.couples ?? []).filter((c) => is(c.a) || is(c.b));
}
