import { useState } from 'react';
import { Link } from 'react-router-dom';
import { searchCharactersBatch, type CharacterCandidate } from '../lib/anilist';
import { applyWaifuImport, countUnknownImported, pickCharacter, removeUnknownImported, tierRule, waifusToImport } from '../lib/importWaifus';
import { useStore } from '../lib/store';
import { Icon } from './ui';

type Phase =
  | { k: 'idle' }
  | { k: 'searching'; done: number; total: number }
  | { k: 'review'; matches: (CharacterCandidate | null)[]; warning?: string }
  | { k: 'done'; total: number; withPhoto: number };

/** Carga la tier list anterior de waifus (transcrita de TierMaker) buscando cada personaje en AniList. */
export function WaifuListImport() {
  const { state, update } = useStore();
  const [phase, setPhase] = useState<Phase>({ k: 'idle' });
  const rows = waifusToImport();
  const unknown = countUnknownImported(state);

  const search = async () => {
    setPhase({ k: 'searching', done: 0, total: rows.length });
    let results: CharacterCandidate[][] = [];
    let warning: string | undefined;
    try {
      results = await searchCharactersBatch(rows.map((r) => r[1]), { onProgress: (done, total) => setPhase({ k: 'searching', done, total }) });
    } catch {
      warning = 'AniList no respondió para todas. Las que faltaron se agregan sin foto; puedes ponérsela después.';
    }
    const matches = rows.map((r, i) => (results[i] ? pickCharacter(r[1], r[2], results[i]) : null));
    setPhase({ k: 'review', matches, warning });
  };

  const doImport = (matches: (CharacterCandidate | null)[]) => {
    update((s) => applyWaifuImport(s, rows, matches, Date.now()));
    setPhase({ k: 'done', total: rows.length, withPhoto: matches.filter(Boolean).length });
  };

  if (phase.k === 'idle') {
    return (
      <div className="col" style={{ gap: 12 }}>
      {unknown > 0 && (
        <div className="card col" style={{ padding: 14, gap: 10 }}>
          <b style={{ fontSize: 14 }}>Quitar las de "Sepa judas"</b>
          <span className="small muted">Ya tienes {unknown} personajes de "Sepa judas" cargados y sin calificar. Las que ya calificaste se conservan.</span>
          <button className="btn danger" onClick={() => confirm(`¿Quitar ${unknown} personajes de "Sepa judas"?`) && update(removeUnknownImported)}>Quitar {unknown}</button>
        </div>
      )}
      <div className="card col" style={{ padding: 14, gap: 10 }}>
        <b style={{ fontSize: 14 }}>Tu tier list anterior de waifus</b>
        <span className="small muted">{rows.length} personajes leídos de tu imagen de TierMaker. Se buscan en AniList para traer su foto y entran con una nota rápida según su tier (LA WAIFU = 10, Top 5 = 9.8 … ). Las de los tiers de diseño llevan Plus en Diseño. Las de "Sepa judas" no se cargan.</span>
        <button className="btn primary" onClick={search}><Icon name="heart" size={18} />Buscar y revisar</button>
      </div>
      </div>
    );
  }
  if (phase.k === 'searching') {
    return (
      <div className="card col" style={{ padding: 20, gap: 12, alignItems: 'center', textAlign: 'center' }}>
        <div className="spinner" />
        <b>Buscando a tus waifus en AniList…</b>
        <div className="bar" style={{ width: '100%' }}><div style={{ width: (phase.done / phase.total) * 100 + '%' }} /></div>
        <span className="small muted">{phase.done} de {phase.total}. Puede tardar unos minutos; deja la app abierta.</span>
      </div>
    );
  }
  if (phase.k === 'review') {
    const missing = rows.filter((_, i) => !phase.matches[i]);
    return (
      <div className="col" style={{ gap: 12 }}>
        <div className="card col" style={{ padding: 14, gap: 8 }}>
          <b style={{ fontSize: 15 }}>Resumen</b>
          <span style={{ fontSize: 14 }}>Con foto de AniList: <b>{rows.length - missing.length}</b> · sin coincidencia: <b>{missing.length}</b></span>
          <span className="small muted">Las que ya tengas en la app no se duplican: solo reciben la nota rápida y la etiqueta si les faltan.</span>
          {phase.warning && <div className="note">{phase.warning}</div>}
          {missing.length > 0 && (
            <details>
              <summary className="small" style={{ cursor: 'pointer', fontWeight: 700 }}>Ver las que entrarán sin foto</summary>
              <ul className="small muted" style={{ margin: '8px 0 0', paddingLeft: 18 }}>
                {missing.map((r) => <li key={r[1] + r[2]}>{r[1]} ({r[2]}) · {r[0]}{tierRule(r[0]).quick ? ` · ${tierRule(r[0]).quick}` : ''}</li>)}
              </ul>
            </details>
          )}
        </div>
        <button className="btn primary" onClick={() => doImport(phase.matches)}>Importar {rows.length} personajes</button>
        <button className="btn" onClick={() => setPhase({ k: 'idle' })}>Cancelar</button>
      </div>
    );
  }
  return (
    <div className="card col" style={{ padding: 20, gap: 12, alignItems: 'center', textAlign: 'center' }}>
      <b style={{ fontSize: 17 }}>¡Listo!</b>
      <span className="muted">Se cargaron {phase.total} personajes ({phase.withPhoto} con foto). A las que no tengan foto puedes ponérsela tocando su imagen.</span>
      <Link to="/waifus" className="btn primary" style={{ alignSelf: 'stretch' }}>Ver mis waifus</Link>
      <Link to="/ranking?col=waifu&vista=tiers" className="btn" style={{ alignSelf: 'stretch' }}>Ver la tier list</Link>
    </div>
  );
}
