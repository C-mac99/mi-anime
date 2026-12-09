import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { dropPrefs, getCollection, isMinorTag, patchCharacter, rankCollection, useStore } from '../lib/store';
import { AgeTagCard } from '../components/AgeTagCard';
import { ORIGIN_LABEL, plusLabels } from '../lib/defaults';
import { isUrl, pickImage } from '../lib/image';
import type { Character, OriginType } from '../lib/types';
import { BackBar, Cover, Empty, Icon, Sheet, Switch } from '../components/ui';
import { searchCharacters, type CharacterResult } from '../lib/anilist';
import { withAniListPhoto } from '../lib/characterPhoto';
import { RatingEditor, ScoreHero } from '../components/RatingEditor';
import { RankHistory } from '../components/RankHistory';
import { CouplesCard } from '../components/CouplesCard';

export default function CharacterDetail() {
  const { id = '' } = useParams();
  const { state, update } = useStore();
  const nav = useNavigate();
  const [editing, setEditing] = useState(false);
  const [finding, setFinding] = useState(false);
  const ch = state.characters.find((c) => c.id === id);
  if (!ch) return <div className="page sub"><BackBar title="" /><Empty title="No encontrado" /></div>;

  const crit = state.criteria.waifu;
  const rank = rankCollection(state, getCollection(state, 'waifu')!).ranked.find((r) => r.item.id === ch.id)?.pos;
  const set = (patch: Partial<Character>) => update((s) => patchCharacter(s, ch.id, patch));
  const partnerCrit = crit.find((c) => c.id === 'pareja');
  const hints: Record<string, string> = partnerCrit ? { pareja: ch.partner ? `con ${ch.partner} · ¿qué tan buena es la relación?` : 'Escribe su pareja en "Editar datos"' } : {};

  return (
    <div className="page sub">
      <BackBar title="Personaje" right={<button className="icon-btn" aria-label="Editar datos" onClick={() => setEditing(true)}><Icon name="edit" /></button>} />

      <div className="row" style={{ gap: 14, alignItems: 'stretch' }}>
        <button style={{ border: 0, padding: 0, background: 'none', borderRadius: 18 }} aria-label="Cambiar foto" onClick={async () => { const img = await pickImage(); if (img) set({ customImage: img }); }}>
          <Cover src={ch.customImage || ch.image} name={ch.name} w={104} h={146} radius={18} fontSize={22} />
        </button>
        <div className="grow col" style={{ gap: 6, justifyContent: 'center' }}>
          <h1 style={{ margin: 0, fontSize: 21, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.2 }}>{ch.name}</h1>
          <span className="small muted">{[ch.origin, ORIGIN_LABEL[ch.originType]].filter(Boolean).join(' · ')}</span>
          {ch.partner && <span className="tag plain" style={{ alignSelf: 'flex-start' }}>Pareja: {ch.partner}</span>}
          {plusLabels(crit, ch.plus).map((t) => <span key={t} className="tag beauty" style={{ alignSelf: 'flex-start' }}>{t}</span>)}
          {ch.tags?.map((t) => <span key={t} className="tag plain" style={{ alignSelf: 'flex-start' }}>{t}</span>)}
          <span className="small muted">Toca la foto para subir una tuya</span>
          <button className="link" style={{ alignSelf: 'flex-start', padding: 0 }} onClick={() => setFinding(true)}>Buscar foto en AniList</button>
          {ch.customImage && <button className="link" style={{ alignSelf: 'flex-start', padding: 0 }} onClick={() => set({ customImage: undefined })}>{ch.image ? 'Usar foto de AniList' : 'Quitar foto'}</button>}
        </div>
      </div>

      <ScoreHero criteria={crit} item={ch} plusMult={state.settings.plusMult} rank={ch.special || isMinorTag(ch.ageTag) ? undefined : rank} special={ch.special && !isMinorTag(ch.ageTag)} minor={isMinorTag(ch.ageTag)} />
      <AgeTagCard value={ch.ageTag} onChange={(t) => set({ ageTag: t })} />
      <div className="card row" style={{ padding: '12px 14px', gap: 12 }}>
        <div className="grow col" style={{ gap: 2 }}>
          <span style={{ fontSize: 14, fontWeight: 700 }}>Tier especial ♥</span>
          <span className="small muted">Va arriba de todo, fuera del conteo: no le quita el puesto a nadie ni entra en empates.</span>
        </div>
        <Switch on={!!ch.special} label="Tier especial" onChange={(on) => set({ special: on || undefined })} />
      </div>
      <CouplesCard ch={ch} />
      <Link to={`/comparar?col=${encodeURIComponent('waifu')}&ids=${ch.id}&pick=1`} className="btn small"><Icon name="rank" size={16} />Comparar con…</Link>
      <RankHistory colKey="waifu" id={ch.id} />
      <RatingEditor criteria={crit} item={ch} overMax={state.settings.overMax} underMin={state.settings.underMin} plusMult={state.settings.plusMult} objLabel="Como personaje" hints={hints} onChange={(scores, plus) => set({ scores, plus })} />

      <button className="btn danger" onClick={() => {
        if (!confirm(`¿Borrar a ${ch.name}?`)) return;
        update((s) => dropPrefs({ ...s, characters: s.characters.filter((x) => x.id !== ch.id) }, ch.id));
        nav(-1);
      }}><Icon name="trash" size={18} />Borrar personaje</button>

      {finding && <FindPhoto initial={ch.name} onPick={(r) => { set(withAniListPhoto(ch, r)); setFinding(false); }} onClose={() => setFinding(false)} />}
      {editing && <EditCharacter ch={ch} onSave={(p) => { set(p); setEditing(false); }} onClose={() => setEditing(false)} />}
    </div>
  );
}

function EditCharacter({ ch, onSave, onClose }: { ch: Character; onSave: (p: Partial<Character>) => void; onClose: () => void }) {
  const [f, setF] = useState({ name: ch.name, origin: ch.origin, originType: ch.originType, partner: ch.partner ?? '', link: '' });
  return (
    <Sheet onClose={onClose}>
      <span style={{ fontSize: 17, fontWeight: 800 }}>Editar datos</span>
      <label className="lbl">Nombre<input className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label className="lbl">De dónde es<input className="field" value={f.origin} onChange={(e) => setF({ ...f, origin: e.target.value })} /></label>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {(Object.keys(ORIGIN_LABEL) as OriginType[]).map((t) => <button key={t} className={'chip' + (f.originType === t ? ' on' : '')} onClick={() => setF({ ...f, originType: t })}>{ORIGIN_LABEL[t]}</button>)}
      </div>
      <label className="lbl">Su pareja<input className="field" value={f.partner} onChange={(e) => setF({ ...f, partner: e.target.value })} placeholder="Opcional" /></label>
      <label className="lbl">Enlace de foto (opcional)<input className="field" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} placeholder="https://…" /></label>
      <button className="btn primary" disabled={!f.name.trim()} onClick={() => onSave({
        name: f.name.trim(), origin: f.origin.trim(), originType: f.originType, partner: f.partner.trim() || undefined,
        ...(isUrl(f.link) ? { customImage: f.link.trim() } : {}),
      })}>Guardar</button>
    </Sheet>
  );
}

function FindPhoto({ initial, onPick, onClose }: { initial: string; onPick: (r: CharacterResult) => void; onClose: () => void }) {
  const [q, setQ] = useState(initial);
  const [results, setResults] = useState<CharacterResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const go = async () => {
    if (q.trim().length < 2) return;
    setLoading(true); setError('');
    try { setResults(await searchCharacters(q.trim())); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo buscar'); } finally { setLoading(false); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { go(); }, []);
  return (
    <Sheet onClose={onClose}>
      <span style={{ fontSize: 17, fontWeight: 800 }}>Buscar foto en AniList</span>
      <form className="search" onSubmit={(e) => { e.preventDefault(); go(); }}>
        <Icon name="search" size={18} />
        <input autoFocus aria-label="Nombre del personaje" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre (mejor completo)" />
        {loading ? <div className="spinner" /> : <button className="link" style={{ padding: 0 }}>Buscar</button>}
      </form>
      {error && <div className="note">{error}</div>}
      <div className="col" style={{ gap: 8 }}>
        {results.map((r) => (
          <button key={r.id} className="card entry" style={{ border: 0, textAlign: 'left', padding: 10, background: 'var(--soft)', boxShadow: 'none' }} onClick={() => onPick(r)}>
            <Cover src={r.image} name={r.name} w={46} h={64} radius={10} />
            <div className="grow col" style={{ gap: 3 }}>
              <span style={{ fontSize: 14, fontWeight: 700 }}>{r.name}</span>
              <span className="small muted ellipsis">{r.origin ?? 'Sin obra'}</span>
            </div>
            <span className="small" style={{ fontWeight: 700, color: 'var(--acc)' }}>Usar</span>
          </button>
        ))}
        {!loading && !results.length && <span className="small muted">Escribe el nombre y pulsa Buscar. Si no aparece, prueba con el nombre completo o en otro orden (apellido primero).</span>}
      </div>
    </Sheet>
  );
}

