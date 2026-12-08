// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { parseMalXml } from './mal';

const animeXml = `<?xml version="1.0" encoding="UTF-8" ?>
<myanimelist>
  <myinfo><user_export_type>1</user_export_type></myinfo>
  <anime><series_animedb_id>9253</series_animedb_id><series_title><![CDATA[Steins;Gate]]></series_title><series_type>TV</series_type><series_episodes>24</series_episodes><my_watched_episodes>24</my_watched_episodes><my_score>10</my_score><my_status>Completed</my_status></anime>
  <anime><series_animedb_id>1</series_animedb_id><series_title>Cowboy Bebop</series_title><series_type>TV</series_type><series_episodes>26</series_episodes><my_watched_episodes>10</my_watched_episodes><my_score>0</my_score><my_status>Watching</my_status></anime>
  <anime><series_animedb_id>2</series_animedb_id><series_title>Tom &amp; Jerry</series_title><series_type>Movie</series_type><series_episodes>0</series_episodes><my_watched_episodes>0</my_watched_episodes><my_score>7</my_score><my_status>On-Hold</my_status></anime>
  <anime><series_animedb_id>3</series_animedb_id><series_title>X</series_title><series_type>OVA</series_type><series_episodes>2</series_episodes><my_watched_episodes>1</my_watched_episodes><my_score>3</my_score><my_status>Dropped</my_status></anime>
  <anime><series_animedb_id>4</series_animedb_id><series_title>Y</series_title><series_type>TV</series_type><series_episodes>12</series_episodes><my_watched_episodes>0</my_watched_episodes><my_score>0</my_score><my_status>Plan to Watch</my_status></anime>
</myanimelist>`;

const mangaXml = `<myanimelist><myinfo><user_export_type>2</user_export_type></myinfo>
  <manga><manga_mangadb_id>2</manga_mangadb_id><manga_title><![CDATA[Berserk]]></manga_title><manga_chapters>0</manga_chapters><my_read_chapters>370</my_read_chapters><my_score>10</my_score><my_status>Reading</my_status></manga>
  <manga><manga_mangadb_id>5</manga_mangadb_id><manga_title>Z</manga_title><manga_chapters>10</manga_chapters><my_read_chapters>0</my_read_chapters><my_score>0</my_score><my_status>Plan to Read</my_status></manga>
</myanimelist>`;

describe('parseMalXml', () => {
  it('lee los animes con su estado, progreso, total y nota', () => {
    const items = parseMalXml(animeXml);
    expect(items.map((i) => i.status)).toEqual(['completado', 'viendo', 'pausa', 'abandonado', 'pendiente']);
    expect(items[0]).toEqual({ malId: 9253, kind: 'anime', title: 'Steins;Gate', type: 'TV', total: 24, progress: 24, status: 'completado', score: 10 });
    expect(items[2].title).toBe('Tom & Jerry');
    expect(items[2].total).toBeUndefined();
    expect(items[1].score).toBe(0);
  });

  it('lee los mangas con capítulos leídos', () => {
    const items = parseMalXml(mangaXml);
    expect(items[0]).toEqual({ malId: 2, kind: 'manga', title: 'Berserk', type: 'Manga', total: undefined, progress: 370, status: 'viendo', score: 10 });
    expect(items[1].status).toBe('pendiente');
  });

  it('rechaza un archivo que no es de MyAnimeList', () => {
    expect(() => parseMalXml('<html><body>hola</body></html>')).toThrow('Ese archivo no parece una exportación de MyAnimeList');
    expect(() => parseMalXml('no es xml')).toThrow('Ese archivo no parece una exportación de MyAnimeList');
  });
});

describe('fechas de MAL', () => {
  it('trae fecha de inicio y de fin (0000-00-00 = sin fecha)', () => {
    const xml = `<myanimelist><anime><series_animedb_id>1</series_animedb_id><series_title>A</series_title><my_watched_episodes>1</my_watched_episodes><my_score>0</my_score><my_status>Completed</my_status><my_start_date>2024-03-02</my_start_date><my_finish_date>2024-04-10</my_finish_date></anime>
      <anime><series_animedb_id>2</series_animedb_id><series_title>B</series_title><my_watched_episodes>0</my_watched_episodes><my_score>0</my_score><my_status>Plan to Watch</my_status><my_start_date>0000-00-00</my_start_date><my_finish_date>0000-00-00</my_finish_date></anime></myanimelist>`;
    const [a, b] = parseMalXml(xml);
    expect([a.startedAt, a.completedAt]).toEqual(['2024-03-02', '2024-04-10']);
    expect([b.startedAt, b.completedAt]).toEqual([undefined, undefined]);
  });
});
