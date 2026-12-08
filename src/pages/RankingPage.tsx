import { Link, useSearchParams } from 'react-router-dom';
import { getCollection, useStore } from '../lib/store';
import { RankingView } from '../components/RankingView';
import { Seg } from '../components/ui';
import { FranchiseGrouper } from '../components/FranchiseGrouper';

export default function RankingPage() {
  const { state } = useStore();
  const [params, setParams] = useSearchParams();
  const key = params.get('col') || 'anime';
  const mode = (params.get('vista') as 'lista' | 'tiers') || 'tiers';
  const obra = params.get('por') === 'obra';
  const col = getCollection(state, key) ?? getCollection(state, 'anime')!;
  const go = (k: string, m: string, o = obra) => setParams({ col: k, vista: m, ...(o ? { por: 'obra' } : {}) }, { replace: true });

  return (
    <div className="page">
      <div className="head">
        <div>
          <h1>Ranking</h1>
          <p>Por tu puntaje ponderado</p>
        </div>
        <Link to={`/duelos?col=${col.key.startsWith('list:') ? 'waifu' : col.key}`} className="btn small" style={{ height: 40 }}>Duelos</Link>
      </div>
      <Seg compact value={col.key} onChange={(k) => go(k, mode)} options={[['anime', 'Animes'], ['manga', 'Mangas'], ['waifu', 'Waifus'], ['pareja', 'Parejas']]} />
      {col.key === 'pareja' && <Link to="/agregar-pareja" className="btn small primary">+ Armar pareja</Link>}
      {(col.key === 'anime' || col.key === 'manga') && (
        <>
          <Seg compact value={obra ? 'obra' : 'temporada'} onChange={(v) => go(col.key, mode, v === 'obra')} options={[['temporada', 'Por temporada'], ['obra', 'Por obra']]} />
          {obra && <FranchiseGrouper kind={col.key} />}
        </>
      )}
      <RankingView col={col} mode={mode} onMode={(m) => go(col.key, m)} obra={obra && (col.key === 'anime' || col.key === 'manga')} />
    </div>
  );
}
