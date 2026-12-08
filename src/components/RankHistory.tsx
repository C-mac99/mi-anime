import { useStore } from '../lib/store';
import { timelineOf } from '../lib/history';

const fmtDay = (d: string) => {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('es', { day: 'numeric', month: 'short' });
};

/** Cómo se ha movido un elemento en su ranking (días en que cambió de puesto). */
export function RankHistory({ colKey, id }: { colKey: string; id: string }) {
  const { state } = useStore();
  const tl = timelineOf(state.history?.[colKey] ?? [], id);
  if (tl.length < 2) return null;
  const items = tl.slice(-8).reverse();
  return (
    <div className="card col" style={{ padding: 14, gap: 8 }}>
      <b style={{ fontSize: 14 }}>Historial de puesto</b>
      <div className="list">
        {items.map((p, i) => {
          const prev = items[i + 1]?.pos;
          const delta = p.pos !== null && prev != null ? prev - p.pos : 0;
          return (
            <div key={p.day} className="row between" style={{ padding: '7px 0', fontSize: 13 }}>
              <span className="muted">{fmtDay(p.day)}</span>
              <span style={{ fontWeight: 800 }}>
                {p.pos === null ? 'Fuera del ranking' : `#${p.pos}`}
                {delta !== 0 && <span className={'move ' + (delta > 0 ? 'up' : 'down')} style={{ marginLeft: 8 }}>{delta > 0 ? '▲' : '▼'}{Math.abs(delta)}</span>}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
