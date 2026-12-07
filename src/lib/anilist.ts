const URL = 'https://graphql.anilist.co';

async function gql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const res = await fetch(URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  if (res.status === 429) throw new Error('AniList pide esperar un momento (demasiadas búsquedas). Intenta en un minuto.');
  if (!res.ok) throw new Error('No se pudo conectar con AniList.');
  const json = await res.json();
  if (json.errors?.length) throw new Error(json.errors[0].message);
  return json.data as T;
}

export interface MediaResult {
  id: number;
  type: 'ANIME' | 'MANGA';
  title: string;
  titleAlt?: string;
  cover?: string;
  color?: string;
  format?: string;
  year?: number;
  total?: number;
  genres: string[];
  studio?: string;
}

const FORMAT: Record<string, string> = {
  TV: 'TV', TV_SHORT: 'TV corto', MOVIE: 'Película', SPECIAL: 'Especial', OVA: 'OVA', ONA: 'ONA', MUSIC: 'Música',
  MANGA: 'Manga', NOVEL: 'Novela ligera', ONE_SHOT: 'One-shot',
};

export async function searchMedia(search: string, type: 'ANIME' | 'MANGA'): Promise<MediaResult[]> {
  const q = `query ($search: String, $type: MediaType) {
    Page(perPage: 15) { media(search: $search, type: $type, sort: SEARCH_MATCH) {
      id type format episodes chapters seasonYear startDate { year } genres
      title { romaji english userPreferred }
      coverImage { extraLarge large color }
      studios(isMain: true) { nodes { name } }
    } } }`;
  type R = { Page: { media: any[] } };
  const d = await gql<R>(q, { search, type });
  return d.Page.media.map((m) => ({
    id: m.id, type: m.type,
    title: m.title.userPreferred || m.title.romaji,
    titleAlt: m.title.english && m.title.english !== m.title.romaji ? m.title.english : undefined,
    cover: m.coverImage?.extraLarge || m.coverImage?.large, color: m.coverImage?.color ?? undefined,
    format: FORMAT[m.format] ?? m.format ?? undefined,
    year: m.seasonYear ?? m.startDate?.year ?? undefined,
    total: (m.type === 'ANIME' ? m.episodes : m.chapters) ?? undefined,
    genres: m.genres ?? [],
    studio: m.studios?.nodes?.[0]?.name,
  }));
}

export interface CharacterResult {
  id: number;
  name: string;
  nameNative?: string;
  image?: string;
  origin?: string;
  originType?: 'anime' | 'manga';
}

export async function searchCharacters(search: string): Promise<CharacterResult[]> {
  const q = `query ($search: String) {
    Page(perPage: 15) { characters(search: $search, sort: SEARCH_MATCH) {
      id name { full native } image { large }
      media(perPage: 1, sort: POPULARITY_DESC) { nodes { type title { userPreferred } } }
    } } }`;
  type R = { Page: { characters: any[] } };
  const d = await gql<R>(q, { search });
  return d.Page.characters.map((c) => {
    const m = c.media?.nodes?.[0];
    return {
      id: c.id, name: c.name.full, nameNative: c.name.native ?? undefined, image: c.image?.large,
      origin: m?.title?.userPreferred, originType: m ? (m.type === 'MANGA' ? 'manga' : 'anime') : undefined,
    };
  });
}
