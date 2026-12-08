import { useState } from 'react';
import { fetchRelations } from '../lib/anilist';
import { applyFranchiseGroups, groupByRelations } from '../lib/franchise';
import { useStore } from '../lib/store';
import type { EntryKind } from '../lib/types';

/** Agrupa automáticamente las obras de tu lista en franquicias usando las relaciones de AniList. */
export function FranchiseGrouper({ kind }: { kind: EntryKind }) {
  const { state, update } = useStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const count = (state.franchises ?? []).filter((f) => f.kind === kind).length;

  const run = async () => {
    setBusy('Consultando AniList…'); setMsg('');
    try {
      const entries = state.entries.filter((e) => e.kind === kind && e.anilistId);
      const rel = await fetchRelations(entries.map((e) => e.anilistId!), kind === 'anime' ? 'ANIME' : 'MANGA', { onProgress: (d, t) => setBusy(`Consultando AniList… ${d} de ${t}`) });
      const groups = groupByRelations(entries, rel);
      let created = 0;
      update((s) => { const before = (s.franchises ?? []).length; const next = applyFranchiseGroups(s, groups); created = (next.franchises ?? []).length - before; return next; });
      setMsg(created ? `Listo: ${created === 1 ? 'se creó 1 franquicia' : `se crearon ${created} franquicias`}.` : 'No encontré obras nuevas para agrupar.');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'No se pudo consultar AniList');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="card col" style={{ padding: 12, gap: 8 }}>
      <span className="small muted">{count ? `${count} franquicias. ` : ''}Cada franquicia ocupa un puesto con el promedio de sus partes. Las partes que "carrean" pesan ×{state.settings.plusMult}.</span>
      <button className="btn small" disabled={!!busy} onClick={run}>{busy ?? (count ? 'Buscar más franquicias en AniList' : 'Agrupar franquicias con AniList')}</button>
      {msg && <span className="small" style={{ fontWeight: 600 }}>{msg}</span>}
    </div>
  );
}
