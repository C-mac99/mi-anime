import { useEffect } from 'react';
import { allCollectionKeys, defaultOpts, getCollection, rankCollection, useStore } from '../lib/store';
import { obraItems } from '../lib/franchise';
import { dayKey, recordSnapshot } from '../lib/history';

/** Guarda la foto del día de cada ranking (orden general con sobrepuntuación) cuando algo cambia. */
export function HistoryRecorder() {
  const { state, ready, update } = useStore();
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      const day = dayKey(new Date());
      const changes: Record<string, ReturnType<typeof recordSnapshot>> = {};
      for (const key of allCollectionKeys(state)) {
        const col = getCollection(state, key);
        if (!col) continue;
        const record = (k: string, order: string[]) => {
          const before = state.history?.[k] ?? [];
          const after = recordSnapshot(before, day, order);
          if (after !== before) changes[k] = after;
        };
        record(key, rankCollection(state, col).ranked.map((r) => r.item.id));
        if ((key === 'anime' || key === 'manga') && state.franchises?.some((f) => f.kind === key)) {
          const opts = defaultOpts(state);
          record(key + ':obra', rankCollection(state, { ...col, key: key + ':obra', items: obraItems(state, key, opts) }, opts).ranked.map((r) => r.item.id));
        }
      }
      if (Object.keys(changes).length) update((s) => ({ ...s, history: { ...(s.history ?? {}), ...changes } }));
    }, 2500);
    return () => clearTimeout(t);
  }, [state, ready, update]);
  return null;
}
