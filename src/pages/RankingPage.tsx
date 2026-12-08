import { Link, useSearchParams } from 'react-router-dom';
import { getCollection, useStore } from '../lib/store';
import { RankingView } from '../components/RankingView';
import { Seg } from '../components/ui';

export default function RankingPage() {
  const { state } = useStore();
  const [params, setParams] = useSearchParams();
  const key = params.get('col') || 'anime';
  const mode = (params.get('vista') as 'lista' | 'tiers') || 'tiers';
  const col = getCollection(state, key) ?? getCollection(state, 'anime')!;
  const go = (k: string, m: string) => setParams({ col: k, vista: m }, { replace: true });

  return (
    <div className="page">
      <div className="head">
        <div>
          <h1>Ranking</h1>
          <p>Por tu puntaje ponderado</p>
        </div>
        <Link to={`/duelos?col=${col.key.startsWith('list:') ? 'waifu' : col.key}`} className="btn small" style={{ height: 40 }}>Duelos</Link>
      </div>
      <Seg value={col.key} onChange={(k) => go(k, mode)} options={[['anime', 'Animes'], ['manga', 'Mangas'], ['waifu', 'Waifus']]} />
      <RankingView col={col} mode={mode} onMode={(m) => go(col.key, m)} />
    </div>
  );
}
