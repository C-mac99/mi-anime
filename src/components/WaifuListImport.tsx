import { useState } from 'react';
import { Link } from 'react-router-dom';
import { searchCharactersBatch, type CharacterCandidate } from '../lib/anilist';
import type { AppState } from '../lib/types';
import { applyWaifuImport, countUnknownImported, fillMissingPhotos, mergeImportedDuplicates, pickCharacter, removeUnknownImported, tierRule, waifusToImport } from '../lib/importWaifus';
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
    const { results, error, stats } = await searchCharactersBatch(rows.map((r) => r[1]), { onProgress: (done, total) => setPhase({ k: 'searching', done, total }) });
    const warning = error ? `Algunas búsquedas fallaron (${error}; consultas bien: ${stats.ok}, con error: ${stats.failed}). Las que faltaron se agregan sin foto; luego puedes reintentar con "Buscar fotos que faltan".` : undefined;
    const matches = rows.map((r, i) => (results[i] ? pickCharacter(r[1], r[2], results[i]) : null));
    setPhase({ k: 'review', matches, warning });
  };

  const doImport = (matches: (CharacterCandidate | null)[]) => {
    update((s) => mergeImportedDuplicates(applyWaifuImport(s, rows, matches, Date.now())).state);
    setPhase({ k: 'done', total: rows.length, withPhoto: matches.filter(Boolean).length });
  };

  if (phase.k === 'idle') {
    return (
      <div className="col" style={{ gap: 12 }}>
      <RepairCard />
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
        <span className="small muted">{phase.done} de {phase.total}. Va despacio a propósito para que AniList no la bloquee: unos {Math.max(1, Math.ceil(((phase.total - phase.done) / 5) * 2.2 / 60))} min. Deja la app abierta y la pantalla encendida.</span>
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

/** Repara una importación anterior: une duplicados y busca las fotos que faltan. */
function RepairCard() {
  const { state, update } = useStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const dupes = mergeImportedDuplicates(state).merged;
  const noPhoto = state.characters.filter((c) => c.tags?.some((t) => t.startsWith('Lista anterior')) && !c.image && !c.customImage);
  if (!dupes && !noPhoto.length && !msg) return null;

  const findPhotos = async () => {
    setBusy('Buscando fotos…'); setMsg('');
    const { results, error, stats } = await searchCharactersBatch(noPhoto.map((c) => c.name), { onProgress: (d, t) => setBusy(`Buscando fotos… ${d} de ${t} (va despacio para que AniList no la bloquee; deja la pantalla encendida)`) });
    const found = new Map<string, CharacterCandidate>();
    noPhoto.forEach((c, i) => { const m = results[i] ? pickCharacter(c.name, c.origin, results[i]) : null; if (m) found.set(c.id, m); });
    update((s: AppState) => mergeImportedDuplicates(fillMissingPhotos(s, found)).state);
    setBusy(null);
    setMsg(`Se encontró foto para ${found.size} de ${noPhoto.length}. Consultas a AniList: ${stats.ok} bien, ${stats.failed} con error.` + (error ? ` Último error: ${error}` : ''));
  };

  return (
    <div className="card col" style={{ padding: 14, gap: 10 }}>
      <b style={{ fontSize: 14 }}>Reparar la importación</b>
      {dupes > 0 && (
        <>
          <span className="small muted">{dupes} personaje{dupes > 1 ? 's' : ''} importado{dupes > 1 ? 's' : ''} ya existía{dupes > 1 ? 'n' : ''} en tu app (por ejemplo Ais o Kurisu). Al unirlos se conserva el tuyo, con su foto y tus notas.</span>
          <button className="btn primary" disabled={!!busy} onClick={() => update((s: AppState) => mergeImportedDuplicates(s).state)}>Unir {dupes} duplicado{dupes > 1 ? 's' : ''}</button>
        </>
      )}
      {noPhoto.length > 0 && (
        <>
          <span className="small muted">{noPhoto.length} importados no tienen foto. Puedo volver a buscarlos en AniList.</span>
          <button className="btn" disabled={!!busy} onClick={findPhotos}>{busy ?? `Buscar fotos que faltan (${noPhoto.length})`}</button>
        </>
      )}
      {msg && <div className="note">{msg}</div>}
    </div>
  );
}
