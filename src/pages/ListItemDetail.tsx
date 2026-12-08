import { Link, useNavigate, useParams } from 'react-router-dom';
import { dropPrefs, getCollection, patchListItem, rankCollection, useStore } from '../lib/store';
import { pickImage } from '../lib/image';
import { BackBar, Cover, Empty, GroupField, Icon } from '../components/ui';
import { RatingEditor, ScoreHero } from '../components/RatingEditor';
import { RankHistory } from '../components/RankHistory';

export default function ListItemDetail() {
  const { id = '', itemId = '' } = useParams();
  const { state, update } = useStore();
  const nav = useNavigate();
  const list = state.lists.find((l) => l.id === id);
  const item = list?.items.find((i) => i.id === itemId);
  if (!list || !item) return <div className="page sub"><BackBar title="" /><Empty title="No encontrado" /></div>;

  const rank = rankCollection(state, getCollection(state, 'list:' + list.id)!).ranked.find((r) => r.item.id === item.id)?.pos;
  const set = (p: Parameters<typeof patchListItem>[3]) => update((s) => patchListItem(s, list.id, item.id, p));

  return (
    <div className="page sub">
      <BackBar title={list.name} />
      <div className="row" style={{ gap: 14, alignItems: 'stretch' }}>
        <button style={{ border: 0, padding: 0, background: 'none', borderRadius: 16 }} aria-label="Cambiar imagen" onClick={async () => { const img = await pickImage(); if (img) set({ customImage: img }); }}>
          <Cover src={item.customImage || item.image} name={item.name} w={96} h={134} radius={16} fontSize={20} />
        </button>
        <div className="grow col" style={{ gap: 6, justifyContent: 'center' }}>
          <input className="field" aria-label="Nombre" style={{ fontSize: 18, fontWeight: 800, height: 44 }} value={item.name} onChange={(e) => set({ name: e.target.value })} />
          <input className="field" aria-label="Detalle" style={{ height: 40, fontSize: 13 }} placeholder="Detalle (opcional)" value={item.subtitle ?? ''} onChange={(e) => set({ subtitle: e.target.value || undefined })} />
          <span className="small muted">Toca la imagen para cambiarla</span>
        </div>
      </div>
      {list.items.some((i) => i.group) && <GroupField groups={[...new Set(list.items.map((i) => i.group).filter(Boolean) as string[])]} value={item.group ?? ''} onChange={(g) => set({ group: g || undefined })} />}
      <ScoreHero criteria={list.criteria} item={item} plusMult={state.settings.plusMult} rank={rank} />
      <Link to={`/comparar?col=${encodeURIComponent('list:' + list.id)}&ids=${item.id}&pick=1`} className="btn small"><Icon name="rank" size={16} />Comparar con…</Link>
      <RankHistory colKey={"list:" + list.id} id={item.id} />
      <RatingEditor criteria={list.criteria} item={item} overMax={state.settings.overMax} underMin={state.settings.underMin} plusMult={state.settings.plusMult} onChange={(scores, plus) => set({ scores, plus })} />
      <button className="btn danger" onClick={() => {
        if (!confirm(`¿Quitar ${item.name} de la lista?`)) return;
        update((s) => dropPrefs({ ...s, lists: s.lists.map((l) => (l.id === list.id ? { ...l, items: l.items.filter((i) => i.id !== item.id) } : l)) }, item.id));
        nav(-1);
      }}><Icon name="trash" size={18} />Quitar de la lista</button>
    </div>
  );
}
