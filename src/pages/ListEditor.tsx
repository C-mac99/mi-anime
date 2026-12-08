import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { dropPrefs, uid, useStore } from '../lib/store';
import type { Criterion } from '../lib/types';
import { BackBar, Icon } from '../components/ui';
import { CriteriaEditor } from '../components/CriteriaEditor';
import { TemplatePicker } from '../components/TemplatePicker';

const starter = (): Criterion[] => [
  { id: uid(), name: 'Calidad', group: 'obj', weight: 40, optional: false },
  { id: uid(), name: 'Diseño', group: 'obj', weight: 20, optional: false },
  { id: uid(), name: 'Me gusta', group: 'pers', weight: 40, optional: false },
];

export default function ListEditor() {
  const { id } = useParams();
  const { state, update } = useStore();
  const nav = useNavigate();
  const existing = id ? state.lists.find((l) => l.id === id) : undefined;
  const [name, setName] = useState(existing?.name ?? '');
  const [criteria, setCriteria] = useState<Criterion[]>(existing?.criteria ?? starter());

  const save = () => {
    if (existing) {
      update((s) => ({ ...s, lists: s.lists.map((l) => (l.id === existing.id ? { ...l, name: name.trim(), criteria } : l)) }));
      nav(-1);
    } else {
      const nid = uid();
      update((s) => ({ ...s, lists: [...s.lists, { id: nid, name: name.trim(), criteria, items: [], createdAt: Date.now() }] }));
      nav(`/tiers/${nid}`, { replace: true });
    }
  };

  return (
    <div className="page sub">
      <BackBar title={existing ? 'Editar tier list' : 'Nueva tier list'} />
      {!existing && <TemplatePicker />}
      <label className="lbl">Nombre<input className="field" autoFocus={!existing} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Mejores villanos" /></label>
      <h2 style={{ fontSize: 15, padding: '0 4px' }}>Criterios y pesos</h2>
      <CriteriaEditor criteria={criteria} onChange={setCriteria} />
      <button className="btn primary" disabled={!name.trim() || !criteria.length} onClick={save}>{existing ? 'Guardar cambios' : 'Crear lista'}</button>
      {existing && (
        <button className="btn danger" onClick={() => {
          if (!confirm(`¿Borrar la lista "${existing.name}" y todo lo que tiene?`)) return;
          update((s) => {
            let next = { ...s, lists: s.lists.filter((l) => l.id !== existing.id) };
            for (const it of existing.items) next = dropPrefs(next, it.id);
            return next;
          });
          nav('/tiers', { replace: true });
        }}><Icon name="trash" size={18} />Borrar lista</button>
      )}
    </div>
  );
}
