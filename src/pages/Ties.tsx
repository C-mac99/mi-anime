import { useState } from 'react';
import { Link } from 'react-router-dom';
import { pendingTies, useStore } from '../lib/store';
import { prefKey, fmt } from '../lib/scoring';
import { BackBar, Cover, Empty } from '../components/ui';

export default function Ties() {
  const { state, update } = useStore();
  const ties = pendingTies(state);
  const [last, setLast] = useState<string | null>(null);
  const t = ties[0];

  if (!t) {
    return (
      <div className="page sub">
        <BackBar title="Desempate" />
        <Empty title={last ? 'Listo, no quedan empates' : 'No hay empates'}>
          {last ?? 'Cuando dos elementos tengan exactamente el mismo puntaje te preguntaré aquí cuál prefieres.'}
          <Link to="/" className="btn primary">Volver al inicio</Link>
        </Empty>
      </div>
    );
  }

  const pick = (winner: typeof t.a, loser: typeof t.b) => {
    update((s) => ({ ...s, prefs: { ...s.prefs, [prefKey(t.col.key, t.a.id, t.b.id)]: winner.id } }));
    setLast(`${winner.name} queda por encima de ${loser.name}.`);
  };

  return (
    <div className="page sub" style={{ gap: 16 }}>
      <BackBar title="Desempate" />
      <div className="col" style={{ gap: 6, textAlign: 'center', alignItems: 'center' }}>
        <span className="tag">{t.col.name} · empate exacto {fmt(t.score)}</span>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>¿Cuál prefieres?</h1>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>La que elijas queda por encima. {ties.length > 1 ? `Quedan ${ties.length} empates.` : ''}</p>
        {last && <p className="small muted" style={{ margin: 0 }}>{last}</p>}
      </div>

      <div style={{ position: 'relative' }} className="grid2">
        {[t.a, t.b].map((x, i) => (
          <button key={x.id} className="card col" style={{ border: 0, padding: '10px 10px 14px', gap: 4, alignItems: 'center', textAlign: 'center' }} onClick={() => pick(x, i ? t.a : t.b)}>
            <Cover src={x.image} name={x.name} w="100%" h={220} radius={16} fontSize={26} />
            <span style={{ fontSize: 14, fontWeight: 800, marginTop: 6 }}>{x.name}</span>
            <span className="small muted">{x.sub}</span>
          </button>
        ))}
        <span style={{ position: 'absolute', left: '50%', top: 102, transform: 'translateX(-50%)', width: 44, height: 44, borderRadius: 99, background: 'var(--hero)', color: '#fff', fontSize: 13, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'var(--shUp)' }}>VS</span>
      </div>

      <div className="card list" style={{ padding: '4px 14px' }}>
        <div className="row small muted" style={{ padding: '8px 0', fontWeight: 700 }}>
          <span className="grow">Criterio</span>
          <span style={{ width: 70, textAlign: 'center' }} className="ellipsis">{t.a.name.split(' ')[0]}</span>
          <span style={{ width: 70, textAlign: 'center' }} className="ellipsis">{t.b.name.split(' ')[0]}</span>
        </div>
        {t.col.criteria.map((c) => {
          const a = t.a.scores[c.id], b = t.b.scores[c.id];
          const show = (v: typeof a) => (v === undefined ? '—' : v === 'na' ? 'N/A' : v);
          const better = (x: typeof a, y: typeof a) => typeof x === 'number' && typeof y === 'number' && x > y;
          return (
            <div className="row" key={c.id} style={{ padding: '9px 0' }}>
              <span className="grow" style={{ fontSize: 13, fontWeight: 600 }}>{c.name}</span>
              <span style={{ width: 70, textAlign: 'center', fontWeight: 800, color: better(a, b) ? 'var(--acc)' : undefined }}>{show(a)}</span>
              <span style={{ width: 70, textAlign: 'center', fontWeight: 800, color: better(b, a) ? 'var(--acc)' : undefined }}>{show(b)}</span>
            </div>
          );
        })}
      </div>
      <Link to="/" className="link" style={{ alignSelf: 'center' }}>Decidir después</Link>
    </div>
  );
}
