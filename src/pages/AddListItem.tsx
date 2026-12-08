import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { searchCharacters, searchMedia } from '../lib/anilist';
import { uid, useStore } from '../lib/store';
import { isUrl, pickImage } from '../lib/image';
import type { ListItem } from '../lib/types';
import { BackBar, Cover, Empty, GroupField, Icon, Seg } from '../components/ui';

type Src = 'manual' | 'anime' | 'manga' | 'personaje' | 'mios';
interface Hit { key: string; name: string; subtitle?: string; image?: string }

export default function AddListItem() {
  const { id = '' } = useParams();
  const { state, update } = useStore();
  const nav = useNavigate();
  const list = state.lists.find((l) => l.id === id);
  const [src, setSrc] = useState<Src>('manual');
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', subtitle: '', image: '', link: '' });
  const groups = [...new Set(list?.items.map((i) => i.group).filter(Boolean) as string[])];
  const [group, setGroup] = useState('');

  useEffect(() => {
    setError('');
    if (src === 'mios') {
      const needle = q.toLowerCase();
      const mine: Hit[] = [
        ...state.entries.map((e) => ({ key: 'e' + e.id, name: e.title, subtitle: e.kind === 'anime' ? 'Anime' : 'Manga', image: e.customCover || e.cover })),
        ...state.characters.map((c) => ({ key: 'c' + c.id, name: c.name, subtitle: c.origin, image: c.customImage || c.image })),
      ].filter((h) => !needle || h.name.toLowerCase().includes(needle));
      setHits(mine.slice(0, 40));
      return;
    }
    if (src === 'manual' || q.trim().length < 2) { setHits([]); return; }
    const t = setTimeout(() => {
      setLoading(true);
      const p: Promise<Hit[]> = src === 'personaje'
        ? searchCharacters(q.trim()).then((r) => r.map((c) => ({ key: 'c' + c.id, name: c.name, subtitle: c.origin, image: c.image })))
        : searchMedia(q.trim(), src === 'anime' ? 'ANIME' : 'MANGA').then((r) => r.map((m) => ({ key: 'm' + m.id, name: m.title, subtitle: [m.format, m.year].filter(Boolean).join(' · '), image: m.cover })));
      p.then(setHits).catch((e) => setError(e.message)).finally(() => setLoading(false));
    }, 450);
    return () => clearTimeout(t);
  }, [q, src, state.entries, state.characters]);

  if (!list) return <div className="page sub"><BackBar title="" /><Empty title="Lista no encontrada" /></div>;

  const add = (data: Partial<ListItem>) => {
    const iid = uid();
    const item: ListItem = { id: iid, name: '', scores: {}, plus: [], addedAt: Date.now(), ...(group.trim() ? { group: group.trim() } : {}), ...data };
    update((s) => ({ ...s, lists: s.lists.map((l) => (l.id === list.id ? { ...l, items: [...l.items, item] } : l)) }));
    nav(`/tiers/${list.id}/item/${iid}`, { replace: true });
  };

  return (
    <div className="page sub">
      <BackBar title={`Agregar a ${list.name}`} />
      {groups.length > 0 && <GroupField groups={groups} value={group} onChange={setGroup} />}
      <div className="chips">
        {([['manual', 'Personalizado'], ['mios', 'De mi app'], ['anime', 'Anime'], ['manga', 'Manga'], ['personaje', 'Personaje']] as [Src, string][]).map(([k, l]) => (
          <button key={k} className={'chip' + (src === k ? ' on' : '')} onClick={() => { setSrc(k); setHits([]); }}>{l}</button>
        ))}
      </div>

      {src === 'manual' ? (
        <div className="col" style={{ gap: 14 }}>
          <div className="row" style={{ gap: 14, alignItems: 'stretch' }}>
            <Cover src={form.image} name={form.name || '?'} w={110} h={154} radius={16} fontSize={22} />
            <div className="grow col" style={{ justifyContent: 'center' }}>
              <button className="btn primary small" onClick={async () => { const img = await pickImage(); if (img) setForm({ ...form, image: img }); }}><Icon name="upload" size={16} />Subir imagen</button>
              <input className="field" style={{ height: 40, fontSize: 13 }} placeholder="o pega un enlace" value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value, image: isUrl(e.target.value) ? e.target.value.trim() : form.image })} />
            </div>
          </div>
          <label className="lbl">Nombre<input className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="lbl">Detalle (opcional)<input className="field" value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} placeholder="Ej. de qué obra es" /></label>
          <button className="btn primary" disabled={!form.name.trim()} onClick={() => add({ name: form.name.trim(), subtitle: form.subtitle.trim() || undefined, customImage: form.image || undefined })}>Agregar y calificar</button>
        </div>
      ) : (
        <>
          <div className="search">
            <Icon name="search" size={18} />
            <input autoFocus aria-label="Buscar" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
            {loading && <div className="spinner" />}
          </div>
          {error && <div className="note">{error}</div>}
          <div className="col" style={{ gap: 10 }}>
            {hits.map((h) => (
              <button key={h.key} className="card entry" style={{ border: 0, textAlign: 'left', padding: 10 }} onClick={() => add({ name: h.name, subtitle: h.subtitle, image: h.image })}>
                <Cover src={h.image} name={h.name} w={46} h={64} radius={10} />
                <div className="grow col" style={{ gap: 3 }}>
                  <span style={{ fontSize: 14, fontWeight: 700 }}>{h.name}</span>
                  {h.subtitle && <span className="small muted ellipsis">{h.subtitle}</span>}
                </div>
                <span className="small" style={{ fontWeight: 700, color: 'var(--acc)' }}>Agregar</span>
              </button>
            ))}
            {src === 'mios' && !hits.length && <p className="small muted" style={{ textAlign: 'center' }}>No hay coincidencias en tu app.</p>}
          </div>
        </>
      )}
    </div>
  );
}
