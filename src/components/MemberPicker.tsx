import { useEffect, useState } from 'react';
import { searchCharacters, type CharacterResult } from '../lib/anilist';
import { useStore } from '../lib/store';
import type { CoupleMember } from '../lib/types';
import { Cover, Icon, Seg, Sheet } from './ui';

/** Elegir integrante de una pareja: de tus waifus, de AniList o un nombre libre. */
export function MemberPicker({ onPick, onClose }: { onPick: (m: CoupleMember, origin?: string) => void; onClose: () => void }) {
  const { state } = useStore();
  const [tab, setTab] = useState<'mias' | 'anilist' | 'libre'>('mias');
  const [q, setQ] = useState('');
  const [results, setResults] = useState<CharacterResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (tab !== 'anilist' || q.trim().length < 2) { setResults([]); return; }
    const t = setTimeout(() => {
      setLoading(true); setError('');
      searchCharacters(q.trim()).then(setResults).catch((e) => setError(e.message)).finally(() => setLoading(false));
    }, 450);
    return () => clearTimeout(t);
  }, [q, tab]);

  const mine = state.characters.filter((c) => !q || c.name.toLowerCase().includes(q.toLowerCase())).slice(0, 50);
  const row = (key: string | number, name: string, sub: string | undefined, image: string | undefined, pick: () => void) => (
    <button key={key} className="row" onClick={pick} style={{ border: 0, background: 'var(--soft)', borderRadius: 14, padding: 8, gap: 10, textAlign: 'left' }}>
      <Cover src={image} name={name} w={36} h={50} radius={8} fontSize={11} />
      <span className="grow col" style={{ gap: 2 }}><b style={{ fontSize: 14 }}>{name}</b>{sub && <span className="small muted ellipsis">{sub}</span>}</span>
    </button>
  );

  return (
    <Sheet onClose={onClose}>
      <span style={{ fontSize: 17, fontWeight: 800 }}>Elegir personaje</span>
      <Seg compact value={tab} onChange={setTab} options={[['mias', 'Mis waifus'], ['anilist', 'AniList'], ['libre', 'Nombre libre']]} />
      {tab !== 'libre' && (
        <div className="search"><Icon name="search" size={18} /><input autoFocus aria-label="Buscar" placeholder={tab === 'mias' ? 'Buscar en tus waifus' : 'Ej. Rintarou Okabe'} value={q} onChange={(e) => setQ(e.target.value)} />{loading && <div className="spinner" />}</div>
      )}
      {error && <div className="note">{error}</div>}
      <div className="col" style={{ gap: 6 }}>
        {tab === 'mias' && mine.map((c) => row(c.id, c.name, c.origin, c.customImage || c.image, () => onPick({ characterId: c.id, anilistId: c.anilistId, name: c.name }, c.origin)))}
        {tab === 'anilist' && results.map((r) => row(r.id, r.name, r.origin, r.image, () => onPick({ anilistId: r.id, name: r.name, image: r.image }, r.origin)))}
        {tab === 'libre' && <FreeName onPick={(name) => onPick({ name })} />}
      </div>
    </Sheet>
  );
}

function FreeName({ onPick }: { onPick: (name: string) => void }) {
  const [name, setName] = useState('');
  return (
    <form className="col" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onPick(name.trim()); }}>
      <input className="field" autoFocus placeholder="Nombre del personaje" value={name} onChange={(e) => setName(e.target.value)} />
      <button className="btn primary" disabled={!name.trim()}>Usar este nombre</button>
    </form>
  );
}
