import type { EntryKind, Status } from './types';

export interface MalItem {
  malId: number;
  kind: EntryKind;
  title: string;
  type: string;
  total?: number;
  progress: number;
  status: Status;
  /** Nota de MAL 1–10; 0 = sin nota. */
  score: number;
}

const STATUS: Record<string, Status> = {
  watching: 'viendo', reading: 'viendo', completed: 'completado', 'on-hold': 'pausa',
  dropped: 'abandonado', 'plan to watch': 'pendiente', 'plan to read': 'pendiente',
  // Exportaciones antiguas usan números.
  '1': 'viendo', '2': 'completado', '3': 'pausa', '4': 'abandonado', '6': 'pendiente',
};

const NOT_MAL = 'Ese archivo no parece una exportación de MyAnimeList';

export function parseMalXml(xml: string): MalItem[] {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const root = doc.documentElement;
  if (!root || root.nodeName !== 'myanimelist' || doc.getElementsByTagName('parsererror').length) throw new Error(NOT_MAL);
  const txt = (el: Element, tag: string) => el.getElementsByTagName(tag)[0]?.textContent?.trim() ?? '';
  const num = (el: Element, tag: string) => Number(txt(el, tag)) || 0;
  const out: MalItem[] = [];
  for (const el of Array.from(root.children)) {
    const isAnime = el.nodeName === 'anime';
    if (!isAnime && el.nodeName !== 'manga') continue;
    const malId = num(el, isAnime ? 'series_animedb_id' : 'manga_mangadb_id');
    const title = txt(el, isAnime ? 'series_title' : 'manga_title');
    if (!malId || !title) continue;
    const total = num(el, isAnime ? 'series_episodes' : 'manga_chapters');
    out.push({
      malId, kind: isAnime ? 'anime' : 'manga', title,
      type: txt(el, isAnime ? 'series_type' : 'manga_type') || (isAnime ? 'TV' : 'Manga'),
      total: total || undefined,
      progress: num(el, isAnime ? 'my_watched_episodes' : 'my_read_chapters'),
      status: STATUS[txt(el, 'my_status').toLowerCase()] ?? 'pendiente',
      score: Math.max(0, Math.min(10, num(el, 'my_score'))),
    });
  }
  return out;
}

/** Lee el archivo exportado (.xml.gz o .xml). */
export async function readMalFile(file: Blob): Promise<MalItem[]> {
  const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  let text: string;
  if (head[0] === 0x1f && head[1] === 0x8b) {
    const stream = file.stream().pipeThrough(new DecompressionStream('gzip'));
    text = await new Response(stream).text();
  } else {
    text = await file.text();
  }
  return parseMalXml(text);
}
