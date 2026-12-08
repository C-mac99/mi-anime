import { Link } from 'react-router-dom';
import { getCollection, pendingTies, rankCollection, useStore } from '../lib/store';
import { fmt } from '../lib/scoring';
import { Cover, Icon, TierPill } from '../components/ui';

const MEDAL = ['#E8B931', '#B8BCC4', '#C98A54'];

export default function Home() {
  const { state } = useStore();
  const ties = pendingTies(state);
  const anime = getCollection(state, 'anime')!;
  const waifu = getCollection(state, 'waifu')!;
  const topA = rankCollection(state, anime).ranked.slice(0, 3);
  const topW = rankCollection(state, waifu).ranked.slice(0, 3);
  const done = state.entries.filter((e) => e.status === 'completado');
  const watching = state.entries.filter((e) => e.status === 'viendo');
  const stats: [string | number, string][] = [
    [done.filter((e) => e.kind === 'anime').length, 'animes vistos'],
    [state.characters.length, 'waifus'],
    [done.filter((e) => e.kind === 'manga').length, 'mangas leídos'],
  ];

  const section = (title: string, label: string, top: typeof topA, more: string, add: string, addLabel: string) => (
    <div className="col" style={{ gap: 10 }}>
      <div className="row between" style={{ alignItems: 'baseline', padding: '0 2px' }}>
        <h2>{title}</h2>
        <Link to={more} className="link">Ver ranking</Link>
      </div>
      {top.length === 0 ? (
        <Link to={add} className="card pad row" style={{ gap: 12 }}>
          <span className="icon-btn acc" style={{ width: 40, height: 40 }}><Icon name="plus" /></span>
          <span className="grow" style={{ fontWeight: 700, fontSize: 14 }}>{addLabel}</span>
        </Link>
      ) : (
        <>
          <Link to={top[0].item.href} className="hero row" style={{ gap: 14, alignItems: 'stretch', padding: 14 }}>
            <Cover src={top[0].item.image} name={top[0].item.name} w={96} h={134} radius={16} fontSize={22} />
            <div className="grow col" style={{ gap: 6 }}>
              <span className="muted" style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.06em' }}>{label}</span>
              <span style={{ fontSize: 19, fontWeight: 800, lineHeight: 1.2 }}>{top[0].item.name}</span>
              <span className="muted small">{top[0].item.sub}</span>
              <div className="row" style={{ marginTop: 'auto', gap: 8 }}>
                <span style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-0.02em' }}>{fmt(top[0].score)}</span>
                <TierPill score={top[0].score} pos={1} />
              </div>
            </div>
          </Link>
          <div className="grid3">
            {top.map((r, i) => (
              <Link key={r.item.id} to={r.item.href} className="card col" style={{ padding: '8px 8px 10px', gap: 6 }}>
                <div style={{ position: 'relative' }}>
                  <Cover src={r.item.image} name={r.item.name} w="100%" h={120} fontSize={16} />
                  <span style={{ position: 'absolute', top: 6, left: 6, width: 22, height: 22, borderRadius: 99, background: MEDAL[i], color: '#18181B', fontSize: 11, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</span>
                </div>
                <span className="ellipsis" style={{ fontSize: 12, fontWeight: 700 }}>{r.item.name}</span>
                <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--acc)' }}>{fmt(r.score)}</span>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );

  return (
    <div className="page" style={{ gap: 18 }}>
      <div className="head">
        <div>
          <p style={{ margin: 0 }}>{new Date().toLocaleDateString('es', { month: 'long', year: 'numeric' })}</p>
          <h1>Mi resumen</h1>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <Link to="/estadisticas" className="icon-btn" aria-label="Estadísticas"><Icon name="rank" /></Link>
          <Link to="/ajustes" className="icon-btn" aria-label="Ajustes"><Icon name="gear" /></Link>
        </div>
      </div>

      <div className="grid3">
        {stats.map(([n, l]) => (
          <div key={l} className="card col" style={{ padding: 12, gap: 2 }}>
            <span style={{ fontSize: 20, fontWeight: 800 }}>{n}</span>
            <span className="small muted" style={{ fontWeight: 600 }}>{l}</span>
          </div>
        ))}
      </div>

      <Link to="/wrapped" className="card row" style={{ padding: '12px 14px', gap: 12, background: 'var(--hero)' }}>
        <span style={{ fontSize: 22, fontWeight: 800, color: '#fff' }}>{new Date().getFullYear()}</span>
        <div className="grow col" style={{ gap: 2 }}>
          <span style={{ fontSize: 14, fontWeight: 800, color: '#fff' }}>Tu Wrapped del año</span>
          <span className="small" style={{ color: 'var(--heroMute)' }}>Tu año en anime y waifus</span>
        </div>
        <span style={{ color: '#fff' }}><Icon name="next" /></span>
      </Link>

      {ties.length > 0 && (
        <Link to="/desempate" className="card row" style={{ padding: '12px 14px', gap: 12 }}>
          <span className="tag" style={{ width: 36, height: 36, borderRadius: 11, justifyContent: 'center', padding: 0 }}>VS</span>
          <div className="grow col" style={{ gap: 2 }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>{ties.length} empate{ties.length > 1 ? 's' : ''} por resolver</span>
            <span className="small muted ellipsis">{ties[0].a.name} y {ties[0].b.name} tienen {fmt(ties[0].score)}</span>
          </div>
          <Icon name="next" />
        </Link>
      )}

      {watching.length > 0 && (
        <div className="col" style={{ gap: 10 }}>
          <h2 style={{ padding: '0 2px' }}>Viendo ahora</h2>
          <div className="chips" style={{ gap: 10 }}>
            {watching.map((e) => (
              <Link key={e.id} to={`/obra/${e.id}`} className="col" style={{ width: 96, flex: 'none', gap: 6 }}>
                <Cover src={e.customCover || e.cover} name={e.title} w={96} h={134} radius={14} />
                <span className="ellipsis small" style={{ fontWeight: 700 }}>{e.title}</span>
                <span className="small muted">{e.progress}/{e.total ?? '?'}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {section('Animes', 'ANIME FAVORITO', topA, '/ranking?col=anime', '/agregar/anime', 'Agrega tu primer anime')}
      {section('Waifus', 'WAIFU FAVORITA', topW, '/waifus', '/agregar-personaje', 'Agrega tu primera waifu')}
    </div>
  );
}
