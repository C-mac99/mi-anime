import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { searchMedia, type MediaResult } from '../lib/anilist';
import { uid, useStore } from '../lib/store';
import { pickImage } from '../lib/image';
import type { EntryKind, Status } from '../lib/types';
import { STATUS_LABEL } from '../lib/defaults';
import { BackBar, Cover, Icon, Seg, Sheet } from '../components/ui';

export default function AddEntry() {
  const kind = (useParams().kind as EntryKind) === 'manga' ? 'manga' : 'anime';
  const { state, update } = useStore();
  const nav = useNavigate();
  const [mode, setMode] = useState<'api' | 'manual'>('api');
  const [q, setQ] = useState('');
  const [results, setResults] = useState<MediaResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [chosen, setChosen] = useState<MediaResult | null>(null);
  const [manual, setManual] = useState({ title: '', total: '', format: '', year: '', cover: '' });

  useEffect(() => {
    if (mode !== 'api' || q.trim().length < 2) { setResults([]); return; }
    const t = setTimeout(() => {
      setLoading(true); setError('');
      searchMedia(q.trim(), kind === 'anime' ? 'ANIME' : 'MANGA')
        .then(setResults).catch((e) => setError(e.message)).finally(() => setLoading(false));
    }, 450);
    return () => clearTimeout(t);
  }, [q, mode, kind]);

  const existing = new Set(state.entries.filter((e) => e.anilistId).map((e) => e.anilistId));

  const add = (status: Status, m?: MediaResult) => {
    const id = uid();
    const total = m ? m.total : manual.total ? Number(manual.total) : undefined;
    update((s) => ({
      ...s,
      entries: [...s.entries, {
        id, kind, scores: {}, plus: [], status, addedAt: Date.now(),
        progress: status === 'completado' && total ? total : 0,
        ...(m
          ? { anilistId: m.id, title: m.title, cover: m.cover, color: m.color, format: m.format, year: m.year, total: m.total, genres: m.genres.slice(0, 3), studio: m.studio }
          : { title: manual.title.trim(), customCover: manual.cover || undefined, format: manual.format || undefined, year: manual.year ? Number(manual.year) : undefined, total }),
      }],
    }));
    nav(`/obra/${id}`, { replace: true });
  };

  const statusSheet = (onPick: (s: Status) => void, onClose: () => void, title: string) => (
    <Sheet onClose={onClose}>
      <span style={{ fontSize: 17, fontWeight: 800 }}>{title}</span>
      <div className="col" style={{ gap: 10 }}>
        {(['completado', 'viendo', 'pendiente', 'pausa', 'abandonado'] as Status[]).map((s) => (
          <button key={s} className={'btn' + (s === 'completado' ? ' primary' : '')} onClick={() => onPick(s)}>{STATUS_LABEL[s]}</button>
        ))}
      </div>
    </Sheet>
  );

  const [manualSheet, setManualSheet] = useState(false);

  return (
    <div className="page sub">
      <BackBar title={kind === 'anime' ? 'Agregar anime' : 'Agregar manga'} />
      <Seg value={mode} onChange={setMode} options={[['api', 'Buscar en AniList'], ['manual', 'Manual']]} />

      {mode === 'api' ? (
        <>
          <div className="search">
            <Icon name="search" size={18} />
            <input autoFocus aria-label="Buscar" placeholder={kind === 'anime' ? 'Ej. Steins;Gate' : 'Ej. Berserk'} value={q} onChange={(e) => setQ(e.target.value)} />
            {loading && <div className="spinner" />}
          </div>
          {error && <div className="note">{error}</div>}
          <div className="col" style={{ gap: 10 }}>
            {results.map((m) => (
              <button key={m.id} className="card entry" style={{ border: 0, textAlign: 'left', padding: 10 }} onClick={() => !existing.has(m.id) && setChosen(m)} disabled={existing.has(m.id)}>
                <Cover src={m.cover} name={m.title} w={50} h={70} radius={10} />
                <div className="grow col" style={{ gap: 3 }}>
                  <span style={{ fontSize: 14, fontWeight: 700 }}>{m.title}</span>
                  {m.titleAlt && <span className="small muted ellipsis">{m.titleAlt}</span>}
                  <span className="small muted">{[m.format, m.year, m.total ? `${m.total} ${kind === 'anime' ? 'eps' : 'caps'}` : ''].filter(Boolean).join(' · ')}</span>
                </div>
                <span className="small" style={{ fontWeight: 700, color: existing.has(m.id) ? 'var(--mute)' : 'var(--acc)' }}>{existing.has(m.id) ? 'Ya está' : 'Agregar'}</span>
              </button>
            ))}
            {!loading && q.trim().length >= 2 && !results.length && !error && <p className="muted small" style={{ textAlign: 'center' }}>Sin resultados. Prueba con el nombre en japonés o en inglés, o agrégalo en modo manual.</p>}
          </div>
        </>
      ) : (
        <div className="col" style={{ gap: 14 }}>
          <div className="row" style={{ gap: 14, alignItems: 'stretch' }}>
            <Cover src={manual.cover} name={manual.title || '?'} w={110} h={156} radius={16} fontSize={22} />
            <div className="grow col" style={{ justifyContent: 'center' }}>
              <button className="btn primary small" onClick={async () => { const img = await pickImage(); if (img) setManual({ ...manual, cover: img }); }}><Icon name="upload" size={16} />Subir portada</button>
              <span className="small muted">Opcional</span>
            </div>
          </div>
          <label className="lbl">Título<input className="field" value={manual.title} onChange={(e) => setManual({ ...manual, title: e.target.value })} /></label>
          <div className="grid2">
            <label className="lbl">{kind === 'anime' ? 'Episodios' : 'Capítulos'}<input className="field" inputMode="numeric" value={manual.total} onChange={(e) => setManual({ ...manual, total: e.target.value.replace(/\D/g, '') })} /></label>
            <label className="lbl">Año<input className="field" inputMode="numeric" value={manual.year} onChange={(e) => setManual({ ...manual, year: e.target.value.replace(/\D/g, '').slice(0, 4) })} /></label>
          </div>
          <label className="lbl">Formato (opcional)<input className="field" placeholder="TV, Película, OVA…" value={manual.format} onChange={(e) => setManual({ ...manual, format: e.target.value })} /></label>
          <button className="btn primary" disabled={!manual.title.trim()} onClick={() => setManualSheet(true)}>Agregar</button>
        </div>
      )}

      {chosen && statusSheet((s) => add(s, chosen), () => setChosen(null), `¿Cómo va ${chosen.title}?`)}
      {manualSheet && statusSheet((s) => add(s), () => setManualSheet(false), `¿Cómo va ${manual.title}?`)}
    </div>
  );
}
