import { Link, useNavigate, useParams } from 'react-router-dom';
import { dropPrefs, getCollection, patchEntry, rankCollection, useStore } from '../lib/store';
import { STATUS_LABEL } from '../lib/defaults';
import { pickImage } from '../lib/image';
import type { Status } from '../lib/types';
import { BackBar, Cover, Empty, Icon } from '../components/ui';
import { RatingEditor, ScoreHero } from '../components/RatingEditor';
import { RankHistory } from '../components/RankHistory';
import { progressPatch, statusPatch } from '../lib/entryStatus';
import { dayKey } from '../lib/history';
import { FranchiseCard } from '../components/FranchiseCard';
import { MediaExtras } from '../components/MediaExtras';

export default function EntryDetail() {
  const { id = '' } = useParams();
  const { state, update } = useStore();
  const nav = useNavigate();
  const e = state.entries.find((x) => x.id === id);
  if (!e) return <div className="page sub"><BackBar title="" /><Empty title="No encontrado" /></div>;

  const crit = state.criteria[e.kind];
  const col = getCollection(state, e.kind)!;
  const rank = rankCollection(state, col).ranked.find((r) => r.item.id === e.id)?.pos;
  const set = (patch: Parameters<typeof patchEntry>[2]) => update((s) => patchEntry(s, e.id, patch));
  const unit = e.kind === 'anime' ? 'Episodio' : 'Capítulo';
  const today = dayKey(new Date());
  const setProgress = (p: number) => set(progressPatch(e, p, today));
  const setStatus = (status: Status) => set(statusPatch(e, status, today));

  return (
    <div className="page sub">
      <BackBar title={e.kind === 'anime' ? 'Anime' : 'Manga'} />

      <div className="row" style={{ gap: 14, alignItems: 'stretch' }}>
        <button style={{ border: 0, padding: 0, background: 'none', borderRadius: 16 }} aria-label="Cambiar portada" onClick={async () => { const img = await pickImage(); if (img) set({ customCover: img }); }}>
          <Cover src={e.customCover || e.cover} name={e.title} w={92} h={130} radius={16} fontSize={20} />
        </button>
        <div className="grow col" style={{ gap: 6, justifyContent: 'center' }}>
          <h1 style={{ margin: 0, fontSize: 21, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.2 }}>{e.title}</h1>
          <span className="small muted">{[e.format, e.total ? `${e.total} ${e.kind === 'anime' ? 'eps' : 'caps'}` : '', e.year, e.studio].filter(Boolean).join(' · ')}</span>
          {!!e.genres?.length && <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{e.genres.map((g) => <span key={g} className="tag plain">{g}</span>)}</div>}
          {e.customCover && <button className="link" style={{ alignSelf: 'flex-start', padding: 0 }} onClick={() => set({ customCover: undefined })}>{e.cover ? 'Usar portada de AniList' : 'Quitar portada'}</button>}
        </div>
      </div>

      <div className="chips">
        {(['viendo', 'completado', 'pendiente', 'pausa', 'abandonado'] as Status[]).map((s) => (
          <button key={s} className={'chip' + (e.status === s ? ' on' : '')} onClick={() => setStatus(s)}>{STATUS_LABEL[s]}</button>
        ))}
      </div>

      <div className="grid2">
        <label className="lbl">Empezado<input className="field" type="date" value={e.startedAt ?? ''} max={today} onChange={(x) => set({ startedAt: x.target.value || undefined })} /></label>
        <label className="lbl">Terminado<input className="field" type="date" value={e.completedAt ?? ''} max={today} onChange={(x) => set({ completedAt: x.target.value || undefined })} /></label>
      </div>

      <FranchiseCard e={e} />

      <div className="card row" style={{ padding: '10px 14px' }}>
        <span className="grow" style={{ fontWeight: 700, fontSize: 14 }}>{unit} {e.progress}{e.total ? ` de ${e.total}` : ''}</span>
        <div className="stepper">
          <button aria-label="Menos" onClick={() => setProgress(e.progress - 1)}>−</button>
          <button aria-label="Más" onClick={() => setProgress(e.progress + 1)} style={{ background: 'var(--acc)', color: 'var(--onAcc)' }}>+</button>
        </div>
      </div>

      {e.status === 'pendiente' ? (
        <div className="note">Cuando empieces a verlo o lo termines podrás calificarlo y entrará a tu ranking.</div>
      ) : (
        <>
          <ScoreHero criteria={crit} item={e} plusMult={state.settings.plusMult} rank={rank} extra={e.status !== 'completado' ? `Calificación provisional (${STATUS_LABEL[e.status].toLowerCase()})` : undefined} />
          <Link to={`/comparar?col=${encodeURIComponent(e.kind)}&ids=${e.id}&pick=1`} className="btn small"><Icon name="rank" size={16} />Comparar con…</Link>
          <RankHistory colKey={e.kind} id={e.id} />
          <RatingEditor criteria={crit} item={e} overMax={state.settings.overMax} underMin={state.settings.underMin} plusMult={state.settings.plusMult} onChange={(scores, plus) => set({ scores, plus })} />
        </>
      )}

      <MediaExtras e={e} />

      <button className="btn danger" onClick={() => {
        if (!confirm(`¿Borrar ${e.title} de tu lista?`)) return;
        update((s) => dropPrefs({ ...s, entries: s.entries.filter((x) => x.id !== e.id), franchises: (s.franchises ?? []).map((f) => ({ ...f, members: f.members.filter((m) => m !== e.id), carry: f.carry.filter((m) => m !== e.id) })).filter((f) => f.members.length) }, e.id));
        nav(-1);
      }}><Icon name="trash" size={18} />Borrar de mi lista</button>
    </div>
  );
}
