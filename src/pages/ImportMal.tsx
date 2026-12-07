import { useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchByMalIds, type MediaResult } from '../lib/anilist';
import { applyImport, planImport } from '../lib/importMal';
import { readMalFile, type MalItem } from '../lib/mal';
import { useStore } from '../lib/store';
import { STATUS_LABEL } from '../lib/defaults';
import { BackBar, Icon } from '../components/ui';
import { WaifuListImport } from '../components/WaifuListImport';

type Phase =
  | { k: 'idle' }
  | { k: 'reading' }
  | { k: 'fetching'; done: number; total: number }
  | { k: 'review'; items: MalItem[]; media: Map<number, MediaResult>; missing: number; warning?: string }
  | { k: 'done'; added: number; updated: number };

export default function ImportMal() {
  const { state, update } = useStore();
  const [phase, setPhase] = useState<Phase>({ k: 'idle' });
  const [error, setError] = useState('');

  const pick = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.gz,.xml,application/gzip,application/xml,text/xml';
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return;
      setError('');
      setPhase({ k: 'reading' });
      let items: MalItem[];
      try {
        items = await readMalFile(f);
        if (!items.length) throw new Error('El archivo no tiene obras.');
      } catch (e) {
        setError(e instanceof Error ? e.message : 'No se pudo leer el archivo');
        setPhase({ k: 'idle' });
        return;
      }
      const media = new Map<number, MediaResult>();
      let warning: string | undefined;
      const groups: ['ANIME' | 'MANGA', number[]][] = [
        ['ANIME', items.filter((i) => i.kind === 'anime').map((i) => i.malId)],
        ['MANGA', items.filter((i) => i.kind === 'manga').map((i) => i.malId)],
      ];
      const total = groups.reduce((s, g) => s + g[1].length, 0);
      let base = 0;
      setPhase({ k: 'fetching', done: 0, total });
      try {
        for (const [type, ids] of groups) {
          if (!ids.length) continue;
          const got = await fetchByMalIds(ids, type, { onProgress: (d) => setPhase({ k: 'fetching', done: base + d, total }) });
          // Los ids de MAL de anime y manga pueden coincidir: se guardan separados por tipo.
          for (const [id, m] of got) media.set(type === 'ANIME' ? id : -id, m);
          base += ids.length;
        }
      } catch {
        warning = 'No se pudo completar la consulta a AniList. Se importará con los datos de MyAnimeList (sin portada en las que faltaron).';
      }
      const missing = items.filter((i) => !media.has(i.kind === 'anime' ? i.malId : -i.malId)).length;
      setPhase({ k: 'review', items, media, missing, warning });
    };
    input.click();
  };

  const mediaFor = (p: Extract<Phase, { k: 'review' }>, kind: 'anime' | 'manga') => {
    const m = new Map<number, MediaResult>();
    for (const [id, v] of p.media) if ((kind === 'anime') === id > 0) m.set(Math.abs(id), v);
    return m;
  };

  const doImport = (p: Extract<Phase, { k: 'review' }>) => {
    const plans = (['anime', 'manga'] as const).map((kind) => planImport(state, p.items.filter((i) => i.kind === kind), mediaFor(p, kind)));
    update((s) => {
      let next = s;
      for (const kind of ['anime', 'manga'] as const) {
        const its = p.items.filter((i) => i.kind === kind);
        if (its.length) next = applyImport(next, its, mediaFor(p, kind), Date.now());
      }
      return next;
    });
    setPhase({ k: 'done', added: plans.reduce((n, x) => n + x.fresh.length, 0), updated: plans.reduce((n, x) => n + x.existing.length, 0) });
  };

  return (
    <div className="page sub">
      <BackBar title="Importar" />

      {phase.k === 'idle' && (
        <>
          <div className="card col" style={{ padding: 14, gap: 10 }}>
            <b style={{ fontSize: 14 }}>1. Descarga tu lista</b>
            <span className="small muted">En MyAnimeList ve a <b>Export</b>, elige <b>Anime List</b> (o <b>Manga List</b>) y pulsa <b>Export My List</b>. Se descarga un archivo <b>.xml.gz</b>; no hace falta descomprimirlo.</span>
            <a className="btn small" href="https://myanimelist.net/panel.php?go=export" target="_blank" rel="noreferrer">Abrir la página de exportación</a>
          </div>
          <div className="card col" style={{ padding: 14, gap: 10 }}>
            <b style={{ fontSize: 14 }}>2. Elige el archivo</b>
            <span className="small muted">Tu nota de MAL entra como <b>nota rápida</b> (un 9 cuenta como 90.0) hasta que califiques con tus criterios. Lo que ya tengas en la app no se duplica ni se cambia.</span>
            {error && <div className="note">{error}</div>}
            <button className="btn primary" onClick={pick}><Icon name="upload" size={18} />Elegir archivo</button>
          </div>
          <h2 style={{ padding: '0 4px', marginTop: 8 }}>Waifus</h2>
          <WaifuListImport />
        </>
      )}

      {(phase.k === 'reading' || phase.k === 'fetching') && (
        <div className="card col" style={{ padding: 20, gap: 12, alignItems: 'center', textAlign: 'center' }}>
          <div className="spinner" />
          <b>{phase.k === 'reading' ? 'Leyendo el archivo…' : 'Buscando portadas en AniList…'}</b>
          {phase.k === 'fetching' && (
            <>
              <div className="bar" style={{ width: '100%' }}><div style={{ width: (phase.total ? (phase.done / phase.total) * 100 : 0) + '%' }} /></div>
              <span className="small muted">{phase.done} de {phase.total}. Con listas grandes puede tardar un par de minutos.</span>
            </>
          )}
        </div>
      )}

      {phase.k === 'review' && (() => {
        const counts = (['anime', 'manga'] as const).map((kind) => {
          const its = phase.items.filter((i) => i.kind === kind);
          return { kind, its, plan: planImport(state, its, mediaFor(phase, kind)) };
        }).filter((c) => c.its.length);
        const byStatus = Object.entries(phase.items.reduce<Record<string, number>>((a, i) => ((a[i.status] = (a[i.status] ?? 0) + 1), a), {}));
        return (
          <>
            <div className="card col" style={{ padding: 14, gap: 10 }}>
              <b style={{ fontSize: 15 }}>Resumen</b>
              {counts.map((c) => (
                <span key={c.kind} style={{ fontSize: 14 }}>
                  {c.kind === 'anime' ? 'Animes' : 'Mangas'}: <b>{c.plan.fresh.length} nuevos</b>{c.plan.existing.length ? ` · ${c.plan.existing.length} ya estaban (solo se completan datos)` : ''}
                </span>
              ))}
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                {byStatus.map(([s, n]) => <span key={s} className="tag plain">{STATUS_LABEL[s]} {n}</span>)}
              </div>
              <span className="small muted">Con nota de MAL: {phase.items.filter((i) => i.score > 0).length} · sin portada de AniList: {phase.missing}</span>
            </div>
            {phase.warning && <div className="note">{phase.warning}</div>}
            <button className="btn primary" onClick={() => doImport(phase)}>Importar</button>
            <button className="btn" onClick={() => setPhase({ k: 'idle' })}>Cancelar</button>
          </>
        );
      })()}

      {phase.k === 'done' && (
        <div className="card col" style={{ padding: 20, gap: 12, alignItems: 'center', textAlign: 'center' }}>
          <b style={{ fontSize: 17 }}>¡Listo!</b>
          <span className="muted">Se agregaron {phase.added} obras{phase.updated ? ` y se completaron ${phase.updated}` : ''}. Si tienes la cuenta conectada, se están subiendo a la nube.</span>
          <Link to="/lista" className="btn primary" style={{ alignSelf: 'stretch' }}>Ver mi lista</Link>
          <Link to="/ranking" className="btn" style={{ alignSelf: 'stretch' }}>Ver mi ranking</Link>
        </div>
      )}
    </div>
  );
}
