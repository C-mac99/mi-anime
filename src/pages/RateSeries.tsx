import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { getCollection, rankCollection, useStore } from '../lib/store';
import { patchRateable, rateQueue, type QueueFilter } from '../lib/rateQueue';
import { BackBar, Cover, Empty, Icon, Seg } from '../components/ui';
import { RatingEditor, ScoreHero } from '../components/RatingEditor';
import { AgeTagCard } from '../components/AgeTagCard';
import { patchCharacter } from '../lib/store';

const FILTERS: [QueueFilter, string][] = [['sin-notas', 'Sin notas'], ['incompletas', 'Incompletas'], ['todas', 'Todas']];

/** Calificar una tras otra: nota, "Siguiente", y pasa a la próxima sin volver a la lista. */
export default function RateSeries() {
  const { state, update } = useStore();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const key = params.get('col') || 'waifu';
  const filter = (params.get('filtro') as QueueFilter) || 'sin-notas';
  // La cola se arma al entrar o al cambiar el filtro; calificar no saca a nadie de ella mientras tanto.
  const [queue, setQueue] = useState<string[]>(() => rateQueue(state, key, filter));
  const [i, setI] = useState(0);
  useEffect(() => { setQueue(rateQueue(state, key, filter)); setI(0); }, [key, filter]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { window.scrollTo({ top: 0 }); }, [i]);

  const col = getCollection(state, key);
  if (!col) return <div className="page sub"><BackBar title="" /><Empty title="No encontrado" /></div>;
  const items = new Map(col.items.map((x) => [x.id, x]));
  const live = queue.filter((id) => items.has(id)); // por si borraste alguna mientras tanto
  const cur = i < live.length ? items.get(live[i]) : undefined;
  const rank = cur ? rankCollection(state, col).ranked.find((r) => r.item.id === cur.id)?.pos : undefined;
  const done = i >= live.length;

  return (
    <div className="page sub">
      <BackBar title={`Calificar ${col.name.toLowerCase()}`} right={<span className="small muted" style={{ width: 64, textAlign: 'right', fontWeight: 700 }}>{live.length ? `${Math.min(i + 1, live.length)} / ${live.length}` : ''}</span>} />
      <Seg compact value={filter} onChange={(f) => setParams({ col: key, filtro: f }, { replace: true })} options={FILTERS} />
      {live.length > 0 && <div className="bar" style={{ height: 4 }}><div style={{ width: `${(Math.min(i, live.length) / live.length) * 100}%`, background: 'var(--acc)' }} /></div>}

      {!live.length && <Empty title="No hay nada en este filtro">Prueba con "Incompletas" o "Todas".</Empty>}

      {done && live.length > 0 && (
        <Empty title="¡Listo!">
          Pasaste por las {live.length}.
          <button className="btn primary" onClick={() => nav(-1)}>Volver</button>
          <button className="btn" onClick={() => setI(live.length - 1)}>Revisar la última</button>
        </Empty>
      )}

      {cur && (
        <>
          <div className="row" style={{ gap: 14, alignItems: 'stretch' }}>
            <Cover src={cur.image} src2={cur.image2} pair={cur.pair} name={cur.name} w={104} h={146} radius={18} fontSize={22} />
            <div className="grow col" style={{ gap: 6, justifyContent: 'center' }}>
              <h1 style={{ margin: 0, fontSize: 21, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.2 }}>{cur.name}</h1>
              {cur.sub && <span className="small muted">{cur.sub}</span>}
              <Link to={cur.href} className="link" style={{ alignSelf: 'flex-start', padding: 0 }}>Abrir ficha</Link>
            </div>
          </div>
          <ScoreHero criteria={col.criteria} item={cur} plusMult={state.settings.plusMult} rank={rank} special={cur.special && !cur.minor} minor={cur.minor} />
          {key === 'waifu' && (() => {
            const ch = state.characters.find((c) => c.id === cur.id);
            return ch ? <AgeTagCard key={'tipo-' + ch.id} value={ch.ageTag} onChange={(t) => update((s) => patchCharacter(s, ch.id, { ageTag: t }))} /> : null;
          })()}
          <RatingEditor
            key={'notas-' + cur.id}
            criteria={col.criteria} item={cur}
            overMax={state.settings.overMax} underMin={state.settings.underMin} plusMult={state.settings.plusMult}
            objLabel={key === 'waifu' ? 'Como personaje' : undefined}
            onChange={(scores, plus) => update((s) => patchRateable(s, key, cur.id, { scores, plus }))}
          />
        </>
      )}

      {live.length > 0 && !done && (
        <div className="row" style={{ position: 'sticky', bottom: 'calc(env(safe-area-inset-bottom) + 12px)', gap: 10, padding: 8, borderRadius: 20, background: 'var(--card)', boxShadow: 'var(--shUp)', zIndex: 5 }}>
          <button className="btn" style={{ flex: 1 }} disabled={i === 0} onClick={() => setI(i - 1)}><Icon name="back" size={18} />Anterior</button>
          <button className="btn primary" style={{ flex: 2 }} onClick={() => setI(i + 1)}>{i === live.length - 1 ? 'Terminar' : 'Siguiente'}<Icon name="next" size={18} /></button>
        </div>
      )}
    </div>
  );
}
