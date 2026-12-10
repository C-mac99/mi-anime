import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getCollection, useStore } from '../lib/store';
import { answerDuel, applyGroupOrder, currentDuel, finalOrder, progress, quickGroups, reconcile, startSession, type DuelSession, type QuickGroup } from '../lib/duels';
import { BackBar, Cover, Empty, Seg, TierPill } from '../components/ui';

const load = (key: string): DuelSession | null => { try { return JSON.parse(localStorage.getItem('duelos:' + key) || 'null'); } catch { return null; } };
const save = (key: string, s: DuelSession) => localStorage.setItem('duelos:' + key, JSON.stringify(s));

export default function Duels() {
  const { state, update } = useStore();
  const [params, setParams] = useSearchParams();
  const colKey = params.get('col') || 'waifu';
  const groups = useMemo(() => quickGroups(state, colKey), [state, colKey]);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const active = groups.find((g) => g.key === activeKey) ?? null;

  return (
    <div className="page sub">
      <BackBar title="Duelos para ordenar" />
      <Seg value={colKey} onChange={(v) => { setActiveKey(null); setParams({ col: v }, { replace: true }); }} options={[['waifu', 'Waifus'], ['anime', 'Animes'], ['manga', 'Mangas'], ['pareja', 'Parejas']]} />
      {active ? (
        <DuelRound group={active} colKey={colKey} onExit={() => setActiveKey(null)} onOrder={(ids) => update((s) => applyGroupOrder(s, colKey, ids))} />
      ) : (
        <>
          <p className="small muted" style={{ margin: '0 4px' }}>Aquí están las que comparten la misma nota rápida. Elige entre dos y quedan ordenadas dentro de su tier. <b>Tus notas no cambian</b>; puedes parar y seguir cuando quieras.</p>
          {!groups.length && <Empty title="No hay empates por nota rápida">Todo lo que tiene nota rápida ya tiene un puntaje distinto, o ya lo calificaste con criterios.</Empty>}
          {groups.map((g) => {
            const s = load(g.key);
            const done = s ? Math.min(progress(reconcile(s, g.ids)).done, g.ids.length) : 0;
            const finished = done >= g.ids.length;
            return (
              <button key={g.key} className="card row" style={{ border: 0, padding: 14, gap: 12, textAlign: 'left' }} onClick={() => setActiveKey(g.key)}>
                <TierPill score={g.score * 10} />
                <div className="grow col" style={{ gap: 4 }}>
                  <span style={{ fontSize: 14, fontWeight: 700 }}>Nota {g.score} · {g.ids.length} empatadas</span>
                  <div className="bar"><div style={{ width: (done / g.ids.length) * 100 + '%' }} /></div>
                  <span className="small muted">{finished ? 'Ordenado ✓' : done ? `${done} de ${g.ids.length} ordenadas` : 'Sin ordenar'}</span>
                </div>
                <span className="small" style={{ fontWeight: 700, color: 'var(--acc)' }}>{finished ? 'Revisar' : done ? 'Seguir' : 'Ordenar'}</span>
              </button>
            );
          })}
        </>
      )}
    </div>
  );
}

function DuelRound({ group, colKey, onExit, onOrder }: { group: QuickGroup; colKey: string; onExit: () => void; onOrder: (ids: string[]) => void }) {
  const { state } = useStore();
  const items = useMemo(() => new Map((getCollection(state, colKey)?.items ?? []).map((i) => [i.id, i])), [state, colKey]);
  const [session, setSession] = useState<DuelSession>(() => {
    const prev = load(group.key);
    return prev ? reconcile(prev, group.ids) : startSession(group.ids);
  });
  useEffect(() => { save(group.key, session); }, [group.key, session]);
  const duel = currentDuel(session);
  const { done, total } = progress(session);

  const pick = (id: string) => {
    const next = answerDuel(session, id);
    setSession(next);
    onOrder(finalOrder(next));
  };
  const restart = () => { const s = startSession(group.ids); setSession(s); };

  if (!duel) {
    return (
      <div className="card col" style={{ padding: 20, gap: 12, alignItems: 'center', textAlign: 'center' }}>
        <b style={{ fontSize: 17 }}>¡Grupo ordenado!</b>
        <span className="muted">Las {total} de nota {group.score} ya están en el orden que elegiste.</span>
        <button className="btn primary" style={{ alignSelf: 'stretch' }} onClick={onExit}>Volver a los grupos</button>
        <button className="btn" style={{ alignSelf: 'stretch' }} onClick={() => confirm('¿Volver a ordenar este grupo desde cero?') && restart()}>Ordenar de nuevo</button>
      </div>
    );
  }
  const a = items.get(duel.a), b = items.get(duel.b);
  if (!a || !b) return null;
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="col" style={{ gap: 6 }}>
        <div className="row between"><span className="small muted" style={{ fontWeight: 600 }}>Nota {group.score} · {done} de {total} ordenadas</span><button className="link" style={{ padding: 0 }} onClick={onExit}>Terminar por ahora</button></div>
        <div className="bar"><div style={{ width: (done / total) * 100 + '%' }} /></div>
      </div>
      <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, textAlign: 'center' }}>¿Cuál te gusta más?</h1>
      <div className="grid2" style={{ position: 'relative' }}>
        {[a, b].map((x) => (
          <button key={x.id} className="card col" style={{ border: 0, padding: '10px 10px 14px', gap: 4, alignItems: 'center', textAlign: 'center' }} onClick={() => pick(x.id)}>
            <Cover src={x.image} name={x.name} w="100%" h={230} radius={16} fontSize={26} />
            <span style={{ fontSize: 14, fontWeight: 800, marginTop: 6 }}>{x.name}</span>
            <span className="small muted ellipsis" style={{ maxWidth: '100%' }}>{x.sub}</span>
            {!!x.badges?.length && <div className="tags" style={{ justifyContent: 'center' }}>{x.badges.map((b) => <span key={b} className="tag beauty">{b}</span>)}</div>}
          </button>
        ))}
        <span style={{ position: 'absolute', left: '50%', top: 106, transform: 'translateX(-50%)', width: 44, height: 44, borderRadius: 99, background: 'var(--hero)', color: '#fff', fontSize: 13, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'var(--shUp)' }}>VS</span>
      </div>
    </div>
  );
}
