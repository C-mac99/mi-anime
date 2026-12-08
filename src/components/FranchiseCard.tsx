import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { uid, useStore } from '../lib/store';
import type { Entry } from '../lib/types';
import { patchFranchise } from '../pages/FranchisePage';
import { Icon, Sheet, Switch } from './ui';

/** En la ficha de un anime/manga: a qué obra completa pertenece y si "carrea" su nota. */
export function FranchiseCard({ e }: { e: Entry }) {
  const { state, update } = useStore();
  const nav = useNavigate();
  const [picking, setPicking] = useState(false);
  const f = state.franchises?.find((x) => x.members.includes(e.id));

  if (f) {
    return (
      <div className="card row" style={{ padding: 12, gap: 10 }}>
        <Link to={`/franquicia/${f.id}`} className="grow col" style={{ gap: 2 }}>
          <span className="small muted">Parte de la obra</span>
          <b style={{ fontSize: 14 }}>{f.name} ›</b>
        </Link>
        <div className="col" style={{ alignItems: 'center', gap: 2 }}>
          <Switch on={f.carry.includes(e.id)} label="Carrea la nota de la obra" onChange={(on) => update(patchFranchise(f.id, { carry: on ? [...f.carry, e.id] : f.carry.filter((x) => x !== e.id) }))} />
          <span style={{ fontSize: 9, fontWeight: 700 }} className="muted">Carrea</span>
        </div>
      </div>
    );
  }
  const options = (state.franchises ?? []).filter((x) => x.kind === e.kind);
  return (
    <>
      <button className="btn small" onClick={() => setPicking(true)}><Icon name="tiers" size={16} />Agregar a una obra completa</button>
      {picking && (
        <Sheet onClose={() => setPicking(false)}>
          <span style={{ fontSize: 17, fontWeight: 800 }}>Agregar a una obra completa</span>
          <button className="btn primary" onClick={() => { const id = uid(); update((s) => ({ ...s, franchises: [...(s.franchises ?? []), { id, kind: e.kind, name: e.title, members: [e.id], carry: [] }] })); nav(`/franquicia/${id}`); }}>
            <Icon name="plus" size={18} />Nueva obra completa con esta
          </button>
          <div className="col" style={{ gap: 6 }}>
            {options.map((o) => (
              <button key={o.id} className="row" onClick={() => { update(patchFranchise(o.id, { members: [...o.members, e.id] })); setPicking(false); }} style={{ border: 0, background: 'var(--soft)', borderRadius: 14, padding: 12, textAlign: 'left' }}>
                <b className="grow" style={{ fontSize: 14 }}>{o.name}</b><span className="small muted">{o.members.length} partes</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}
