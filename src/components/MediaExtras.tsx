import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FRANCHISE_RELATIONS, fetchMediaDetails, visibleCharacters, type MediaDetails } from '../lib/anilist';
import { uid, useStore } from '../lib/store';
import type { Entry } from '../lib/types';
import { Cover, useToast } from './ui';

const cache = new Map<number, MediaDetails>();

/** En la ficha de un anime/manga: sus personajes y sus obras relacionadas, listos para agregar. */
export function MediaExtras({ e }: { e: Entry }) {
  const { state, update } = useStore();
  const [data, setData] = useState<MediaDetails | null>(e.anilistId ? cache.get(e.anilistId) ?? null : null);
  const [error, setError] = useState('');
  const [onlyFemale, setOnlyFemale] = useState(true);
  const [toast, show] = useToast();

  const load = () => {
    if (!e.anilistId) return;
    setError('');
    fetchMediaDetails(e.anilistId).then((d) => { cache.set(e.anilistId!, d); setData(d); }).catch((x) => setError(x instanceof Error ? x.message : 'No se pudo cargar'));
  };
  useEffect(() => { if (e.anilistId && !cache.has(e.anilistId)) load(); }, [e.anilistId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!e.anilistId) return null;
  if (error) return <div className="note">No se pudieron cargar personajes y obras relacionadas ({error}). <button className="link" onClick={load}>Reintentar</button></div>;
  if (!data) return <div className="card row" style={{ padding: 14, gap: 10 }}><div className="spinner" /><span className="small muted">Cargando personajes y obras relacionadas…</span></div>;

  const chars = visibleCharacters(data.characters, onlyFemale);
  const charByAni = new Map(state.characters.filter((c) => c.anilistId).map((c) => [c.anilistId!, c.id]));
  const entryByAni = new Map(state.entries.filter((x) => x.anilistId).map((x) => [x.anilistId!, x.id]));

  return (
    <>
      {data.characters.length > 0 && (
        <div className="col" style={{ gap: 8 }}>
          <div className="row between" style={{ padding: '0 4px' }}>
            <h2 style={{ fontSize: 15 }}>Personajes</h2>
            <button className="link" style={{ padding: 0 }} onClick={() => setOnlyFemale(!onlyFemale)}>{onlyFemale ? 'Ver todos' : 'Solo femeninos'}</button>
          </div>
          <div className="chips" style={{ gap: 10 }}>
            {chars.map((c) => {
              const mine = charByAni.get(c.id);
              return (
                <div key={c.id} className="card col" style={{ width: 104, flex: 'none', padding: 6, gap: 4 }}>
                  <Cover src={c.image} name={c.name} w="100%" h={124} radius={10} fontSize={16} />
                  <span className="ellipsis" style={{ fontSize: 12, fontWeight: 700 }}>{c.name}</span>
                  <span className="small muted" style={{ fontSize: 10 }}>{c.role}</span>
                  {mine ? (
                    <Link to={`/personaje/${mine}`} className="btn small" style={{ height: 30, fontSize: 11 }}>En Waifus ✓</Link>
                  ) : (
                    <button className="btn small primary" style={{ height: 30, fontSize: 11 }} onClick={() => {
                      update((s) => ({ ...s, characters: [...s.characters, { id: uid(), anilistId: c.id, name: c.name, image: c.image, origin: e.title, originType: e.kind, scores: {}, plus: [], addedAt: Date.now() }] }));
                      show(`${c.name} agregada a Waifus`);
                    }}>+ Waifus</button>
                  )}
                </div>
              );
            })}
            {!chars.length && <span className="small muted">No hay personajes femeninos registrados. Toca "Ver todos".</span>}
          </div>
        </div>
      )}

      {data.related.length > 0 && (
        <div className="col" style={{ gap: 8 }}>
          <h2 style={{ fontSize: 15, padding: '0 4px' }}>Obras relacionadas</h2>
          <div className="card list" style={{ padding: '2px 12px' }}>
            {data.related.map(({ relation, type, media: m }) => {
              const mine = entryByAni.get(m.id);
              return (
                <div key={m.id} className="row" style={{ padding: '9px 0', gap: 10 }}>
                  <Cover src={m.cover} name={m.title} w={38} h={54} radius={8} fontSize={11} />
                  <div className="grow col" style={{ gap: 2, minWidth: 0 }}>
                    <span className="ellipsis" style={{ fontSize: 13, fontWeight: 700 }}>{m.title}</span>
                    <span className="small muted ellipsis">{[relation, m.type === 'MANGA' ? 'Manga' : m.format, m.year].filter(Boolean).join(' · ')}</span>
                  </div>
                  {mine ? (
                    <Link to={`/obra/${mine}`} className="small" style={{ fontWeight: 700, color: 'var(--mute)' }}>En tu lista ›</Link>
                  ) : (
                    <button className="link" onClick={() => {
                      const newId = uid();
                      const kind = m.type === 'MANGA' ? 'manga' : 'anime';
                      const fr = kind === e.kind && FRANCHISE_RELATIONS.has(type) ? state.franchises?.find((f) => f.members.includes(e.id)) : undefined;
                      update((s) => ({ ...s, franchises: fr ? (s.franchises ?? []).map((f) => (f.id === fr.id ? { ...f, members: [...f.members, newId] } : f)) : s.franchises, entries: [...s.entries, {
                        id: newId, kind, anilistId: m.id, title: m.title, cover: m.cover, color: m.color,
                        format: m.format, year: m.year, total: m.total, genres: m.genres.slice(0, 3), studio: m.studio,
                        scores: {}, plus: [], status: 'pendiente', progress: 0, addedAt: Date.now(),
                      }] }));
                      show(`${m.title} agregada como Pendiente${fr ? ` y sumada a ${fr.name}` : ''}`);
                    }}>Agregar</button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
      {toast}
    </>
  );
}
