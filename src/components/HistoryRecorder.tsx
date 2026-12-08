import { useEffect } from 'react';
import { allCollectionKeys, getCollection, rankCollection, useStore } from '../lib/store';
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
        const order = rankCollection(state, col).ranked.map((r) => r.item.id);
        const before = state.history?.[key] ?? [];
        const after = recordSnapshot(before, day, order);
        if (after !== before) changes[key] = after;
      }
      if (Object.keys(changes).length) update((s) => ({ ...s, history: { ...(s.history ?? {}), ...changes } }));
    }, 2500);
    return () => clearTimeout(t);
  }, [state, ready, update]);
  return null;
}
