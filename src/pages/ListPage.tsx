import { Link, useSearchParams } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { getCollection, rankCollection, useStore } from '../lib/store';
import { computeScore, fmt } from '../lib/scoring';
import { STATUS_LABEL } from '../lib/defaults';
import type { EntryKind, Status } from '../lib/types';
import { Cover, Empty, Icon, Seg, TierPill } from '../components/ui';

const ORDER: Status[] = ['viendo', 'completado', 'pendiente', 'pausa', 'abandonado'];

export default function ListPage() {
  const { state } = useStore();
  const [params, setParams] = useSearchParams();
  const kind = (params.get('tipo') as EntryKind) || 'anime';
  const [status, setStatus] = useState<Status | 'todos'>('todos');
  const [q, setQ] = useState('');
  const mine = state.entries.filter((e) => e.kind === kind);
  const counts = Object.fromEntries(ORDER.map((s) => [s, mine.filter((e) => e.status === s).length]));
  const crit = state.criteria[kind];
  const posOf = useMemo(() => new Map(rankCollection(state, getCollection(state, kind)!).ranked.map((r) => [r.item.id, r.pos])), [state, kind]);

  const shown = useMemo(() => mine
    .filter((e) => status === 'todos' || e.status === status)
    .filter((e) => !q || e.title.toLowerCase().includes(q.toLowerCase()))
    .map((e) => { const r = computeScore(e, crit, { over: true, plusMult: state.settings.plusMult }); return { e, s: r.score, quick: r.quick }; })
    .sort((a, b) => ORDER.indexOf(a.e.status) - ORDER.indexOf(b.e.status) || (b.s ?? -1) - (a.s ?? -1) || b.e.addedAt - a.e.addedAt),
  [mine, status, q, crit, state.settings.plusMult]);

  return (
    <div className="page">
      <div className="head">
        <div>
          <h1>Mi lista</h1>
          <p>{state.entries.filter((e) => e.kind === 'anime').length} animes · {state.entries.filter((e) => e.kind === 'manga').length} mangas</p>
        </div>
      </div>
      <Seg value={kind} onChange={(v) => setParams({ tipo: v }, { replace: true })} options={[['anime', 'Anime'], ['manga', 'Manga']]} />
      <div className="search"><Icon name="search" size={18} /><input aria-label="Buscar en mi lista" placeholder="Buscar en mi lista" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="chips">
        <button className={'chip' + (status === 'todos' ? ' on' : '')} onClick={() => setStatus('todos')}>Todos<span className="n">{mine.length}</span></button>
        {ORDER.map((s) => (
          <button key={s} className={'chip' + (status === s ? ' on' : '')} onClick={() => setStatus(s)}>{STATUS_LABEL[s]}<span className="n">{counts[s]}</span></button>
        ))}
      </div>

      {shown.length === 0 && (
        <Empty title={mine.length ? 'Nada con ese filtro' : `Aún no tienes ${kind === 'anime' ? 'animes' : 'mangas'}`}>
          {!mine.length && <Link className="btn primary" to={`/agregar/${kind}`}><Icon name="plus" />Agregar {kind}</Link>}
        </Empty>
      )}
      <div className="col" style={{ gap: 12 }}>
        {shown.map(({ e, s, quick }) => (
          <Link key={e.id} to={`/obra/${e.id}`} className="card entry">
            <Cover src={e.customCover || e.cover} name={e.title} w={56} h={78} />
            <div className="grow col" style={{ gap: 6 }}>
              <span className="ellipsis" style={{ fontSize: 15, fontWeight: 700 }}>{e.title}</span>
              <span className="small muted ellipsis">{[STATUS_LABEL[e.status], e.format, e.year].filter(Boolean).join(' · ')}</span>
              <div className="row" style={{ gap: 8 }}>
                <div className="bar grow"><div style={{ width: e.total ? Math.min(100, (e.progress / e.total) * 100) + '%' : e.status === 'completado' ? '100%' : '0%' }} /></div>
                <span className="small muted" style={{ fontWeight: 600 }}>{e.progress}/{e.total ?? '?'}</span>
              </div>
            </div>
            <div className="scorebox">
              <b>{quick ? '~' : ''}{fmt(s)}</b>
              {s !== null && <TierPill score={s} pos={posOf.get(e.id)} />}
            </div>
          </Link>
        ))}
      </div>
      <Link to={`/agregar/${kind}`} className="fab" aria-label={`Agregar ${kind}`}><Icon name="plus" size={22} /></Link>
    </div>
  );
}
