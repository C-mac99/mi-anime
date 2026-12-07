import { useEffect, useState } from 'react';
import { useSync } from '../lib/SyncProvider';
import { Icon, Sheet } from './ui';

function ago(ts?: number) {
  if (!ts) return '';
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 10) return 'ahora mismo';
  if (s < 60) return `hace ${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  return `hace ${Math.round(m / 60)} h`;
}

export function AccountCard() {
  const sync = useSync();
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [askOut, setAskOut] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 15000); return () => clearInterval(t); }, []);

  if (sync.status === 'off') {
    return (
      <div className="card col" style={{ padding: 14, gap: 12 }}>
        <div className="col" style={{ gap: 2 }}>
          <b style={{ fontSize: 14 }}>Sincronizar en la nube</b>
          <span className="small muted">Escribe tu clave personal para tener tus datos en todos tus dispositivos. Lo que ya tienes aquí se sube solo.</span>
        </div>
        {sync.error && <div className="note">Tu sesión se cerró ({sync.error}). Vuelve a escribir tu clave; tus datos siguen aquí.</div>}
        <form className="col" style={{ gap: 10 }} onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true); setErr('');
          try { await sync.signIn(pw); setPw(''); } catch (x) { setErr(x instanceof Error ? x.message : 'No se pudo conectar'); } finally { setBusy(false); }
        }}>
          <input className="field" type="password" autoComplete="current-password" aria-label="Clave personal" placeholder="Clave personal" value={pw} onChange={(e) => setPw(e.target.value)} />
          {err && <span className="small" style={{ color: 'var(--acc)', fontWeight: 600 }}>{err}</span>}
          <button className="btn primary" disabled={!pw || busy}>{busy ? 'Conectando…' : 'Conectar'}</button>
        </form>
      </div>
    );
  }

  const line =
    sync.status === 'syncing' ? 'Sincronizando…'
    : sync.status === 'ok' ? `Sincronizado ${ago(sync.lastSync)}`
    : sync.status === 'offline' ? `Sin conexión${sync.pending ? ` · ${sync.pending} cambio${sync.pending > 1 ? 's' : ''} pendiente${sync.pending > 1 ? 's' : ''}` : ''}`
    : `Error: ${sync.error ?? 'desconocido'}`;
  const dot = sync.status === 'ok' ? '#3FA45B' : sync.status === 'syncing' ? 'var(--mute)' : 'var(--acc)';

  return (
    <div className="card col" style={{ padding: 14, gap: 12 }}>
      <div className="row" style={{ gap: 10 }}>
        <span style={{ width: 10, height: 10, borderRadius: 99, background: dot, flex: 'none' }} />
        <div className="grow col" style={{ gap: 2 }}>
          <b style={{ fontSize: 14 }}>Conectado a la nube</b>
          <span className="small muted">{line}</span>
        </div>
      </div>
      <div className="grid2">
        <button className="btn small" disabled={sync.status === 'syncing'} onClick={() => sync.syncNow()}><Icon name="rank" size={16} />Sincronizar</button>
        <button className="btn small" onClick={() => setAskOut(true)}>Cerrar sesión</button>
      </div>
      {askOut && (
        <Sheet onClose={() => setAskOut(false)}>
          <span style={{ fontSize: 17, fontWeight: 800 }}>Cerrar sesión</span>
          <p className="small muted" style={{ margin: 0 }}>Tus datos siguen en la nube. ¿Qué hacemos con la copia de este dispositivo?</p>
          <button className="btn" onClick={async () => { await sync.signOut(false); setAskOut(false); }}>Conservarlos aquí</button>
          <button className="btn danger" onClick={async () => { await sync.signOut(true); setAskOut(false); }}>Borrarlos de este dispositivo</button>
        </Sheet>
      )}
    </div>
  );
}
