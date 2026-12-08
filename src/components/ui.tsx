import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { initials, paletteFor, tierInk, tierOf, tierLabel } from '../lib/defaults';

const PATHS: Record<string, string> = {
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z',
  list: 'M4 6h16M4 12h16M4 18h10',
  rank: 'M6 20V10M12 20V4M18 20v-7',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  tiers: 'M5 5h14v3H5zM5 10.5h14v3H5zM5 16h14v3H5z',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5',
  sliders: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
  close: 'M6 6l12 12M18 6L6 18',
  upload: 'M12 16V4M7 9l5-5 5 5M5 20h14',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  download: 'M12 4v12M7 11l5 5 5-5M5 20h14',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
};

export function Icon({ name, size = 20, fill = false }: { name: keyof typeof PATHS | string; size?: number; fill?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

export function Cover({ src, src2, pair, name, w, h, radius = 12, fontSize = 14 }: { src?: string; src2?: string; pair?: boolean; name: string; w: number | string; h: number; radius?: number; fontSize?: number }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);
  if (pair) {
    const [n1, n2 = ''] = name.split(' × ');
    return (
      <div className="cover" style={{ width: w, height: h, borderRadius: radius, gap: 1, background: 'var(--track)' }}>
        <div style={{ flex: 1, height: '100%', overflow: 'hidden' }}><Cover src={src} name={n1} w="100%" h={h} radius={0} fontSize={fontSize * 0.8} /></div>
        <div style={{ flex: 1, height: '100%', overflow: 'hidden' }}><Cover src={src2} name={n2 || n1} w="100%" h={h} radius={0} fontSize={fontSize * 0.8} /></div>
      </div>
    );
  }
  return (
    <div className="cover" style={{ width: w, height: h, borderRadius: radius, background: paletteFor(name), fontSize }}>
      {src && !broken ? <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} /> : initials(name)}
    </div>
  );
}

export function BackBar({ title, right }: { title: string; right?: ReactNode }) {
  const nav = useNavigate();
  return (
    <div className="topbar">
      <button className="icon-btn" aria-label="Volver" onClick={() => (history.length > 1 ? nav(-1) : nav('/'))}><Icon name="back" /></button>
      <span className="title">{title}</span>
      {right ?? <span style={{ width: 44 }} />}
    </div>
  );
}

export function Seg<T extends string>({ value, options, onChange, compact }: { value: T; options: [T, string][]; onChange: (v: T) => void; compact?: boolean }) {
  return (
    <div className={'seg' + (compact ? ' compact' : '')} role="tablist">
      {options.map(([v, label]) => (
        <button key={v} role="tab" aria-selected={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{label}</button>
      ))}
    </div>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button className={'switch' + (on ? ' on' : '')} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}><span /></button>;
}

export function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        {children}
      </div>
    </div>
  );
}

export function TierPill({ score, pos }: { score: number; pos?: number }) {
  const t = tierOf(score, pos);
  return <span className="tier-pill" style={{ background: t.color, color: tierInk(t), boxShadow: t.letter === 'EX+' ? '0 0 0 1px #E8B931' : undefined }}>{tierLabel(score, pos)}</span>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><b>{title}</b>{children}</div>;
}

export function useToast(): [ReactNode, (msg: string) => void] {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 2200);
    return () => clearTimeout(t);
  }, [msg]);
  return [msg ? <div className="toast" role="status">{msg}</div> : null, setMsg];
}

/** Juego / franquicia de un elemento en listas con grupos (p. ej. Gachas). */
export function GroupField({ groups, value, onChange }: { groups: string[]; value: string; onChange: (g: string) => void }) {
  return (
    <div className="lbl">Juego / franquicia
      <input className="field" aria-label="Juego / franquicia" list="group-options" value={value} placeholder="Ej. Genshin Impact" onChange={(e) => onChange(e.target.value)} />
      <datalist id="group-options">{groups.map((g) => <option key={g} value={g} />)}</datalist>
      <div className="chips">{groups.map((g) => <button type="button" key={g} className={'chip' + (value === g ? ' on' : '')} onClick={() => onChange(g)}>{g}</button>)}</div>
    </div>
  );
}
