import { Link } from 'react-router-dom';
import { couplesOf } from '../lib/couples';
import { getCollection, rankCollection, useStore } from '../lib/store';
import type { Character } from '../lib/types';
import { fmt } from '../lib/scoring';
import { Cover, TierPill } from './ui';

/** En la ficha de una waifu: sus parejas con su puntaje, y un acceso para armar una nueva. */
export function CouplesCard({ ch }: { ch: Character }) {
  const { state } = useStore();
  const mine = couplesOf(state, ch);
  const ranked = rankCollection(state, getCollection(state, 'pareja')!).ranked;
  const items = getCollection(state, 'pareja')!.items.filter((i) => mine.some((c) => c.id === i.id));
  return (
    <div className="card col" style={{ padding: 12, gap: 8 }}>
      <div className="row between"><b style={{ fontSize: 14 }}>Parejas</b><Link to={`/agregar-pareja?a=${ch.id}`} className="link" style={{ padding: 0 }}>+ Armar pareja</Link></div>
      {items.map((it) => {
        const r = ranked.find((x) => x.item.id === it.id);
        return (
          <Link key={it.id} to={it.href} className="row" style={{ gap: 10 }}>
            <Cover src={it.image} src2={it.image2} pair name={it.name} w={56} h={44} radius={8} fontSize={10} />
            <span className="grow ellipsis" style={{ fontSize: 13, fontWeight: 700 }}>{it.name}</span>
            {r && <TierPill score={r.score} pos={r.pos} />}
            <span style={{ fontSize: 14, fontWeight: 800 }}>{r ? fmt(r.score) : '—'}</span>
          </Link>
        );
      })}
      {!items.length && <span className="small muted">Todavía no está en ninguna pareja.</span>}
    </div>
  );
}
