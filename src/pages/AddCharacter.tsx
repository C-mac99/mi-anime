import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { searchCharacters, type CharacterResult } from '../lib/anilist';
import { uid, useStore } from '../lib/store';
import { pickImage, isUrl } from '../lib/image';
import { ORIGIN_LABEL } from '../lib/defaults';
import type { Character, OriginType } from '../lib/types';
import { BackBar, Cover, Icon, Seg } from '../components/ui';

export default function AddCharacter() {
  const { state, update } = useStore();
  const nav = useNavigate();
  const [mode, setMode] = useState<'api' | 'custom'>('api');
  const [q, setQ] = useState('');
  const [results, setResults] = useState<CharacterResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', origin: '', originType: 'anime' as OriginType, partner: '', image: '', link: '' });

  useEffect(() => {
    if (mode !== 'api' || q.trim().length < 2) { setResults([]); return; }
    const t = setTimeout(() => {
      setLoading(true); setError('');
      searchCharacters(q.trim()).then(setResults).catch((e) => setError(e.message)).finally(() => setLoading(false));
    }, 450);
    return () => clearTimeout(t);
  }, [q, mode]);

  const existing = new Set(state.characters.filter((c) => c.anilistId).map((c) => c.anilistId));

  const create = (data: Partial<Character>) => {
    const id = uid();
    const ch: Character = { id, scores: {}, plus: [], addedAt: Date.now(), name: '', origin: '', originType: 'otro', ...data };
    update((s) => ({ ...s, characters: [...s.characters, ch] }));
    nav(`/personaje/${id}`, { replace: true });
  };

  return (
    <div className="page sub">
      <BackBar title="Nuevo personaje" />
      <Seg value={mode} onChange={setMode} options={[['api', 'Buscar en AniList'], ['custom', 'Personalizado']]} />

      {mode === 'api' ? (
        <>
          <div className="search">
            <Icon name="search" size={18} />
            <input autoFocus aria-label="Buscar personaje" placeholder="Ej. Makise Kurisu" value={q} onChange={(e) => setQ(e.target.value)} />
            {loading && <div className="spinner" />}
          </div>
          {error && <div className="note">{error}</div>}
          <div className="col" style={{ gap: 10 }}>
            {results.map((r) => (
              <button key={r.id} disabled={existing.has(r.id)} className="card entry" style={{ border: 0, textAlign: 'left', padding: 10 }}
                onClick={() => create({ anilistId: r.id, name: r.name, image: r.image, origin: r.origin ?? '', originType: r.originType ?? 'anime' })}>
                <Cover src={r.image} name={r.name} w={50} h={70} radius={10} />
                <div className="grow col" style={{ gap: 3 }}>
                  <span style={{ fontSize: 14, fontWeight: 700 }}>{r.name}</span>
                  <span className="small muted ellipsis">{r.origin ?? 'Sin obra'}</span>
                </div>
                <span className="small" style={{ fontWeight: 700, color: existing.has(r.id) ? 'var(--mute)' : 'var(--acc)' }}>{existing.has(r.id) ? 'Ya está' : 'Agregar'}</span>
              </button>
            ))}
            <p className="small muted" style={{ margin: '4px 2px' }}>La foto viene de AniList; después puedes cambiarla por una tuya. ¿No está? Usa <b>Personalizado</b>.</p>
          </div>
        </>
      ) : (
        <div className="col" style={{ gap: 14 }}>
          <div className="row" style={{ gap: 14, alignItems: 'stretch' }}>
            <Cover src={form.image} name={form.name || '?'} w={120} h={168} radius={18} fontSize={24} />
            <div className="grow col" style={{ justifyContent: 'center' }}>
              <span className="small muted" style={{ fontWeight: 600 }}>Foto</span>
              <button className="btn primary small" onClick={async () => { const img = await pickImage(); if (img) setForm({ ...form, image: img }); }}><Icon name="upload" size={16} />Subir foto</button>
              <input className="field" style={{ height: 40, fontSize: 13 }} placeholder="o pega un enlace de imagen" value={form.link}
                onChange={(e) => setForm({ ...form, link: e.target.value, image: isUrl(e.target.value) ? e.target.value.trim() : form.image })} />
            </div>
          </div>
          <label className="lbl">Nombre<input className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ej. Zelda" /></label>
          <label className="lbl">De dónde es<input className="field" value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })} placeholder="Ej. The Legend of Zelda" /></label>
          <div className="col">
            <span className="small muted" style={{ fontWeight: 600 }}>Tipo</span>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              {(Object.keys(ORIGIN_LABEL) as OriginType[]).map((t) => (
                <button key={t} className={'chip' + (form.originType === t ? ' on' : '')} onClick={() => setForm({ ...form, originType: t })}>{ORIGIN_LABEL[t]}</button>
              ))}
            </div>
          </div>
          <label className="lbl">Su pareja (opcional)<input className="field" value={form.partner} onChange={(e) => setForm({ ...form, partner: e.target.value })} placeholder="Ej. Link" /></label>
          <button className="btn primary" disabled={!form.name.trim()} onClick={() => create({ name: form.name.trim(), origin: form.origin.trim(), originType: form.originType, partner: form.partner.trim() || undefined, customImage: form.image || undefined })}>Guardar y calificar</button>
        </div>
      )}
    </div>
  );
}
