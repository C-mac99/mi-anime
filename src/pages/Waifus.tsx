import { Link } from 'react-router-dom';
import { getCollection, pendingTies, rankCollection, useStore } from '../lib/store';
import { fmt } from '../lib/scoring';
import { mergeImportedDuplicates } from '../lib/importWaifus';
import { Cover, Empty, Icon, TierPill } from '../components/ui';

export default function Waifus() {
  const { state } = useStore();
  const col = getCollection(state, 'waifu')!;
  const { ranked, unrated, special, minors } = rankCollection(state, col);
  const ties = pendingTies(state).filter((t) => t.col.key === 'waifu');
  const first = ranked[0];
  const crit = state.criteria.waifu;

  return (
    <div className="page">
      <div className="head">
        <div>
          <h1>Waifus</h1>
          <p>{state.characters.length} personajes · {ranked.length + special.length + minors.length} calificados</p>
        </div>
        <Link to="/agregar-personaje" className="icon-btn acc" aria-label="Agregar personaje"><Icon name="plus" /></Link>
      </div>

      {state.characters.length > 0 && (
        <Link to="/calificar?col=waifu" className="btn primary"><Icon name="edit" size={18} />Calificar en serie</Link>
      )}

      {ties.length > 0 && (
        <Link to="/desempate" className="card row" style={{ padding: '12px 14px', gap: 12 }}>
          <span className="tag" style={{ width: 36, height: 36, borderRadius: 11, justifyContent: 'center', padding: 0 }}>VS</span>
          <div className="grow col" style={{ gap: 2 }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>{ties.length} empate{ties.length > 1 ? 's' : ''} por resolver</span>
            <span className="small muted ellipsis">{ties[0].a.name} y {ties[0].b.name} tienen {fmt(ties[0].score)} exacto</span>
          </div>
          <Icon name="next" />
        </Link>
      )}

      {(() => {
        const dupes = mergeImportedDuplicates(state).merged;
        const noPhoto = state.characters.filter((c) => c.tags?.some((t) => t.startsWith('Lista anterior')) && !c.image && !c.customImage).length;
        if (!dupes && !noPhoto) return null;
        return (
          <Link to="/importar" className="card row" style={{ padding: '12px 14px', gap: 12 }}>
            <span className="icon-btn acc" style={{ width: 36, height: 36 }}><Icon name="edit" size={16} /></span>
            <div className="grow col" style={{ gap: 2 }}>
              <span style={{ fontSize: 13, fontWeight: 700 }}>Reparar la importación</span>
              <span className="small muted">{[dupes ? `${dupes} duplicadas` : '', noPhoto ? `${noPhoto} sin foto` : ''].filter(Boolean).join(' · ')}</span>
            </div>
            <Icon name="next" />
          </Link>
        );
      })()}

      {!state.characters.some((c) => c.tags?.some((t) => t.startsWith('Lista anterior'))) && (
        <Link to="/importar" className="card row" style={{ padding: '12px 14px', gap: 12 }}>
          <span className="icon-btn acc" style={{ width: 36, height: 36 }}><Icon name="upload" size={16} /></span>
          <div className="grow col" style={{ gap: 2 }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>Cargar tu tier list anterior</span>
            <span className="small muted">252 personajes listos para importar</span>
          </div>
          <Icon name="next" />
        </Link>
      )}

      {!state.characters.length && (
        <Empty title="Aún no tienes waifus">
          Búscalas en AniList o agrega personajes de cualquier lado (videojuegos, series, lo que sea).
          <Link className="btn primary" to="/agregar-personaje"><Icon name="plus" />Agregar personaje</Link>
        </Empty>
      )}

      {special.map(({ item, score }) => (
        <Link key={item.id} to={item.href} className="card row" style={{ padding: 14, gap: 14, alignItems: 'center', boxShadow: '0 0 0 2px #F9A8D4, var(--sh)' }}>
          <div style={{ position: 'relative' }}>
            <Cover src={item.image} name={item.name} w={84} h={116} radius={16} fontSize={22} />
            <span style={{ position: 'absolute', top: 6, left: 6, height: 24, padding: '0 9px', borderRadius: 99, background: '#F9A8D4', color: '#18181B', fontSize: 13, fontWeight: 800, display: 'flex', alignItems: 'center' }}>♥</span>
          </div>
          <div className="grow col" style={{ gap: 4 }}>
            <span className="small muted" style={{ fontWeight: 600 }}>Tier especial</span>
            <span style={{ fontSize: 17, fontWeight: 800 }}>{item.name}</span>
            <span className="small muted">{item.sub}</span>
          </div>
          {score !== null && <span style={{ fontSize: 26, fontWeight: 800, color: '#F9A8D4' }}>{fmt(score)}</span>}
        </Link>
      ))}

      {first && (() => {
        const ch = state.characters.find((c) => c.id === first.item.id)!;
        const top = crit.filter((c) => typeof ch.scores[c.id] === 'number').slice(0, 4);
        return (
          <Link to={first.item.href} className="card row" style={{ padding: 14, gap: 14, alignItems: 'stretch' }}>
            <div style={{ position: 'relative' }}>
              <Cover src={first.item.image} name={first.item.name} w={108} h={150} radius={18} fontSize={24} />
              <span style={{ position: 'absolute', top: 8, left: 8, height: 24, padding: '0 9px', borderRadius: 99, background: '#E8B931', color: '#18181B', fontSize: 12, fontWeight: 800, display: 'flex', alignItems: 'center' }}>#1</span>
            </div>
            <div className="grow col" style={{ gap: 7 }}>
              <div className="col" style={{ gap: 2 }}>
                <span style={{ fontSize: 17, fontWeight: 800 }}>{first.item.name}</span>
                <span className="small muted">{first.item.sub}</span>
              </div>
              {!!first.item.badges?.length && <div className="row" style={{ gap: 4 }}>{first.item.badges.map((b) => <span key={b} className="tag beauty">{b}</span>)}</div>}
              {top.map((c) => {
                const v = ch.scores[c.id] as number;
                return (
                  <div className="row" key={c.id} style={{ gap: 8 }}>
                    <span className="ellipsis" style={{ width: 74, fontSize: 11, color: 'var(--mute)', fontWeight: 600 }}>{c.name}</span>
                    <div className="bar grow" style={{ height: 5 }}><div style={{ width: Math.min(100, v * 10) + '%', background: 'var(--pink)' }} /></div>
                    <span style={{ width: 24, textAlign: 'right', fontSize: 11, fontWeight: 700 }}>{v}</span>
                  </div>
                );
              })}
              <div className="row" style={{ marginTop: 'auto', gap: 6, alignItems: 'baseline' }}>
                <span style={{ fontSize: 26, fontWeight: 800, color: 'var(--pink)' }}>{fmt(first.score)}</span>
                <TierPill score={first.score} pos={1} />
              </div>
            </div>
          </Link>
        );
      })()}

      <div className="grid2">
        {ranked.slice(1).map((r) => (
          <Link key={r.item.id} to={r.item.href} className="card col" style={{ padding: 10, gap: 8 }}>
            <div style={{ position: 'relative' }}>
              <Cover src={r.item.image} name={r.item.name} w="100%" h={170} radius={14} fontSize={20} />
              <span style={{ position: 'absolute', top: 8, left: 8, height: 22, padding: '0 8px', borderRadius: 99, background: 'rgba(255,255,255,0.92)', color: '#18181B', fontSize: 11, fontWeight: 800, display: 'flex', alignItems: 'center' }}>#{r.pos}</span>
            </div>
            <div className="row between" style={{ gap: 6, padding: '0 2px' }}>
              <div className="grow col" style={{ gap: 1 }}>
                <span className="ellipsis" style={{ fontSize: 13, fontWeight: 700 }}>{r.item.name}</span>
                <span className="ellipsis small muted">{r.item.sub}</span>
              </div>
              <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--pink)' }}>{fmt(r.score)}</span>
            </div>
            {!!r.item.badges?.length && <div className="row" style={{ gap: 4, flexWrap: 'wrap', padding: '0 2px' }}>{r.item.badges.map((b) => <span key={b} className="tag beauty">{b}</span>)}</div>}
          </Link>
        ))}
        {minors.length > 0 && <h2 style={{ fontSize: 14, gridColumn: '1 / -1', margin: '8px 2px 0' }} className="muted">Menores · aparte, fuera del ranking ({minors.length})</h2>}
        {minors.map(({ item, score }) => (
          <Link key={item.id} to={item.href} className="card col" style={{ padding: 10, gap: 8 }}>
            <Cover src={item.image} name={item.name} w="100%" h={170} radius={14} fontSize={20} />
            <div className="row between" style={{ gap: 6, padding: '0 2px' }}>
              <div className="grow col" style={{ gap: 1 }}>
                <span className="ellipsis" style={{ fontSize: 13, fontWeight: 700 }}>{item.name}</span>
                <span className="ellipsis small muted">{item.sub}</span>
              </div>
              {score !== null && <span style={{ fontSize: 14, fontWeight: 800, color: '#7DD3FC' }}>{fmt(score)}</span>}
            </div>
          </Link>
        ))}
        {unrated.map((u) => (
          <Link key={u.id} to={u.href} className="card col" style={{ padding: 10, gap: 8, opacity: 0.75 }}>
            <Cover src={u.image} name={u.name} w="100%" h={170} radius={14} fontSize={20} />
            <div className="col" style={{ gap: 1, padding: '0 2px' }}>
              <span className="ellipsis" style={{ fontSize: 13, fontWeight: 700 }}>{u.name}</span>
              <span className="small muted">Sin calificar</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
