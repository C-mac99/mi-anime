import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { defaultOpts, useStore } from '../lib/store';
import { byYear, criterionAverages, groupAverages, movers, summary, tierDistribution } from '../lib/stats';
import { dayKey } from '../lib/history';
import { STATUS_LABEL } from '../lib/defaults';
import type { EntryKind } from '../lib/types';
import { BackBar, Cover, Seg } from '../components/ui';

interface Row { key: string; label: ReactNode; value: number; text: string; title: string; note?: string }

/** Barras horizontales de un solo color: la etiqueta de texto identifica cada fila. */
function BarList({ rows, max, empty }: { rows: Row[]; max?: number; empty?: string }) {
  if (!rows.length) return <span className="small muted">{empty ?? 'Todavía no hay datos.'}</span>;
  const top = max ?? Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="col" style={{ gap: 2 }} role="list">
      {rows.map((r) => (
        <div key={r.key} role="listitem" title={r.title} className="row" style={{ gap: 10, padding: '5px 0' }}>
          <span className="ellipsis" style={{ width: 112, flex: 'none', fontSize: 13, fontWeight: 600 }}>{r.label}</span>
          <div className="grow" style={{ height: 10, background: 'var(--track)', borderRadius: 4, overflow: 'hidden' }}>
            <div style={{ width: Math.max(0, Math.min(100, (r.value / top) * 100)) + '%', height: '100%', background: 'var(--acc)', borderRadius: '0 4px 4px 0' }} />
          </div>
          <span style={{ minWidth: 58, textAlign: 'right', fontSize: 12, fontWeight: 700 }}>{r.text}{r.note && <span className="muted" style={{ fontWeight: 500 }}> {r.note}</span>}</span>
        </div>
      ))}
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="card col" style={{ padding: 14, gap: 8 }}>
      <div className="col" style={{ gap: 2 }}><b style={{ fontSize: 15 }}>{title}</b>{hint && <span className="small muted">{hint}</span>}</div>
      {children}
    </div>
  );
}

const avgText = (x: number | null) => (x === null ? '—' : x.toFixed(1));

function CriteriaBars({ avgs }: { avgs: { id: string; name: string; avg: number | null; n: number }[] }) {
  const withVal = avgs.filter((a) => a.avg !== null) as { id: string; name: string; avg: number; n: number }[];
  const hi = withVal.length ? Math.max(...withVal.map((a) => a.avg)) : null;
  const lo = withVal.length ? Math.min(...withVal.map((a) => a.avg)) : null;
  return <BarList max={10} empty="Aún no calificas criterios aquí." rows={withVal.map((a) => ({
    key: a.id, label: a.name, value: a.avg, text: a.avg.toFixed(1),
    note: withVal.length > 1 && a.avg === hi ? '▲ alto' : withVal.length > 1 && a.avg === lo ? '▼ bajo' : undefined,
    title: `${a.name}: promedio ${a.avg.toFixed(1)} en ${a.n} calificaciones`,
  }))} />;
}

function TierBars({ colKey }: { colKey: string }) {
  const { state } = useStore();
  const d = tierDistribution(state, colKey);
  return <BarList empty="Aún no hay nada calificado." rows={d.map((t) => ({
    key: t.label, value: t.n, text: String(t.n), title: `${t.label}: ${t.n}`,
    label: <span className="tier-pill" style={{ background: t.color, color: t.label === 'EX+' ? '#18181B' : t.label.startsWith('EX') || t.label === 'NEG' ? '#fff' : '#18181B' }}>{t.label}</span>,
  }))} />;
}

function Movers({ colKey, title }: { colKey: string; title: string }) {
  const { state } = useStore();
  const m = movers(state, colKey, dayKey(new Date()), 30);
  const item = (x: (typeof m.up)[number]) => (
    <Link key={x.id} to={x.href} className="row" style={{ gap: 8, padding: '4px 0' }}>
      <Cover src={x.image} name={x.name} w={28} h={38} radius={6} fontSize={9} />
      <span className="grow ellipsis" style={{ fontSize: 13, fontWeight: 600 }}>{x.name}</span>
      <span className="muted small">#{x.pos}</span>
      <span className={'move ' + (x.delta > 0 ? 'up' : 'down')} style={{ fontSize: 12, minWidth: 32, textAlign: 'right' }}>{x.delta > 0 ? '▲' : '▼'}{Math.abs(x.delta)}</span>
    </Link>
  );
  return (
    <Section title={title} hint="Comparado con hace 30 días">
      {!m.up.length && !m.down.length ? <span className="small muted">Todavía no hay historial suficiente (se guarda desde que se activó).</span> : (
        <div className="col" style={{ gap: 2 }}>{m.up.map(item)}{m.down.map(item)}</div>
      )}
    </Section>
  );
}

export default function Stats() {
  const { state } = useStore();
  const [kind, setKind] = useState<EntryKind>('anime');
  const sum = summary(state);
  const opts = defaultOpts(state);
  const tiles: [string | number, string][] = [
    [sum.anime.completado, 'animes vistos'], [sum.anime.viendo, 'viendo ahora'], [sum.episodes, 'episodios'],
    [sum.manga.completado, 'mangas leídos'], [sum.chapters, 'capítulos'], [sum.waifus, 'waifus'],
    [sum.couples, 'parejas'], [sum.belleza, 'con Belleza+'], [(state.franchises ?? []).length, 'franquicias'],
  ];
  const counts = kind === 'anime' ? sum.anime : sum.manga;
  const genres = groupAverages(state, kind, opts, (e) => e.genres ?? []).slice(0, 8);
  const studios = groupAverages(state, kind, opts, (e) => (e.studio ? [e.studio] : [])).slice(0, 8);
  const years = byYear(state, kind, opts).reverse();

  return (
    <div className="page sub">
      <BackBar title="Estadísticas" />
      <div className="grid3">
        {tiles.map(([n, l]) => (
          <div key={l} className="card col" style={{ padding: 12, gap: 2 }}>
            <span style={{ fontSize: 20, fontWeight: 800 }}>{n}</span>
            <span className="small muted" style={{ fontWeight: 600 }}>{l}</span>
          </div>
        ))}
      </div>

      <Seg value={kind} onChange={setKind} options={[['anime', 'Animes'], ['manga', 'Mangas']]} />
      <Section title="Por estado">
        <BarList rows={(Object.keys(counts) as (keyof typeof counts)[]).filter((k) => counts[k]).map((k) => ({ key: k, label: STATUS_LABEL[k], value: counts[k], text: String(counts[k]), title: `${STATUS_LABEL[k]}: ${counts[k]}` }))} />
      </Section>
      <Section title="Géneros mejor calificados" hint="Promedio de tu puntaje · (cuántas obras)">
        <BarList max={100} rows={genres.map((g) => ({ key: g.name, label: g.name, value: g.avg, text: g.avg.toFixed(1), note: `(${g.n})`, title: `${g.name}: ${g.avg.toFixed(1)} de promedio en ${g.n} obras` }))} />
      </Section>
      {kind === 'anime' && (
        <Section title="Estudios mejor calificados" hint="Promedio de tu puntaje · (cuántas obras)">
          <BarList max={100} rows={studios.map((g) => ({ key: g.name, label: g.name, value: g.avg, text: g.avg.toFixed(1), note: `(${g.n})`, title: `${g.name}: ${g.avg.toFixed(1)} de promedio en ${g.n} obras` }))} />
        </Section>
      )}
      <Section title="Tus criterios" hint="La nota promedio que pones en cada uno"><CriteriaBars avgs={criterionAverages(state, kind)} /></Section>
      <Section title="Por tier"><TierBars colKey={kind} /></Section>
      <Section title="Por año de estreno" hint="Cuántas obras · promedio">
        <BarList rows={years.map((y) => ({ key: String(y.year), label: String(y.year), value: y.n, text: String(y.n), note: `· ${avgText(y.avg)}`, title: `${y.year}: ${y.n} obras, promedio ${avgText(y.avg)}` }))} />
      </Section>
      <Movers colKey={kind} title={kind === 'anime' ? 'Animes que más se movieron' : 'Mangas que más se movieron'} />

      <h2 style={{ padding: '0 4px', marginTop: 6 }}>Waifus</h2>
      <Section title="Tus criterios de waifus"><CriteriaBars avgs={criterionAverages(state, 'waifu')} /></Section>
      <Section title="Waifus por tier"><TierBars colKey="waifu" /></Section>
      <Movers colKey="waifu" title="Waifus que más se movieron" />
    </div>
  );
}
