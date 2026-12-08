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
  return d.Page.media.map(toMedia);
}

function toMedia(m: any): MediaResult {
  return {
    id: m.id, type: m.type,
    title: m.title.userPreferred || m.title.romaji,
    titleAlt: m.title.english && m.title.english !== m.title.romaji ? m.title.english : undefined,
    cover: m.coverImage?.extraLarge || m.coverImage?.large || undefined, color: m.coverImage?.color ?? undefined,
    format: FORMAT[m.format] ?? m.format ?? undefined,
    year: m.seasonYear ?? m.startDate?.year ?? undefined,
    total: (m.type === 'ANIME' ? m.episodes : m.chapters) ?? undefined,
    genres: m.genres ?? [],
    studio: m.studios?.nodes?.[0]?.name,
  };
}

export const formatLabel = (f?: string) => (f ? FORMAT[f.toUpperCase().replace(/\s+/g, '_')] ?? MAL_FORMAT[f] ?? f : undefined);
const MAL_FORMAT: Record<string, string> = { Movie: 'Película', Special: 'Especial', 'Light Novel': 'Novela ligera', Novel: 'Novela ligera', 'One-shot': 'One-shot', Manhwa: 'Manhwa', Manhua: 'Manhua', Doujinshi: 'Doujinshi' };

const sleepMs = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Busca en AniList por id de MyAnimeList, en lotes de 50, esperando si AniList pide calma. */
export async function fetchByMalIds(
  ids: number[], type: 'ANIME' | 'MANGA',
  opts: { sleep?: (ms: number) => Promise<void>; onProgress?: (done: number, total: number) => void } = {},
): Promise<Map<number, MediaResult>> {
  const sleep = opts.sleep ?? sleepMs;
  const q = `query ($ids: [Int], $type: MediaType) {
    Page(perPage: 50) { media(idMal_in: $ids, type: $type) {
      id idMal type format episodes chapters seasonYear startDate { year } genres
      title { romaji english userPreferred }
      coverImage { extraLarge large color }
      studios(isMain: true) { nodes { name } }
    } } }`;
  const out = new Map<number, MediaResult>();
  for (let i = 0; i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50);
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ query: q, variables: { ids: batch, type } }),
      });
      if (res.status === 429 && attempt < 3) {
        await sleep((Number(res.headers.get('Retry-After')) || 60) * 1000);
        continue;
      }
      if (!res.ok) throw new Error('No se pudo conectar con AniList.');
      const json = await res.json();
      for (const m of json.data?.Page?.media ?? []) if (m.idMal) out.set(m.idMal, toMedia(m));
      break;
    }
    opts.onProgress?.(Math.min(ids.length, i + 50), ids.length);
  }
  return out;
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

export interface CharacterCandidate {
  id: number;
  name: string;
  alternatives: string[];
  image?: string;
  media: { type: 'ANIME' | 'MANGA'; titles: string[] }[];
}

/** Busca varios personajes por nombre: en lotes chicos y, si un lote falla, uno por uno. */
export async function searchCharactersBatch(
  names: string[],
  opts: { sleep?: (ms: number) => Promise<void>; onProgress?: (done: number, total: number) => void } = {},
): Promise<{ results: CharacterCandidate[][]; error?: string; stats: { ok: number; failed: number } }> {
  const sleep = opts.sleep ?? sleepMs;
  const PER = 5;
  let error: string | undefined;
  let lastError = '';
  const stats = { ok: 0, failed: 0 };
  /** AniList permite ~30 consultas por minuto: se deja un respiro entre cada una. */
  const GAP = 2200;
  let first = true;

  const run = async (group: string[]): Promise<CharacterCandidate[][] | null> => {
    const vars = group.map((_, j) => `$s${j}: String`).join(', ');
    const parts = group.map((_, j) => `c${j}: Page(perPage: 4) { characters(search: $s${j}, sort: SEARCH_MATCH) {
      id name { full native alternative } image { large }
      media(perPage: 3, sort: POPULARITY_DESC) { nodes { type title { romaji english native userPreferred } synonyms } } } }`).join('\n');
    const variables = Object.fromEntries(group.map((n, j) => [`s${j}`, n]));
    for (let attempt = 0; ; attempt++) {
      if (!first) await sleep(GAP);
      first = false;
      let res: Response;
      try {
        res = await fetch(URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ query: `query (${vars}) { ${parts} }`, variables }),
        });
      } catch (e) {
        // Sin respuesta legible: suele ser que AniList frenó por exceso de consultas. Se espera un minuto.
        if (attempt < 2) { await sleep(65000); continue; }
        lastError = 'Sin conexión con AniList (' + (e instanceof Error ? e.message : String(e)) + ')';
        stats.failed++;
        return null;
      }
      if (res.status === 429 && attempt < 5) { await sleep((Number(res.headers.get('Retry-After')) || 60) * 1000); continue; }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.data) {
        lastError = 'AniList respondió ' + res.status + (json?.errors?.[0]?.message ? ': ' + json.errors[0].message : '');
        stats.failed++;
        return null;
      }
      stats.ok++;
      return group.map((_, j) => (json.data[`c${j}`]?.characters ?? []).map((c: any) => ({
        id: c.id,
        name: c.name?.full ?? '',
        alternatives: [c.name?.native, ...(c.name?.alternative ?? [])].filter(Boolean),
        image: c.image?.large ?? undefined,
        media: (c.media?.nodes ?? []).map((m: any) => ({
          type: m.type,
          titles: [m.title?.romaji, m.title?.english, m.title?.native, m.title?.userPreferred, ...(m.synonyms ?? [])].filter(Boolean),
        })),
      })));
    }
  };

  const results: CharacterCandidate[][] = [];
  for (let i = 0; i < names.length; i += PER) {
    const group = names.slice(i, i + PER);
    let got = await run(group);
    if (!got) {
      got = [];
      for (const n of group) {
        const one = await run([n]);
        if (!one) error = lastError;
        got.push(one?.[0] ?? []);
      }
    }
    results.push(...got);
    opts.onProgress?.(Math.min(names.length, i + PER), names.length);
  }
  return { results, error, stats };
}

export const FRANCHISE_RELATIONS = new Set(['PREQUEL', 'SEQUEL', 'PARENT', 'SIDE_STORY']);

/** Relaciones de franquicia (secuela, precuela, historia principal o paralela) del mismo tipo, de a 50 por consulta. */
export async function fetchRelations(
  ids: number[], type: 'ANIME' | 'MANGA',
  opts: { sleep?: (ms: number) => Promise<void>; onProgress?: (done: number, total: number) => void } = {},
): Promise<Map<number, number[]>> {
  const sleep = opts.sleep ?? sleepMs;
  const q = `query ($ids: [Int]) { Page(perPage: 50) { media(id_in: $ids) { id relations { edges { relationType node { id type } } } } } }`;
  const out = new Map<number, number[]>();
  for (let i = 0; i < ids.length; i += 50) {
    if (i) await sleep(2200);
    const batch = ids.slice(i, i + 50);
    for (let attempt = 0; ; attempt++) {
      let res: Response;
      try {
        res = await fetch(URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query: q, variables: { ids: batch } }) });
      } catch (e) {
        if (attempt < 2) { await sleep(65000); continue; }
        throw new Error('Sin conexión con AniList (' + (e instanceof Error ? e.message : String(e)) + ')');
      }
      if (res.status === 429 && attempt < 5) { await sleep((Number(res.headers.get('Retry-After')) || 60) * 1000); continue; }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.data) throw new Error('AniList respondió ' + res.status + (json?.errors?.[0]?.message ? ': ' + json.errors[0].message : ''));
      for (const m of json.data.Page.media ?? []) {
        out.set(m.id, (m.relations?.edges ?? []).filter((e: any) => FRANCHISE_RELATIONS.has(e.relationType) && e.node?.type === type).map((e: any) => e.node.id));
      }
      break;
    }
    opts.onProgress?.(Math.min(ids.length, i + 50), ids.length);
  }
  return out;
}

export interface MediaCharacter { id: number; name: string; image?: string; gender: string | null; role: string }
export interface MediaDetails { characters: MediaCharacter[]; related: { relation: string; type: string; media: MediaResult }[] }

const ROLE: Record<string, string> = { MAIN: 'Principal', SUPPORTING: 'Secundario', BACKGROUND: 'De fondo' };
const RELATION: Record<string, string> = {
  SEQUEL: 'Secuela', PREQUEL: 'Precuela', PARENT: 'Historia principal', SIDE_STORY: 'Historia paralela',
  SPIN_OFF: 'Spin-off', ALTERNATIVE: 'Versión alternativa', ADAPTATION: 'Adaptación', SOURCE: 'Original',
  SUMMARY: 'Resumen', COMPILATION: 'Compilación', CONTAINS: 'Contiene', CHARACTER: 'Comparte personajes', OTHER: 'Otra',
};
export const relationLabel = (t: string) => RELATION[t] ?? 'Relacionada';

/** Por defecto se muestran femeninas y las de género desconocido (pueden ser waifus). */
export const visibleCharacters = (cs: MediaCharacter[], onlyFemale: boolean) => (onlyFemale ? cs.filter((c) => c.gender !== 'Male') : cs);

/** Personajes y obras relacionadas de una obra de AniList, en una sola consulta. */
export async function fetchMediaDetails(anilistId: number): Promise<MediaDetails> {
  const q = `query ($id: Int) { Media(id: $id) {
    characters(perPage: 25, sort: [ROLE, FAVOURITES_DESC]) { edges { role node { id name { full } image { large } gender } } }
    relations { edges { relationType node { id type format episodes chapters seasonYear startDate { year } genres
      title { romaji english userPreferred } coverImage { extraLarge large color } studios(isMain: true) { nodes { name } } } } }
  } }`;
  type R = { Media: { characters: { edges: any[] }; relations: { edges: any[] } } };
  const d = await gql<R>(q, { id: anilistId });
  return {
    characters: (d.Media.characters?.edges ?? []).map((e) => ({
      id: e.node.id, name: e.node.name?.full ?? '', image: e.node.image?.large ?? undefined,
      gender: e.node.gender ?? null, role: ROLE[e.role] ?? e.role,
    })),
    related: (d.Media.relations?.edges ?? []).filter((e) => e.node?.type === 'ANIME' || e.node?.type === 'MANGA')
      .map((e) => ({ relation: relationLabel(e.relationType), type: e.relationType, media: toMedia(e.node) })),
  };
}
