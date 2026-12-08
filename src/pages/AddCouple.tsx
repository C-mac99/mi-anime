import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { uid, useStore } from '../lib/store';
import { memberImage, memberName } from '../lib/couples';
import type { CoupleMember } from '../lib/types';
import { BackBar, Cover, Icon } from '../components/ui';
import { MemberPicker } from '../components/MemberPicker';

export default function AddCouple() {
  const { state, update } = useStore();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const pre = state.characters.find((c) => c.id === params.get('a'));
  const [a, setA] = useState<CoupleMember | null>(pre ? { characterId: pre.id, anilistId: pre.anilistId, name: pre.name } : null);
  const [b, setB] = useState<CoupleMember | null>(null);
  const [origin, setOrigin] = useState(pre?.origin ?? '');
  const [picking, setPicking] = useState<'a' | 'b' | null>(null);

  const slot = (m: CoupleMember | null, which: 'a' | 'b') => (
    <button className="card col" onClick={() => setPicking(which)} style={{ flex: 1, border: 0, padding: 10, gap: 6, alignItems: 'center' }}>
      {m ? <Cover src={memberImage(state, m)} name={memberName(state, m)} w="100%" h={190} radius={14} fontSize={24} />
        : <div className="cover" style={{ width: '100%', height: 190, borderRadius: 14, border: '1.5px dashed var(--track)', background: 'transparent', color: 'var(--mute)' }}><Icon name="plus" size={26} /></div>}
      <b style={{ fontSize: 14 }}>{m ? memberName(state, m) : 'Elegir'}</b>
    </button>
  );

  return (
    <div className="page sub">
      <BackBar title="Armar pareja" />
      <div className="row" style={{ gap: 10, alignItems: 'stretch', position: 'relative' }}>
        {slot(a, 'a')}
        {slot(b, 'b')}
        <span style={{ position: 'absolute', left: '50%', top: 92, transform: 'translateX(-50%)', width: 40, height: 40, borderRadius: 99, background: 'var(--hero)', color: '#fff', fontSize: 18, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'var(--shUp)' }}>×</span>
      </div>
      <label className="lbl">De qué obra son<input className="field" value={origin} onChange={(e) => setOrigin(e.target.value)} placeholder="Ej. Steins;Gate" /></label>
      <button className="btn primary" disabled={!a || !b} onClick={() => {
        const id = uid();
        update((s) => ({ ...s, couples: [...(s.couples ?? []), { id, a: a!, b: b!, origin: origin.trim(), scores: {}, plus: [], addedAt: Date.now() }] }));
        nav(`/pareja/${id}`, { replace: true });
      }}>Guardar y calificar</button>
      {picking && <MemberPicker onClose={() => setPicking(null)} onPick={(m, o) => { (picking === 'a' ? setA : setB)(m); if (!origin && o) setOrigin(o); setPicking(null); }} />}
    </div>
  );
}
