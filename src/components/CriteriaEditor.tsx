import type { Criterion } from '../lib/types';
import { uid } from '../lib/store';
import { Icon, Switch } from './ui';

export function CriteriaEditor({ criteria, onChange }: { criteria: Criterion[]; onChange: (c: Criterion[]) => void }) {
  const total = criteria.reduce((s, c) => s + c.weight, 0);
  const patch = (id: string, p: Partial<Criterion>) => onChange(criteria.map((c) => (c.id === id ? { ...c, ...p } : c)));
  return (
    <div className="col" style={{ gap: 10 }}>
      {criteria.map((c) => (
        <div key={c.id} className="card col" style={{ padding: 12, gap: 10 }}>
          <div className="row">
            <input className="field" style={{ height: 42, boxShadow: 'none', background: 'var(--soft)' }} aria-label="Nombre del criterio" value={c.name} onChange={(e) => patch(c.id, { name: e.target.value })} />
            <button className="icon-btn" style={{ width: 42, height: 42, boxShadow: 'none', background: 'var(--soft)' }} aria-label={`Quitar ${c.name}`} onClick={() => confirm(`¿Quitar el criterio "${c.name}"?`) && onChange(criteria.filter((x) => x.id !== c.id))}><Icon name="trash" size={18} /></button>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <div className="seg compact" style={{ flex: 'none' }}>
              <button className={c.group === 'obj' ? 'on' : ''} onClick={() => patch(c.id, { group: 'obj' })}>Objetivo</button>
              <button className={c.group === 'pers' ? 'on' : ''} onClick={() => patch(c.id, { group: 'pers' })}>Personal</button>
            </div>
            <div className="row grow" style={{ justifyContent: 'flex-end', gap: 8 }}>
              <span className="small muted">Opcional</span>
              <Switch on={c.optional} label={`${c.name} opcional`} onChange={(v) => patch(c.id, { optional: v })} />
            </div>
          </div>
          <div className="row">
            <span className="grow small muted" style={{ fontWeight: 600 }}>Peso <b style={{ color: 'var(--acc)' }}>{total ? Math.round((c.weight / total) * 1000) / 10 : 0}%</b> del total</span>
            <div className="stepper">
              <button aria-label="Menos peso" onClick={() => patch(c.id, { weight: Math.max(0, c.weight - 1) })}>−</button>
              <span className="v">{c.weight}</span>
              <button aria-label="Más peso" onClick={() => patch(c.id, { weight: Math.min(100, c.weight + 1) })}>+</button>
            </div>
          </div>
        </div>
      ))}
      <button className="btn" onClick={() => onChange([...criteria, { id: uid(), name: 'Nuevo criterio', group: 'obj', weight: 10, optional: false }])}><Icon name="plus" size={18} />Agregar criterio</button>
      <p className="small muted" style={{ margin: '0 4px' }}>Suma de pesos: {total}. No tiene que dar 100: se calcula la proporción real. "Opcional" permite marcarlo como No aplica (como el romance).</p>
    </div>
  );
}
