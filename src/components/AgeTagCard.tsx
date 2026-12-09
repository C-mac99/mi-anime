import { useState } from 'react';
import { AGE_TAGS, isMinorTag } from '../lib/store';

/** Etiqueta de tipo (Waifu, Milf, Loli u otra). Solo Loli cambia algo: va a la fila de menores, fuera del ranking. */
export function AgeTagCard({ value, onChange }: { value?: string; onChange: (t: string | undefined) => void }) {
  const custom = !!value && !AGE_TAGS.some((t) => t.toLowerCase() === value.trim().toLowerCase());
  const [writing, setWriting] = useState(custom);
  return (
    <div className="card col" style={{ padding: '12px 14px', gap: 8 }}>
      <span style={{ fontSize: 14, fontWeight: 700 }}>Tipo</span>
      <div className="chips">
        {AGE_TAGS.map((t) => (
          <button key={t} className={'chip' + (value?.trim().toLowerCase() === t.toLowerCase() ? ' on' : '')} onClick={() => { setWriting(false); onChange(value?.trim().toLowerCase() === t.toLowerCase() ? undefined : t); }}>{t}</button>
        ))}
        <button className={'chip' + (writing || custom ? ' on' : '')} onClick={() => { setWriting(true); if (!custom) onChange(undefined); }}>Otra…</button>
      </div>
      {(writing || custom) && <input className="field" aria-label="Otro tipo" placeholder="Escribe el tipo" value={custom ? value : ''} onChange={(e) => onChange(e.target.value || undefined)} />}
      <span className="small muted">{isMinorTag(value) ? 'Va en la fila de Menores, aparte y fuera del ranking, aunque pase de 100.' : 'Es solo una etiqueta: no cambia su puesto. Loli la saca del ranking.'}</span>
    </div>
  );
}
