import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { del, get, set } from 'idb-keyval';
import { api, RateLimitError } from './api';
import { initialState } from './defaults';
import type { SyncMeta } from './records';
import { useStore } from './store';
import { runSync, type SyncStatus } from './sync';

const TOKEN_KEY = 'mi-anime-token';
const META_KEY = 'mi-anime-sync';
const DEBOUNCE = 1500;
const INTERVAL = 60_000;

interface SyncCtx {
  status: SyncStatus;
  lastSync?: number;
  pending: number;
  error?: string;
  signIn: (password: string) => Promise<void>;
  signOut: (wipe: boolean) => Promise<void>;
  syncNow: () => Promise<void>;
}

const Ctx = createContext<SyncCtx | null>(null);
const freshMeta = (): SyncMeta => ({ cursor: 0, synced: {}, pending: {} });

export function SyncProvider({ children }: { children: ReactNode }) {
  const { state, ready, update, replaceAll } = useStore();
  const [token, setToken] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState<SyncStatus>('off');
  const [lastSync, setLastSync] = useState<number>();
  const [pending, setPending] = useState(0);
  const [error, setError] = useState<string>();

  const stateRef = useRef(state);
  stateRef.current = state;
  const metaRef = useRef<SyncMeta>(freshMeta());
  const running = useRef(false);
  const again = useRef(false);

  useEffect(() => {
    Promise.all([get(TOKEN_KEY), get(META_KEY)]).then(([t, m]) => {
      if (m) metaRef.current = m;
      if (t) { setToken(t); setStatus('syncing'); }
      setLoaded(true);
    }).catch(() => setLoaded(true));
  }, []);

  const sync = useCallback(async (tk: string | null = token) => {
    if (!tk || !ready) return;
    if (running.current) { again.current = true; return; }
    running.current = true;
    setStatus('syncing');
    try {
      do {
        again.current = false;
        const res = await runSync({
          api, token: tk, meta: metaRef.current, now: Date.now,
          getState: () => stateRef.current,
          update: (fn) => { const next = fn(stateRef.current); stateRef.current = next; update(() => next); },
        });
        metaRef.current = res.meta;
        await set(META_KEY, res.meta);
        setPending(res.pending);
        setError(res.error);
        setStatus(res.status);
        if (res.signedOut) { await del(TOKEN_KEY); setToken(null); break; }
        if (res.status === 'ok') setLastSync(Date.now());
        else break;
      } while (again.current);
    } finally {
      running.current = false;
    }
  }, [token, ready, update]);

  // Subir poco después de cada cambio.
  useEffect(() => {
    if (!token || !ready || !loaded) return;
    const t = setTimeout(() => sync(), DEBOUNCE);
    return () => clearTimeout(t);
  }, [state, token, ready, loaded, sync]);

  // Bajar al volver a la app y cada minuto mientras está visible.
  useEffect(() => {
    if (!token) return;
    const onVisible = () => { if (document.visibilityState === 'visible') sync(); };
    const onOnline = () => sync();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    const iv = setInterval(() => { if (document.visibilityState === 'visible') sync(); }, INTERVAL);
    return () => { document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('online', onOnline); clearInterval(iv); };
  }, [token, sync]);

  const signIn = useCallback(async (password: string) => {
    setError(undefined);
    try {
      const tk = await api.login(password);
      metaRef.current = freshMeta();
      await set(META_KEY, metaRef.current);
      await set(TOKEN_KEY, tk);
      setToken(tk);
      await sync(tk);
    } catch (e) {
      if (e instanceof RateLimitError) throw new Error('Demasiados intentos. Espera 15 minutos.');
      if (e instanceof TypeError) throw new Error('Sin conexión con el servidor. Revisa tu internet.');
      throw e;
    }
  }, [sync]);

  const signOut = useCallback(async (wipe: boolean) => {
    await del(TOKEN_KEY);
    await del(META_KEY);
    metaRef.current = freshMeta();
    setToken(null);
    setStatus('off');
    setPending(0);
    setError(undefined);
    if (wipe) replaceAll(initialState());
  }, [replaceAll]);

  const value = useMemo<SyncCtx>(() => ({
    status: token ? status : 'off', lastSync, pending, error, signIn, signOut, syncNow: () => sync(),
  }), [token, status, lastSync, pending, error, signIn, signOut, sync]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSync() {
  const c = useContext(Ctx);
  if (!c) throw new Error('SyncProvider missing');
  return c;
}
