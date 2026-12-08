import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { defaultOpts, getCollection, rankCollection, useStore } from '../lib/store';
import { franchiseScore, obraItems } from '../lib/franchise';
import { computeScore, fmt } from '../lib/scoring';
import type { Franchise } from '../lib/types';
import { BackBar, Cover, Empty, Icon, Sheet, Switch, TierPill } from '../components/ui';
import { RankHistory } from '../components/RankHistory';

export const patchFranchise = (id: string, patch: Partial<Franchise>) => (s: import('../lib/types').AppState) =>
  ({ ...s, franchises: (s.franchises ?? []).map((f) => (f.id === id ? { ...f, ...patch } : f)) });

export default function FranchisePage() {
  const { id = '' } = useParams();
  const { state, update } = useStore();
  const nav = useNavigate();
  const [adding, setAdding] = useState(false);
  const f = state.franchises?.find((x) => x.id === id);
  const col = f ? getCollection(state, f.kind) : null;
  const opts = defaultOpts(state);
  const pos = useMemo(() => {
    if (!f || !col) return undefined;
    return rankCollection(state, { ...col, key: f.kind + ':obra', items: obraItems(state, f.kind, opts) }, opts).ranked.find((r) => r.item.id === 'f:' + f.id)?.pos;
  }, [state, f, col, opts]);
  if (!f || !col) return <div className="page sub"><BackBar title="" /><Empty title="Franquicia no encontrada" /></div>;

  const parts = f.members.map((mid) => state.entries.find((e) => e.id === mid)).filter((e): e is NonNullable<typeof e> => !!e);
  const scored = parts.map((p) => ({ p, r: computeScore(p, col.criteria, opts) }));
  const total = franchiseScore(scored.map(({ p, r }) => ({ id: p.id, score: r.score, quick: r.quick })), f.carry, state.settings.plusMult);
  const set = (patch: Partial<Franchise>) => update(patchFranchise(f.id, patch));

  return (
    <div className="page sub">
      <BackBar title="Obra completa" />
      <div className="row" style={{ gap: 14, alignItems: 'stretch' }}>
        <Cover src={f.cover ?? parts[0]?.customCover ?? parts[0]?.cover} name={f.name} w={92} h={130} radius={16} fontSize={20} />
        <div className="grow col" style={{ gap: 6, justifyContent: 'center' }}>
          <input className="field" aria-label="Nombre de la franquicia" style={{ fontSize: 18, fontWeight: 800, height: 46 }} value={f.name} onChange={(e) => set({ name: e.target.value })} />
          <span className="small muted">{parts.length} partes · {f.kind === 'anime' ? 'Anime' : 'Manga'}</span>
        </div>
      </div>

      <div className="hero row between">
        <div className="col" style={{ gap: 6 }}>
          <span className="small muted" style={{ fontWeight: 600 }}>Promedio de la obra</span>
          <div className="row" style={{ gap: 6 }}>
            {total.score !== null && <TierPill score={total.score} pos={pos} />}
            {pos && <span className="muted" style={{ fontSize: 13 }}>Puesto <b style={{ color: 'var(--heroInk)' }}>#{pos}</b> por obra</span>}
          </div>
        </div>
        <span style={{ fontSize: 40, fontWeight: 800 }}>{total.quick ? '~' : ''}{fmt(total.score)}</span>
      </div>

      <div className="card list" style={{ padding: '2px 14px' }}>
        {scored.map(({ p, r }) => (
          <div key={p.id} className="row" style={{ padding: '10px 0', gap: 10 }}>
            <Link to={`/obra/${p.id}`} className="row grow" style={{ gap: 10, minWidth: 0 }}>
              <Cover src={p.customCover || p.cover} name={p.title} w={40} h={56} radius={9} fontSize={11} />
              <div className="grow col" style={{ gap: 2, minWidth: 0 }}>
                <span className="ellipsis" style={{ fontSize: 14, fontWeight: 700 }}>{p.title}</span>
                <span className="small muted">{[p.format, p.year].filter(Boolean).join(' · ')} · {r.quick ? '~' : ''}{fmt(r.score)}</span>
              </div>
            </Link>
            <div className="col" style={{ alignItems: 'center', gap: 2 }}>
              <Switch on={f.carry.includes(p.id)} label={`${p.title} carrea la nota`} onChange={(on) => set({ carry: on ? [...f.carry, p.id] : f.carry.filter((x) => x !== p.id) })} />
              <span style={{ fontSize: 9, fontWeight: 700 }} className="muted">Carrea</span>
            </div>
            <button className="icon-btn" style={{ width: 34, height: 34, boxShadow: 'none', background: 'var(--soft)' }} aria-label={`Quitar ${p.title} de la franquicia`} onClick={() => set({ members: f.members.filter((x) => x !== p.id), carry: f.carry.filter((x) => x !== p.id) })}><Icon name="close" size={15} /></button>
          </div>
        ))}
      </div>
      <p className="small muted" style={{ margin: '0 4px' }}>Las que <b>carrean</b> pesan ×{state.settings.plusMult} en el promedio: úsalo cuando una parte es tan buena que sostiene a la obra entera.</p>
      <button className="btn" onClick={() => setAdding(true)}><Icon name="plus" size={18} />Agregar parte</button>
      <RankHistory colKey={f.kind + ':obra'} id={'f:' + f.id} />
      <button className="btn danger" onClick={() => { if (confirm(`¿Deshacer la franquicia "${f.name}"? Sus partes quedan como obras sueltas.`)) { update((s) => ({ ...s, franchises: (s.franchises ?? []).filter((x) => x.id !== f.id) })); nav(-1); } }}><Icon name="trash" size={18} />Deshacer franquicia</button>

      {adding && (
        <PartPicker kind={f.kind} onPick={(eid) => { set({ members: [...f.members, eid] }); setAdding(false); }} onClose={() => setAdding(false)} />
      )}
    </div>
  );
}

function PartPicker({ kind, onPick, onClose }: { kind: string; onPick: (id: string) => void; onClose: () => void }) {
  const { state } = useStore();
  const [q, setQ] = useState('');
  const taken = new Set((state.franchises ?? []).flatMap((f) => f.members));
  const list = state.entries.filter((e) => e.kind === kind && !taken.has(e.id) && (!q || e.title.toLowerCase().includes(q.toLowerCase()))).slice(0, 60);
  return (
    <Sheet onClose={onClose}>
      <span style={{ fontSize: 17, fontWeight: 800 }}>Agregar parte</span>
      <div className="search"><Icon name="search" size={18} /><input autoFocus aria-label="Buscar" placeholder="Buscar en tu lista" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="col" style={{ gap: 6 }}>
        {list.map((e) => (
          <button key={e.id} className="row" onClick={() => onPick(e.id)} style={{ border: 0, background: 'var(--soft)', borderRadius: 14, padding: 8, gap: 10, textAlign: 'left' }}>
            <Cover src={e.customCover || e.cover} name={e.title} w={36} h={50} radius={8} fontSize={11} />
            <span className="grow col" style={{ gap: 2 }}><b style={{ fontSize: 14 }}>{e.title}</b><span className="small muted">{[e.format, e.year].filter(Boolean).join(' · ')}</span></span>
          </button>
        ))}
        {!list.length && <span className="small muted">No hay obras sueltas que coincidan.</span>}
      </div>
    </Sheet>
  );
}
