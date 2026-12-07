import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getCollection, useStore } from '../lib/store';
import { RankingView } from '../components/RankingView';
import { BackBar, Empty, Icon } from '../components/ui';

export default function ListDetail() {
  const { id = '' } = useParams();
  const { state } = useStore();
  const [mode, setMode] = useState<'lista' | 'tiers'>('tiers');
  const col = getCollection(state, 'list:' + id);
  if (!col) return <div className="page sub"><BackBar title="" /><Empty title="Lista no encontrada" /></div>;

  return (
    <div className="page sub">
      <BackBar title={col.name} right={<Link to={`/tiers/${id}/editar`} className="icon-btn" aria-label="Editar lista"><Icon name="edit" /></Link>} />
      <Link to={`/tiers/${id}/agregar`} className="btn primary"><Icon name="plus" size={18} />Agregar a la lista</Link>
      <RankingView col={col} mode={mode} onMode={setMode} />
    </div>
  );
}
