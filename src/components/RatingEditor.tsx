import type { Criterion, Rateable, ScoreValue } from '../lib/types';
import { computeScore, fmt } from '../lib/scoring';
import { Icon, Switch, TierPill } from './ui';

interface Props {
  criteria: Criterion[];
  item: Rateable;
  overMax: number;
  /** Nota mínima (puede ser negativa para degradar). */
  underMin?: number;
  plusMult: number;
  onChange: (scores: Record<string, ScoreValue>, plus: string[]) => void;
  objLabel?: string;
  /** Texto extra bajo un criterio (p. ej. "con Bell Cranel") */
  hints?: Record<string, string>;
}

export function ScoreHero({ criteria, item, plusMult, rank, extra, special, minor }: { criteria: Criterion[]; item: Rateable; plusMult: number; rank?: number; extra?: string; special?: boolean; minor?: boolean }) {
  const free = computeScore(item, criteria, { over: true, plusMult });
  const normal = computeScore(item, criteria, { over: false, under: false, plusMult });
  const part = (g: 'obj' | 'pers') => computeScore({ ...item, quickScore: undefined }, criteria.filter((c) => c.group === g), { over: true, plusMult }).score;
  return (
    <div className="hero col" style={{ gap: 10 }}>
      <div className="row between">
        <div className="col" style={{ gap: 6 }}>
          <span className="small muted" style={{ fontWeight: 600 }}>Puntaje ponderado</span>
          <div className="row" style={{ gap: 6 }}>
            {minor ? <span className="tag" style={{ background: '#7DD3FC', color: '#18181B', fontWeight: 800 }}>Menores · fuera del ranking</span> : special ? <span className="tag" style={{ background: '#F9A8D4', color: '#18181B', fontWeight: 800 }}>♥ Tier especial</span> : free.score !== null && <TierPill score={free.score} pos={rank} />}
            {rank !== undefined && <span className="muted" style={{ fontSize: 13 }}>Puesto <b style={{ color: 'var(--heroInk)' }}>#{rank}</b></span>}
          </div>
          {free.score !== null && normal.score !== null && Math.abs(free.score - normal.score) > 1e-9 && (
            <span className="muted" style={{ fontSize: 11 }}>Sin notas extremas (0–10): {fmt(normal.score)}</span>
          )}
        </div>
        <div className="row" style={{ alignItems: 'baseline', gap: 2 }}>
          <span style={{ fontSize: 42, fontWeight: 800, letterSpacing: '-0.03em' }}>{fmt(free.score)}</span>
          <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>/100</span>
        </div>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <span className="grow" style={{ fontSize: 11, background: 'rgba(255,255,255,0.08)', borderRadius: 10, padding: '7px 10px' }}><span className="muted">Objetivo </span><b>{fmt(part('obj'))}</b></span>
        <span className="grow" style={{ fontSize: 11, background: 'rgba(255,255,255,0.08)', borderRadius: 10, padding: '7px 10px' }}><span className="muted">Personal </span><b>{fmt(part('pers'))}</b></span>
      </div>
      {free.quick && item.quickScore ? (
        <span className="muted" style={{ fontSize: 12 }}>Nota rápida: {item.quickScore} → {fmt(free.score)}. Califica cualquier criterio para reemplazarla.</span>
      ) : free.missing > 0 && <span className="muted" style={{ fontSize: 12 }}>Faltan {free.missing} criterio{free.missing > 1 ? 's' : ''} por calificar</span>}
      {!free.quick && item.quickScore ? <span className="muted" style={{ fontSize: 12 }}>Tu nota rápida anterior era {item.quickScore}</span> : null}
      {extra && <span className="muted" style={{ fontSize: 12 }}>{extra}</span>}
    </div>
  );
}

export function RatingEditor({ criteria, item, overMax, underMin = 1, plusMult, onChange, objLabel = 'Objetivos', hints = {} }: Props) {
  const eff = computeScore(item, criteria, { over: true, plusMult }).effective;
  const setScore = (id: string, v: ScoreValue | undefined) => {
    const scores = { ...item.scores };
    if (v === undefined) delete scores[id]; else scores[id] = v;
    onChange(scores, item.plus);
  };
  const togglePlus = (id: string) => onChange(item.scores, item.plus.includes(id) ? item.plus.filter((p) => p !== id) : [...item.plus, id]);

  const groups: [string, string, Criterion[]][] = [
    [objLabel, 'calidad', criteria.filter((c) => c.group === 'obj')],
    ['Personales', 'lo que significa para ti', criteria.filter((c) => c.group === 'pers')],
  ];

  return (
    <>
      {groups.filter(([, , cs]) => cs.length).map(([name, hint, cs]) => (
        <div className="col" key={name}>
          <div className="row between" style={{ padding: '0 4px', alignItems: 'baseline' }}>
            <h2 style={{ fontSize: 15 }}>{name}</h2>
            <span className="small muted">{hint}</span>
          </div>
          <div className="card list" style={{ padding: '2px 14px' }}>
            {cs.map((c) => {
              const v = item.scores[c.id];
              const na = v === 'na';
              const num = typeof v === 'number' ? v : undefined;
              const pct = eff[c.id] !== undefined ? Math.round(eff[c.id] * 1000) / 10 + '%' : null;
              const step = (d: number) => {
                const base = num ?? 7;
                setScore(c.id, num === undefined ? base : Math.max(underMin, Math.min(overMax, base + d)));
              };
              return (
                <div key={c.id} className="col" style={{ padding: '11px 0', gap: 8 }}>
                  <div className="row">
                    <div className="grow col" style={{ gap: 6, opacity: na ? 0.65 : 1 }}>
                      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 14, fontWeight: 700 }}>{c.name}</span>
                        {pct && <span className="tag">{pct}</span>}
                        {!na && (
                          <button className={'plusbtn' + (item.plus.includes(c.id) ? ' on' : '')} aria-pressed={item.plus.includes(c.id)} onClick={() => togglePlus(c.id)} title={`Plus: este criterio cuenta ×${plusMult} solo aquí`}>
                            <Icon name="star" size={11} fill />Plus
                          </button>
                        )}
                      </div>
                      {hints[c.id] && <span className="small muted">{hints[c.id]}</span>}
                      {na ? <span className="small muted">No aplica · su peso se reparte entre los demás</span>
                        : <div className="bar"><div style={{ width: Math.min(100, (num ?? 0) * 10) + '%' }} /></div>}
                    </div>
                    {!na && (
                      <div className="stepper">
                        <button aria-label={`Bajar ${c.name}`} onClick={() => step(-0.5)}>−</button>
                        <span className={'v' + (num !== undefined && num > 10 ? ' over' : num !== undefined && num < 1 ? ' under' : '')}>{num === undefined ? '—' : num % 1 ? num.toFixed(1) : num}</span>
                        <button aria-label={`Subir ${c.name}`} onClick={() => step(0.5)}>+</button>
                      </div>
                    )}
                    {c.optional && <Switch on={!na} label={`${c.name} aplica`} onChange={(on) => setScore(c.id, on ? undefined : 'na')} />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <p className="small muted" style={{ margin: '0 4px' }}>
        Notas de 1 a 10 en medios puntos. Puedes pasar de 10 (hasta {overMax}) para sobrepuntuar{underMin < 1 ? <> o bajar de 1 (hasta {underMin}) para degradar</> : null}. <b>Plus</b> hace que ese criterio cuente ×{plusMult} solo para este elemento.
      </p>
    </>
  );
}
