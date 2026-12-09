import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { StoreProvider, useStore } from './lib/store';
import { SyncProvider } from './lib/SyncProvider';
import { Icon } from './components/ui';
import { HistoryRecorder } from './components/HistoryRecorder';
import Home from './pages/Home';
import ListPage from './pages/ListPage';
import AddEntry from './pages/AddEntry';
import EntryDetail from './pages/EntryDetail';
import RankingPage from './pages/RankingPage';
import Waifus from './pages/Waifus';
import AddCharacter from './pages/AddCharacter';
import CharacterDetail from './pages/CharacterDetail';
import Ties from './pages/Ties';
import CustomLists from './pages/CustomLists';
import ListEditor from './pages/ListEditor';
import ListDetail from './pages/ListDetail';
import AddListItem from './pages/AddListItem';
import ListItemDetail from './pages/ListItemDetail';
import Settings from './pages/Settings';
import ImportMal from './pages/ImportMal';
import Duels from './pages/Duels';
import Compare from './pages/Compare';
import FranchisePage from './pages/FranchisePage';
import AddCouple from './pages/AddCouple';
import CoupleDetail from './pages/CoupleDetail';
import Stats from './pages/Stats';
import Wrapped from './pages/Wrapped';
import RateSeries from './pages/RateSeries';

const TABS: [string, string, string][] = [
  ['/', 'Inicio', 'home'],
  ['/lista', 'Lista', 'list'],
  ['/ranking', 'Ranking', 'rank'],
  ['/waifus', 'Waifus', 'heart'],
  ['/tiers', 'Tiers', 'tiers'],
];
const TAB_PATHS = TABS.map((t) => t[0]);

function Shell() {
  const { ready } = useStore();
  const loc = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  if (!ready) return <div className="empty" style={{ minHeight: '100dvh', justifyContent: 'center' }}><div className="spinner" /></div>;
  return (
    <div className="app">
      <HistoryRecorder />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/lista" element={<ListPage />} />
        <Route path="/agregar/:kind" element={<AddEntry />} />
        <Route path="/obra/:id" element={<EntryDetail />} />
        <Route path="/ranking" element={<RankingPage />} />
        <Route path="/waifus" element={<Waifus />} />
        <Route path="/agregar-personaje" element={<AddCharacter />} />
        <Route path="/personaje/:id" element={<CharacterDetail />} />
        <Route path="/desempate" element={<Ties />} />
        <Route path="/tiers" element={<CustomLists />} />
        <Route path="/tiers/nueva" element={<ListEditor />} />
        <Route path="/tiers/:id" element={<ListDetail />} />
        <Route path="/tiers/:id/editar" element={<ListEditor />} />
        <Route path="/tiers/:id/agregar" element={<AddListItem />} />
        <Route path="/tiers/:id/item/:itemId" element={<ListItemDetail />} />
        <Route path="/ajustes" element={<Settings />} />
        <Route path="/importar" element={<ImportMal />} />
        <Route path="/duelos" element={<Duels />} />
        <Route path="/comparar" element={<Compare />} />
        <Route path="/franquicia/:id" element={<FranchisePage />} />
        <Route path="/agregar-pareja" element={<AddCouple />} />
        <Route path="/pareja/:id" element={<CoupleDetail />} />
        <Route path="/estadisticas" element={<Stats />} />
        <Route path="/wrapped" element={<Wrapped />} />
        <Route path="/calificar" element={<RateSeries />} />
        <Route path="*" element={<Home />} />
      </Routes>
      {TAB_PATHS.includes(loc.pathname) && (
        <nav className="nav" aria-label="Principal">
          {TABS.map(([to, label, icon]) => (
            <NavLink key={to} to={to} end className={({ isActive }) => (isActive ? 'active' : '')}>
              <Icon name={icon} size={22} />{label}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <SyncProvider>
        <HashRouter>
          <Shell />
        </HashRouter>
      </SyncProvider>
    </StoreProvider>
  );
}
