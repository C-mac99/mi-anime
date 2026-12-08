import { Link } from 'react-router-dom';
import { getCollection, rankCollection, useStore } from '../lib/store';
import { Cover, Icon } from '../components/ui';

export default function CustomLists() {
  const { state } = useStore();
  const fixed = [
    { key: 'anime', name: 'Animes', href: '/ranking?col=anime&vista=tiers' },
    { key: 'manga', name: 'Mangas', href: '/ranking?col=manga&vista=tiers' },
    { key: 'waifu', name: 'Waifus', href: '/ranking?col=waifu&vista=tiers' },
    { key: 'pareja', name: 'Parejas', href: '/ranking?col=pareja&vista=tiers' },
  ];
  const rows = [
    ...fixed.map((f) => ({ ...f, fixed: true })),
    ...state.lists.map((l) => ({ key: 'list:' + l.id, name: l.name, href: `/tiers/${l.id}`, fixed: false })),
  ];

  return (
    <div className="page">
      <div className="head">
        <div>
          <h1>Tier lists</h1>
          <p>Cada lista tiene sus propios criterios y pesos</p>
        </div>
      </div>
      {rows.map((r) => {
        const col = getCollection(state, r.key)!;
        const top = rankCollection(state, col).ranked.slice(0, 3);
        return (
          <Link key={r.key} to={r.href} className="card row" style={{ padding: 14, gap: 14 }}>
            <div className="row" style={{ gap: 0, flex: 'none', minWidth: 64 }}>
              {top.length ? top.map((t, i) => (
                <div key={t.item.id} style={{ marginLeft: i ? -12 : 0, border: '2px solid var(--card)', borderRadius: 12 }}>
                  <Cover src={t.item.image} name={t.item.name} w={34} h={46} radius={10} fontSize={10} />
                </div>
              )) : <div className="cover" style={{ width: 34, height: 46, borderRadius: 10 }}><Icon name="tiers" size={16} /></div>}
            </div>
            <div className="grow col" style={{ gap: 4 }}>
              <div className="row" style={{ gap: 6 }}>
                <span style={{ fontSize: 15, fontWeight: 700 }}>{r.name}</span>
                {r.fixed && <span className="tag" style={{ fontSize: 10 }}>Principal</span>}
              </div>
              <span className="small muted">{col.criteria.length} criterios · {col.items.length} elementos</span>
            </div>
            <Icon name="next" size={18} />
          </Link>
        );
      })}
      <Link to="/tiers/nueva" className="btn" style={{ border: '1.5px dashed var(--track)', background: 'transparent', boxShadow: 'none', height: 56 }}>
        <Icon name="plus" size={18} />Nueva tier list
      </Link>
    </div>
  );
}
