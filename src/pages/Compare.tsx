import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getCollection, rankCollection, useStore } from '../lib/store';
import { compareRows } from '../lib/compare';
import { computeScore, fmt } from '../lib/scoring';
import { baselineFor, dayKey, movementOf } from '../lib/history';
import { BackBar, Cover, Icon, Sheet, TierPill } from '../components/ui';
import { MoveBadge } from '../components/RankingView';

export default function Compare() {
  const { state } = useStore();
  const [params, setParams] = useSearchParams();
  const colKey = params.get('col') || 'waifu';
  const ids = (params.get('ids') || '').split(',').filter(Boolean).slice(0, 3);
  const [picking, setPicking] = useState(params.get('pick') === '1' || ids.length < 2);
  const col = getCollection(state, colKey);
  const ranked = useMemo(() => (col ? rankCollection(state, col).ranked : []), [state, col]);
  if (!col) return <div className="page sub"><BackBar title="Comparar" /></div>;

  const items = ids.map((id) => col.items.find((i) => i.id === id)).filter((x): x is NonNullable<typeof x> => !!x);
  const setIds = (next: string[]) => setParams({ col: colKey, ids: next.join(',') }, { replace: true });
  const { rows, wins } = compareRows(col.criteria, items);
  const base = baselineFor(state.history?.[colKey] ?? [], dayKey(new Date()), 7);
  const opts = { over: true, plusMult: state.settings.plusMult };
  const cellW = items.length === 3 ? 62 : 84;
  const fmtV = (v: unknown) => (v === undefined ? '—' : v === 'na' ? 'N/A' : String(v));

  return (
    <div className="page sub">
      <BackBar title={`Comparar ${col.name.toLowerCase()}`} />
      <div className="row" style={{ gap: 8, alignItems: 'stretch' }}>
        {items.map((it) => {
          const r = ranked.find((x) => x.item.id === it.id);
          const sc = computeScore(it, col.criteria, opts);
          return (
            <div key={it.id} className="card col" style={{ flex: 1, minWidth: 0, padding: 8, gap: 5, alignItems: 'center', textAlign: 'center', position: 'relative' }}>
              <button aria-label={`Quitar ${it.name}`} onClick={() => setIds(ids.filter((x) => x !== it.id))} style={{ position: 'absolute', top: 4, right: 4, zIndex: 1, width: 26, height: 26, border: 0, borderRadius: 99, background: 'rgba(15,15,18,0.75)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={14} /></button>
              <Link to={it.href} style={{ width: '100%' }}><Cover src={it.image} src2={it.image2} pair={it.pair} name={it.name} w="100%" h={items.length === 3 ? 130 : 170} radius={12} fontSize={20} /></Link>
              <span className="ellipsis" style={{ fontSize: 13, fontWeight: 800, maxWidth: '100%' }}>{it.name}</span>
              <span style={{ fontSize: 20, fontWeight: 800, color: 'var(--acc)' }}>{sc.quick ? '~' : ''}{fmt(sc.score)}</span>
              <div className="row" style={{ gap: 4, justifyContent: 'center', flexWrap: 'wrap' }}>
                {sc.score !== null && <TierPill score={sc.score} pos={r?.pos} />}
                {r && <span className="small muted" style={{ fontWeight: 700 }}>#{r.pos}</span>}
                {r && <MoveBadge m={movementOf(base, it.id, r.pos) ?? undefined} />}
              </div>
              {!!it.badges?.length && <div className="tags" style={{ justifyContent: 'center' }}>{it.badges.map((b) => <span key={b} className="tag beauty">{b}</span>)}</div>}
              <span className="small muted">Gana en <b style={{ color: 'var(--ink)' }}>{wins[it.id] ?? 0}</b></span>
            </div>
          );
        })}
        {items.length < 3 && (
          <button className="card col" onClick={() => setPicking(true)} style={{ flex: items.length ? 0.6 : 1, minWidth: 70, border: '1.5px dashed var(--track)', background: 'transparent', boxShadow: 'none', alignItems: 'center', justifyContent: 'center', gap: 6, color: 'var(--mute)' }}>
            <Icon name="plus" size={22} /><span className="small" style={{ fontWeight: 700 }}>Agregar</span>
          </button>
        )}
      </div>

      {items.length >= 2 && (
        <div className="card list" style={{ padding: '4px 12px' }}>
          {rows.map((r) => (
            <div key={r.id} className="row" style={{ padding: '9px 0', gap: 6 }}>
              <span className="grow" style={{ fontSize: 13, fontWeight: 600 }}>{r.name}</span>
              {items.map((it, k) => {
                const win = r.winners.length === 1 && r.winners[0] === it.id;
                const tie = r.winners.length > 1 && r.winners.includes(it.id);
                return (
                  <span key={it.id} style={{ width: cellW, textAlign: 'center', fontSize: 14, fontWeight: 800, borderRadius: 8, padding: '3px 0', color: win ? 'var(--onAcc)' : tie ? 'var(--acc)' : undefined, background: win ? 'var(--acc)' : undefined }}>
                    {fmtV(r.values[k])}{r.plus[k] ? '★' : ''}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      )}
      {items.length >= 2 && <p className="small muted" style={{ margin: '0 4px' }}>Fondo rojo: gana ese criterio. Número rojo: empate en lo más alto. ★: tiene Plus en ese criterio. N/A: no aplica.</p>}

      {picking && (
        <Picker colKey={colKey} exclude={ids} onPick={(id) => { setIds([...ids, id]); if (ids.length + 1 >= 2) setPicking(false); }} onClose={() => setPicking(false)} />
      )}
    </div>
  );
}

function Picker({ colKey, exclude, onPick, onClose }: { colKey: string; exclude: string[]; onPick: (id: string) => void; onClose: () => void }) {
  const { state } = useStore();
  const [q, setQ] = useState('');
  const col = getCollection(state, colKey)!;
  const ranked = rankCollection(state, col);
  const all = [...ranked.ranked.map((r) => ({ it: r.item, pos: r.pos })), ...ranked.unrated.map((it) => ({ it, pos: undefined as number | undefined }))];
  const shown = all.filter(({ it }) => !exclude.includes(it.id) && (!q || it.name.toLowerCase().includes(q.toLowerCase()))).slice(0, 60);
  return (
    <Sheet onClose={onClose}>
      <span style={{ fontSize: 17, fontWeight: 800 }}>Elegir para comparar</span>
      <div className="search"><Icon name="search" size={18} /><input autoFocus aria-label="Buscar" placeholder="Buscar por nombre" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="col" style={{ gap: 6 }}>
        {shown.map(({ it, pos }) => (
          <button key={it.id} className="row" onClick={() => onPick(it.id)} style={{ border: 0, background: 'var(--soft)', borderRadius: 14, padding: 8, gap: 10, textAlign: 'left' }}>
            <Cover src={it.image} name={it.name} w={36} h={50} radius={8} fontSize={11} />
            <span className="grow col" style={{ gap: 2 }}><b style={{ fontSize: 14 }}>{it.name}</b><span className="small muted ellipsis">{it.sub}</span></span>
            {pos && <span className="small muted" style={{ fontWeight: 700 }}>#{pos}</span>}
          </button>
        ))}
      </div>
    </Sheet>
  );
}
