import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { dropPrefs, getCollection, rankCollection, useStore } from '../lib/store';
import { coupleName, memberImage, memberName } from '../lib/couples';
import { plusLabels } from '../lib/defaults';
import type { Couple, CoupleMember } from '../lib/types';
import { BackBar, Cover, Empty, Icon } from '../components/ui';
import { RatingEditor, ScoreHero } from '../components/RatingEditor';
import { RankHistory } from '../components/RankHistory';
import { MemberPicker } from '../components/MemberPicker';

export default function CoupleDetail() {
  const { id = '' } = useParams();
  const { state, update } = useStore();
  const nav = useNavigate();
  const [picking, setPicking] = useState<'a' | 'b' | null>(null);
  const c = state.couples?.find((x) => x.id === id);
  if (!c) return <div className="page sub"><BackBar title="" /><Empty title="Pareja no encontrada" /></div>;

  const crit = state.criteria.pareja;
  const rank = rankCollection(state, getCollection(state, 'pareja')!).ranked.find((r) => r.item.id === c.id)?.pos;
  const set = (patch: Partial<Couple>) => update((s) => ({ ...s, couples: (s.couples ?? []).map((x) => (x.id === c.id ? { ...x, ...patch } : x)) }));
  const member = (m: CoupleMember, which: 'a' | 'b') => (
    <div className="col" style={{ flex: 1, gap: 6, alignItems: 'center' }}>
      {m.characterId
        ? <Link to={`/personaje/${m.characterId}`} style={{ width: '100%' }}><Cover src={memberImage(state, m)} name={memberName(state, m)} w="100%" h={170} radius={14} fontSize={22} /></Link>
        : <Cover src={memberImage(state, m)} name={memberName(state, m)} w="100%" h={170} radius={14} fontSize={22} />}
      <b style={{ fontSize: 14, textAlign: 'center' }}>{memberName(state, m)}</b>
      <button className="link" style={{ padding: 0, fontSize: 12 }} onClick={() => setPicking(which)}>Cambiar</button>
    </div>
  );

  return (
    <div className="page sub">
      <BackBar title="Pareja" />
      <div className="row" style={{ gap: 10, alignItems: 'flex-start', position: 'relative' }}>
        {member(c.a, 'a')}
        {member(c.b, 'b')}
        <span style={{ position: 'absolute', left: '50%', top: 66, transform: 'translateX(-50%)', width: 40, height: 40, borderRadius: 99, background: 'var(--hero)', color: '#fff', fontSize: 18, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'var(--shUp)' }}>×</span>
      </div>
      <input className="field" aria-label="Obra" placeholder="De qué obra son" value={c.origin} onChange={(e) => set({ origin: e.target.value })} />
      {plusLabels(crit, c.plus).length > 0 && <div className="row" style={{ gap: 6 }}>{plusLabels(crit, c.plus).map((t) => <span key={t} className="tag beauty">{t}</span>)}</div>}
      <ScoreHero criteria={crit} item={c} plusMult={state.settings.plusMult} rank={rank} />
      <Link to={`/comparar?col=pareja&ids=${c.id}&pick=1`} className="btn small"><Icon name="rank" size={16} />Comparar con…</Link>
      <RankHistory colKey="pareja" id={c.id} />
      <RatingEditor criteria={crit} item={c} overMax={state.settings.overMax} underMin={state.settings.underMin} plusMult={state.settings.plusMult} objLabel="La relación" onChange={(scores, plus) => set({ scores, plus })} />
      <button className="btn danger" onClick={() => {
        if (!confirm(`¿Borrar la pareja ${coupleName(state, c)}?`)) return;
        update((s) => dropPrefs({ ...s, couples: (s.couples ?? []).filter((x) => x.id !== c.id) }, c.id));
        nav(-1);
      }}><Icon name="trash" size={18} />Borrar pareja</button>
      {picking && <MemberPicker onClose={() => setPicking(null)} onPick={(m) => { set({ [picking]: m } as Partial<Couple>); setPicking(null); }} />}
    </div>
  );
}
