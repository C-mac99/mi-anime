import { describe, expect, it } from 'vitest';
import { withAniListPhoto } from './characterPhoto';
import type { Character } from './types';

const ch: Character = { id: 'c', name: 'Pansy', origin: 'ORESUKI', originType: 'anime', scores: { diseno: 9 }, plus: [], addedAt: 1, customImage: 'data:x' };

describe('withAniListPhoto', () => {
  it('pone la foto y el id de AniList, quita la foto personalizada y conserva notas y nombre', () => {
    const p = withAniListPhoto(ch, { id: 77, name: 'Sumireko Sanshokuin', image: 'https://img/77' });
    expect(p).toEqual({ image: 'https://img/77', anilistId: 77, customImage: undefined });
  });
});
