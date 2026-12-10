import { createContext, Fragment, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { exportNode } from '../lib/exportImage';
import { Link } from 'react-router-dom';
import { TIERS, tierInk, tierOf, type TierStep } from '../lib/defaults';
import { baselineFor, dayKey, movementOf, onlyIds, type Movement } from '../lib/history';
import { fmt, fmtNote, type ScoreOptions } from '../lib/scoring';
import { rankCollection, useStore, type Collection, type CollectionItem } from '../lib/store';
import { obraItems } from '../lib/franchise';
import type { EntryKind } from '../lib/types';
import type { Criterion } from '../lib/types';
import { Cover, Empty, Icon, Seg, Sheet, Switch, TierPill, useToast } from './ui';

interface View {
  preset: string;
  /** Días hacia atrás para las flechas de cambio (0 = sin flechas). */
  since: number;
  over: boolean;
  under: boolean;
  disabled: string[];
  weights: Record<string, number>;
  /** Filtro por juego / franquicia dentro de la lista ('' = todos). */
  group?: string;
}

/** Nombres cortos para el filtro por juego. */
const SHORT: Record<string, string> = { 'Genshin Impact': 'Genshin', 'Honkai: Star Rail': 'Star Rail', 'Wuthering Waves': 'WuWa' };

const baseView = (): View => ({ preset: 'general', since: 7, over: true, under: true, disabled: [], weights: {} });

function useView(key: string): [View, (v: View) => void] {
  const storageKey = 'vista:' + key;
  const [view, setView] = useState<View>(() => {
    try { return { ...baseView(), ...JSON.parse(localStorage.getItem(storageKey) || '{}') }; } catch { return baseView(); }
  });
  useEffect(() => {
    try { setView({ ...baseView(), ...JSON.parse(localStorage.getItem(storageKey) || '{}') }); } catch { setView(baseView()); }
  }, [storageKey]);
  const save = (v: View) => { setView(v); localStorage.setItem(storageKey, JSON.stringify(v)); };
  return [view, save];
}

export function RankingView({ col: baseCol, mode, onMode, obra }: { col: Collection; mode: 'lista' | 'tiers'; onMode: (m: 'lista' | 'tiers') => void; obra?: boolean }) {
  const { state } = useStore();
  const viewKey = obra ? baseCol.key + ':obra' : baseCol.key;
  const [view, setView] = useView(viewKey);
  const [sheet, setSheet] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const [toast, show] = useToast();
  const saveImage = async () => {
    setSaving(true);
    await new Promise((r) => setTimeout(r, 50)); // deja que aparezca el título dentro de la imagen
    try {
      const r = await exportNode(boardRef.current!, `${col.name.toLowerCase().replace(/\s+/g, '-')}-${mode}.png`);
      show(r === 'shared' ? 'Listo para compartir' : 'Imagen descargada');
    } catch { show('No se pudo crear la imagen'); } finally { setSaving(false); }
  };

  // Elegir un criterio (Diseño, Cariño…) ordena solo por ese criterio y muestra su nota.
  const onlyCrit = baseCol.criteria.find((c) => c.id === view.preset);
  const opts = useMemo<ScoreOptions>(() => ({
    over: view.over, under: view.under, plusMult: state.settings.plusMult,
    disabled: new Set(view.disabled.filter((id) => baseCol.criteria.some((c) => c.id === id))),
    weights: onlyCrit ? {} : view.weights,
    only: onlyCrit?.id,
  }), [view, state.settings.plusMult, baseCol.criteria, onlyCrit]);
  const groups = useMemo(() => [...new Set(baseCol.items.map((i) => i.group).filter(Boolean) as string[])], [baseCol.items]);
  const group = view.group && groups.includes(view.group) ? view.group : '';
  const col = useMemo<Collection>(() => {
    if (obra) return { ...baseCol, key: viewKey, items: obraItems(state, baseCol.key as EntryKind, opts) };
    if (group) return { ...baseCol, name: `${baseCol.name} · ${group}`, items: baseCol.items.filter((i) => i.group === group) };
    return baseCol;
  }, [obra, baseCol, viewKey, state, opts, group]);
  const res = useMemo(() => rankCollection(state, col, opts), [state, col, opts]);
  const { unrated, special, minors } = res;
  // Por criterio hay muchas notas iguales: no se marcan como empates.
  const ranked = useMemo(() => (onlyCrit ? res.ranked.map((r) => ({ ...r, tied: false })) : res.ranked), [res, onlyCrit]);
  const moves = useMemo(() => {
    const m = new Map<string, Movement>();
    if (!view.since || onlyCrit) return m; // las flechas comparan el ranking general
    let base = baselineFor(state.history?.[col.key] ?? [], dayKey(new Date()), view.since);
    // Con filtro, los puestos se cuentan dentro del grupo: la foto base también.
    if (group) base = onlyIds(base, new Set(col.items.map((i) => i.id)));
    for (const r of ranked) { const mv = movementOf(base, r.item.id, r.pos); if (mv) m.set(r.item.id, mv); }
    return m;
  }, [state.history, col.key, col.items, view.since, ranked, group, onlyCrit]);

  const presets: [string, string][] = [['general', 'General'], ...col.criteria.map((c) => [c.id, c.name] as [string, string])];
  const pickPreset = (id: string) => setView({ ...view, preset: id, weights: {} });
  const off: string[] = [];
  if (!view.over) off.push('Sin sobrepuntuación');
  if (!view.under) off.push('Sin notas negativas');
  for (const id of view.disabled) { const c = col.criteria.find((x) => x.id === id); if (c) off.push('Sin ' + c.name.toLowerCase()); }

  return (
    <>
      <div className="row" style={{ gap: 8 }}>
        <div className="grow"><Seg compact value={mode} onChange={onMode} options={[['lista', 'Lista'], ['tiers', 'Tiers']]} /></div>
        <button className="icon-btn" aria-label="Guardar como imagen" disabled={saving || !ranked.length} onClick={saveImage}>{saving ? <div className="spinner" /> : <Icon name="download" />}</button>
        <button className="icon-btn acc" aria-label="Ajustar ranking" onClick={() => setSheet(true)}><Icon name="sliders" /></button>
      </div>
      {groups.length > 1 && (
        <div role="group" aria-label="Filtrar por juego">
          <Seg compact value={group} onChange={(g) => setView({ ...view, group: g })} options={[['', 'Todos'], ...groups.map((g) => [g, SHORT[g] ?? g] as [string, string])]} />
        </div>
      )}
      <div className="chips">
        {presets.map(([id, label]) => <button key={id} className={'chip' + (view.preset === id ? ' on' : '')} onClick={() => pickPreset(id)}>{label}</button>)}
        {view.preset === 'custom' && <button className="chip on" onClick={() => setSheet(true)}>Personalizado</button>}
      </div>
      {off.length > 0 && <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{off.map((o) => <span className="tag" key={o}>{o}</span>)}</div>}

      {ranked.length === 0 && unrated.length === 0 && !special.length && !minors.length && <Empty title="Todavía no hay nada aquí">Agrega y califica elementos para ver tu ranking.</Empty>}
      {ranked.length === 0 && unrated.length > 0 && !special.length && !minors.length && <Empty title="Aún no hay calificaciones">Califica al menos un criterio para que entre al ranking.</Empty>}

      {!onlyCrit && <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <span className="small muted" style={{ fontWeight: 600 }}>Cambios:</span>
        {([[1, 'ayer'], [7, '7 días'], [30, '30 días'], [0, 'ocultar']] as [number, string][]).map(([d, l]) => (
          <button key={d} className={'chip' + (view.since === d ? ' on' : '')} style={{ height: 30, padding: '0 10px', fontSize: 12 }} onClick={() => setView({ ...view, since: d })}>{l}</button>
        ))}
      </div>}

      <div ref={boardRef} className="col" style={{ gap: 10, background: 'var(--bg)', borderRadius: 16 }}>
        {saving && <div className="row between" style={{ padding: '8px 4px 0' }}><b style={{ fontSize: 18 }}>{col.name}{view.preset !== 'general' ? ` · ${presets.find(([id]) => id === view.preset)?.[1] ?? 'Personalizado'}` : ''}</b><span className="small muted">Mi Anime</span></div>}
        <NoteMode.Provider value={!!onlyCrit}>
          {onlyCrit && <span className="small muted" style={{ padding: '0 4px' }}>Ordenado solo por <b style={{ color: 'var(--ink)' }}>{onlyCrit.name}</b>: el número es su nota en ese criterio.</span>}
          {mode === 'lista' ? <RankList ranked={ranked} moves={moves} special={special} minors={minors} /> : <TierBoard ranked={ranked} moves={moves} special={special} minors={minors} />}
        </NoteMode.Provider>
      </div>
      {toast}

      {unrated.length > 0 && (
        <div className="col">
          <div className="row between">
            <h2 style={{ fontSize: 14 }} className="muted">{onlyCrit ? `Sin nota en ${onlyCrit.name}` : 'Sin calificar'} ({unrated.length})</h2>
            {!obra && <Link to={`/calificar?col=${encodeURIComponent(baseCol.key)}`} className="link" style={{ fontSize: 13 }}>Calificar en serie</Link>}
          </div>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
            {unrated.map((u) => <Link key={u.id} to={u.href} title={u.name}><Cover src={u.image} name={u.name} w={50} h={70} radius={10} fontSize={12} /></Link>)}
          </div>
        </div>
      )}

      {sheet && <AdjustSheet col={col} view={view} setView={setView} onClose={() => setSheet(false)} />}
    </>
  );
}

type Special = { item: CollectionItem; score: number | null }[];

/** true cuando el ranking es por un solo criterio: se muestra la nota (15) en vez del puntaje (150.0). */
const NoteMode = createContext(false);
const useShow = () => (useContext(NoteMode) ? fmtNote : fmt);

/** Color de la tier especial ♥. */
const HEART = '#F9A8D4';

/** Fila aparte para las menores (etiqueta Loli): fuera del conteo, encima de NEG. */
const MINOR = '#7DD3FC';

function MinorRow({ minors }: { minors: Special }) {
  const show = useShow();
  return (
    <div className="tier" aria-label="Menores">
      <div className="letter" style={{ background: MINOR, color: '#18181B', fontSize: 13, textAlign: 'center', lineHeight: 1.1 }}>Me&shy;nores</div>
      <div className="items" style={{ padding: 2 }}>
        {minors.map(({ item, score }) => (
          <Link to={item.href} key={item.id} className="tile" title={`${item.name}${score === null ? '' : ' · ' + show(score)} · fuera del ranking`} style={{ background: 'var(--soft)' }}>
            <Cover src={item.image} name={item.name} w={50} h={70} radius={10} fontSize={12} />
            {score !== null && <span className="s" style={{ position: 'absolute' }}>{show(score)}</span>}
          </Link>
        ))}
      </div>
    </div>
  );
}

function RankList({ ranked, moves, special = [], minors = [] }: { ranked: { item: CollectionItem; score: number; pos: number; tied: boolean; quick: boolean }[]; moves?: Map<string, Movement>; special?: Special; minors?: Special }) {
  const show = useShow();
  if (!ranked.length && !special.length && !minors.length) return null;
  // Las menores van justo encima de las notas negativas, igual que en la vista de tiers.
  const renderRow = ({ item, score, pos, tied, quick }: (typeof ranked)[number]) => (
        <Link key={item.id} to={item.href} className="row" style={{ padding: '10px 0' }}>
          <span className="col" style={{ width: 30, gap: 0, alignItems: 'flex-start' }}>
            <span style={{ fontSize: 14, fontWeight: 800, color: pos <= 3 ? 'var(--acc)' : 'var(--mute)' }}>{pos}</span>
            <MoveBadge m={moves?.get(item.id)} />
          </span>
          <Cover src={item.image} src2={item.image2} pair={item.pair} name={item.name} w={40} h={56} radius={10} fontSize={11} />
          <div className="grow col" style={{ gap: 3 }}>
            <span className="ellipsis" style={{ fontSize: 14, fontWeight: 700 }}>{item.name}</span>
            <span className="small muted ellipsis">{[item.sub, ...(item.badges ?? []), quick ? 'nota rápida' : item.provisional ? 'provisional' : '', tied ? 'empate' : ''].filter(Boolean).join(' · ')}</span>
          </div>
          <TierPill score={score} pos={pos} />
          <span style={{ width: 44, textAlign: 'right', fontSize: 15, fontWeight: 800 }}>{show(score)}</span>
        </Link>
      );
  return (
    <div className="card list" style={{ padding: '2px 14px' }}>
      {special.map(({ item, score }) => (
        <Link key={item.id} to={item.href} className="row" style={{ padding: '10px 0' }}>
          <span style={{ width: 30, fontSize: 16, fontWeight: 800, color: HEART }}>♥</span>
          <Cover src={item.image} name={item.name} w={40} h={56} radius={10} fontSize={11} />
          <div className="grow col" style={{ gap: 3 }}>
            <span className="ellipsis" style={{ fontSize: 14, fontWeight: 700 }}>{item.name}</span>
            <span className="small muted ellipsis">{[item.sub, 'tier especial'].filter(Boolean).join(' · ')}</span>
          </div>
          <span style={{ width: 44, textAlign: 'right', fontSize: 15, fontWeight: 800 }}>{score === null ? '' : show(score)}</span>
        </Link>
      ))}
      {ranked.filter((r) => r.score >= 0).map(renderRow)}
      {minors.map(({ item, score }) => (
        <Link key={item.id} to={item.href} className="row" style={{ padding: '10px 0' }}>
          <span style={{ width: 30, fontSize: 11, fontWeight: 800, color: MINOR }}>Menor</span>
          <Cover src={item.image} name={item.name} w={40} h={56} radius={10} fontSize={11} />
          <div className="grow col" style={{ gap: 3 }}>
            <span className="ellipsis" style={{ fontSize: 14, fontWeight: 700 }}>{item.name}</span>
            <span className="small muted ellipsis">{[item.sub, 'fuera del ranking'].filter(Boolean).join(' · ')}</span>
          </div>
          <span style={{ width: 44, textAlign: 'right', fontSize: 15, fontWeight: 800 }}>{score === null ? '' : show(score)}</span>
        </Link>
      ))}
      {ranked.filter((r) => r.score < 0).map(renderRow)}
    </div>
  );
}

export function TierBoard({ ranked, moves, special = [], minors = [] }: { ranked: { item: CollectionItem; score: number; pos: number; tied: boolean; quick: boolean }[]; moves?: Map<string, Movement>; special?: Special; minors?: Special }) {
  const show = useShow();
  const groups = new Map<TierStep, typeof ranked>();
  for (const r of ranked) {
    const t = tierOf(r.score, r.pos);
    groups.set(t, [...(groups.get(t) ?? []), r]);
  }
  const letters = [...new Set(TIERS.map((t) => t.letter))];
  const rows = letters.map((letter) => {
    const steps = TIERS.filter((t) => t.letter === letter);
    return { letter, color: steps[0].color, subs: steps.map((t) => ({ t, items: groups.get(t) ?? [] })).filter((s) => s.items.length) };
  }).filter((r) => r.subs.length);

  return (
    <div className="col" style={{ gap: 10 }}>
      {special.length > 0 && (
        <div className="tier" aria-label="Tier especial">
          <div className="letter premium" style={{ background: HEART, color: '#18181B', fontSize: 28 }}>♥</div>
          <div className="items" style={{ padding: 2 }}>
            {special.map(({ item, score }) => (
              <Link to={item.href} key={item.id} className="tile big" title={`${item.name}${score === null ? '' : ' · ' + show(score)}`} style={{ background: 'var(--soft)' }}>
                <Cover src={item.image} name={item.name} w={76} h={106} radius={12} fontSize={15} />
                {score !== null && <span className={'s' + (score >= 100 ? ' ex' : '')} style={{ position: 'absolute' }}>{show(score)}</span>}
              </Link>
            ))}
          </div>
        </div>
      )}
      {rows.map((r) => (
        <Fragment key={r.letter}>
        {r.letter === 'NEG' && minors.length > 0 && <MinorRow minors={minors} />}
        <div className="tier">
          <div className={'letter' + (r.letter === 'EX+' ? ' premium' : '')} style={{ background: r.color, color: tierInk(r.subs[0].t), fontSize: r.letter.length > 1 ? 16 : 26 }}>{r.letter}</div>
          <div className="grow col" style={{ gap: 6 }}>
            {r.subs.map(({ t, items }) => {
              const big = t.letter === 'EX+';
              return (
                <div className="row" style={{ gap: 6, alignItems: 'stretch' }} key={t.sym}>
                  <div className="sym" style={{ background: r.color + '33' }}>{t.sym === '•' ? '•' : t.sym}</div>
                  <div className="items">
                    {items.map(({ item, score, tied, quick, pos }) => (
                      <Link to={item.href} key={item.id} className={'tile' + (big ? ' big' : '')} title={`#${pos} ${item.name} · ${show(score)}${quick ? ' (nota rápida)' : ''}`} style={{ background: 'var(--soft)' }}>
                        <Cover src={item.image} src2={item.image2} pair={item.pair} name={item.name} w={big ? 76 : 50} h={big ? 106 : 70} radius={big ? 12 : 10} fontSize={big ? 15 : 12} />
                        {big && <span className="rank">{pos}</span>}
                        {!!item.badges?.length && <span className="badge" title={item.badges.join(' · ')}>{item.badges[0] === 'Belleza+' ? 'B+' : item.badges[0][0] + '+'}</span>}
                        <MoveBadge m={moves?.get(item.id)} tile />
                        {tied && <span className="tie" style={item.badges?.length ? { right: 26 } : undefined} aria-label="empate">=</span>}
                        <span className={'s' + (score >= 100 ? ' ex' : '') + (quick ? ' quick' : '')} style={{ position: 'absolute' }}>{quick ? '~' : ''}{show(score)}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        </Fragment>
      ))}
      {minors.length > 0 && !rows.some((r) => r.letter === 'NEG') && <MinorRow minors={minors} />}
    </div>
  );
}

function AdjustSheet({ col, view, setView, onClose }: { col: Collection; view: View; setView: (v: View) => void; onClose: () => void }) {
  const pers = col.criteria.filter((c) => c.group === 'pers' && !c.optional).map((c) => c.id);
  const persOff = pers.length > 0 && pers.every((id) => view.disabled.includes(id));
  const toggleIds = (ids: string[], off: boolean) => {
    const set = new Set(view.disabled);
    ids.forEach((id) => (off ? set.add(id) : set.delete(id)));
    setView({ ...view, disabled: [...set] });
  };
  const weightOf = (c: Criterion) => view.weights[c.id] ?? c.weight;
  const activeSum = col.criteria.filter((c) => !view.disabled.includes(c.id)).reduce((s, c) => s + weightOf(c), 0);
  const step = (c: Criterion, d: number) => {
    const weights: Record<string, number> = {};
    col.criteria.forEach((x) => (weights[x.id] = weightOf(x)));
    weights[c.id] = Math.max(0, Math.min(100, weights[c.id] + d));
    setView({ ...view, weights, preset: 'custom' });
  };
  const toggles: { label: string; hint: string; on: boolean; flip: (on: boolean) => void }[] = [
    { label: 'Sobrepuntuación', hint: 'Notas de más de 10 (si la apagas cuentan como 10)', on: view.over, flip: (on) => setView({ ...view, over: on }) },
    { label: 'Notas negativas', hint: 'Notas bajo 0 para degradar (si la apagas cuentan como 0)', on: view.under, flip: (on) => setView({ ...view, under: on }) },
  ];
  if (pers.length) toggles.push({ label: 'Criterios personales', hint: col.criteria.filter((c) => pers.includes(c.id)).map((c) => c.name).join(', '), on: !persOff, flip: (on) => toggleIds(pers, !on) });
  col.criteria.filter((c) => c.optional).forEach((c) => toggles.push({ label: c.name, hint: 'Criterio opcional', on: !view.disabled.includes(c.id), flip: (on) => toggleIds([c.id], !on) }));

  return (
    <Sheet onClose={onClose}>
      <div className="row between">
        <span style={{ fontSize: 18, fontWeight: 800 }}>Ajustar {col.name.toLowerCase()}</span>
        <button className="link" onClick={() => setView(baseView())}>Restablecer</button>
      </div>
      <div className="box list">
        {toggles.map((t) => (
          <div className="row" style={{ padding: '12px 0', gap: 12 }} key={t.label}>
            <div className="grow col" style={{ gap: 2 }}>
              <span style={{ fontSize: 14, fontWeight: 700 }}>{t.label}</span>
              <span className="small muted">{t.hint}</span>
            </div>
            <Switch on={t.on} label={t.label} onChange={t.flip} />
          </div>
        ))}
      </div>
      <div className="row between" style={{ alignItems: 'baseline' }}>
        <span style={{ fontSize: 15, fontWeight: 800 }}>Importancia de cada criterio</span>
        <span className="small muted">peso real</span>
      </div>
      <div className="box list">
        {col.criteria.map((c) => {
          const on = !view.disabled.includes(c.id);
          return (
            <div className="row" key={c.id} style={{ padding: '8px 0', gap: 6, opacity: on ? 1 : 0.45 }}>
              <span className="grow" style={{ fontSize: 13, fontWeight: 700 }}>{c.name}</span>
              <span className="tag plain">{c.group === 'obj' ? 'Obj' : 'Pers'}</span>
              <div className="stepper">
                <button aria-label={`Menos peso a ${c.name}`} onClick={() => step(c, -5)} style={{ background: 'var(--card)', width: 32, height: 32 }}>−</button>
                <span className="v" style={{ minWidth: 30, fontSize: 14 }}>{weightOf(c)}</span>
                <button aria-label={`Más peso a ${c.name}`} onClick={() => step(c, 5)} style={{ background: 'var(--card)', width: 32, height: 32 }}>+</button>
              </div>
              <span style={{ width: 40, textAlign: 'right', fontSize: 12, fontWeight: 800, color: 'var(--acc)' }}>{on && activeSum ? Math.round((weightOf(c) / activeSum) * 100) + '%' : 'off'}</span>
            </div>
          );
        })}
      </div>
      <p className="small muted" style={{ margin: 0 }}>Estos ajustes solo cambian esta vista. Tus notas no se tocan.</p>
      <button className="btn primary" onClick={onClose}>Ver resultado</button>
    </Sheet>
  );
}

/** Flecha de cambio de puesto, estilo Smash: ▲3 / ▼2 / NUEVA. */
export function MoveBadge({ m, tile }: { m?: Movement; tile?: boolean }) {
  if (!m) return null;
  if ('isNew' in m) return <span className={'move new' + (tile ? ' on-tile' : '')}>NUEVA</span>;
  if (!m.delta) return null;
  const up = m.delta > 0;
  return <span className={'move ' + (up ? 'up' : 'down') + (tile ? ' on-tile' : '')} aria-label={up ? `subió ${m.delta}` : `bajó ${-m.delta}`}>{up ? '▲' : '▼'}{Math.abs(m.delta)}</span>;
}
