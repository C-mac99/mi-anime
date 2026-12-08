import { Link } from 'react-router-dom';
import { useState } from 'react';
import { normalize, useStore } from '../lib/store';
import { defaultAnimeCriteria, defaultCoupleCriteria, defaultMangaCriteria, defaultWaifuCriteria, initialState } from '../lib/defaults';
import { BackBar, Icon, Seg, useToast } from '../components/ui';
import { CriteriaEditor } from '../components/CriteriaEditor';
import { AccountCard } from '../components/AccountCard';
import { useSync } from '../lib/SyncProvider';

type Key = 'anime' | 'manga' | 'waifu' | 'pareja';
const DEFAULTS: Record<Key, () => ReturnType<typeof defaultAnimeCriteria>> = { anime: defaultAnimeCriteria, manga: defaultMangaCriteria, waifu: defaultWaifuCriteria, pareja: defaultCoupleCriteria };

export default function Settings() {
  const { state, update, replaceAll } = useStore();
  const [key, setKey] = useState<Key>('anime');
  const [toast, show] = useToast();
  const sync = useSync();
  const online = sync.status !== 'off';

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mi-anime-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const importBackup = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        if (!Array.isArray(data.entries) || !Array.isArray(data.characters)) throw new Error();
        if (!confirm(online ? 'Estás conectado a la nube: el respaldo reemplazará tus datos en TODOS tus dispositivos. Lo que no esté en el archivo se borrará en todos. ¿Continuar?' : 'Esto reemplaza todos tus datos actuales por los del respaldo. ¿Continuar?')) return;
        replaceAll(normalize(data));
        show('Respaldo cargado');
      } catch { show('Ese archivo no es un respaldo válido'); }
    };
    input.click();
  };
  const setting = (k: 'overMax' | 'underMin' | 'plusMult', d: number, min: number, max: number) =>
    update((s) => ({ ...s, settings: { ...s.settings, [k]: Math.max(min, Math.min(max, Math.round((s.settings[k] + d) * 10) / 10)) } }));

  return (
    <div className="page sub">
      <BackBar title="Ajustes" />

      <h2 style={{ padding: '0 4px' }}>Cuenta</h2>
      <AccountCard />

      <h2 style={{ padding: '0 4px' }}>Criterios y pesos</h2>
      <Seg compact value={key} onChange={setKey} options={[['anime', 'Anime'], ['manga', 'Manga'], ['waifu', 'Waifus'], ['pareja', 'Parejas']]} />
      <CriteriaEditor criteria={state.criteria[key]} onChange={(c) => update((s) => ({ ...s, criteria: { ...s.criteria, [key]: c } }))} />
      <button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => confirm('¿Volver a los criterios y pesos originales? Tus notas se conservan.') && update((s) => ({ ...s, criteria: { ...s.criteria, [key]: DEFAULTS[key]() } }))}>Restablecer criterios de {key === 'waifu' ? 'waifus' : key === 'pareja' ? 'parejas' : key}</button>

      <h2 style={{ padding: '0 4px', marginTop: 8 }}>Reglas</h2>
      <div className="card list" style={{ padding: '2px 14px' }}>
        <div className="row" style={{ padding: '12px 0' }}>
          <div className="grow col" style={{ gap: 2 }}><b style={{ fontSize: 14 }}>Nota máxima (sobrepuntuación)</b><span className="small muted">Hasta cuánto puede subir una nota</span></div>
          <div className="stepper"><button aria-label="Menos" onClick={() => setting('overMax', -1, 10, 20)}>−</button><span className="v">{state.settings.overMax}</span><button aria-label="Más" onClick={() => setting('overMax', 1, 10, 20)}>+</button></div>
        </div>
        <div className="row" style={{ padding: '12px 0' }}>
          <div className="grow col" style={{ gap: 2 }}><b style={{ fontSize: 14 }}>Nota mínima (notas negativas)</b><span className="small muted">Hasta cuánto puede bajar una nota para degradar</span></div>
          <div className="stepper"><button aria-label="Menos" onClick={() => setting('underMin', -1, -10, 1)}>−</button><span className="v">{state.settings.underMin}</span><button aria-label="Más" onClick={() => setting('underMin', 1, -10, 1)}>+</button></div>
        </div>
        <div className="row" style={{ padding: '12px 0' }}>
          <div className="grow col" style={{ gap: 2 }}><b style={{ fontSize: 14 }}>Multiplicador Plus</b><span className="small muted">Cuánto pesa un criterio con Plus</span></div>
          <div className="stepper"><button aria-label="Menos" onClick={() => setting('plusMult', -0.5, 1, 5)}>−</button><span className="v">×{state.settings.plusMult}</span><button aria-label="Más" onClick={() => setting('plusMult', 0.5, 1, 5)}>+</button></div>
        </div>
      </div>

      <h2 style={{ padding: '0 4px', marginTop: 8 }}>Importar</h2>
      <Link to="/importar" className="card row" style={{ padding: 14, gap: 12 }}>
        <span className="icon-btn acc" style={{ width: 40, height: 40 }}><Icon name="upload" size={18} /></span>
        <div className="grow col" style={{ gap: 2 }}><b style={{ fontSize: 14 }}>Importar</b><span className="small muted">Tu lista de MyAnimeList y tu tier list anterior de waifus</span></div>
        <Icon name="next" size={18} />
      </Link>

      <h2 style={{ padding: '0 4px', marginTop: 8 }}>Respaldo</h2>
      <p className="small muted" style={{ margin: '0 4px' }}>Con la cuenta conectada tus datos viven en la nube. Igual puedes descargar un respaldo en archivo cuando quieras.</p>
      <div className="grid2">
        <button className="btn" onClick={exportBackup}><Icon name="download" size={18} />Descargar</button>
        <button className="btn" onClick={importBackup}><Icon name="upload" size={18} />Cargar</button>
      </div>
      {online ? (
        <button className="btn danger" onClick={() => confirm('¿Cerrar sesión y borrar los datos de ESTE dispositivo? Tus datos siguen en la nube y en tus otros dispositivos.') && sync.signOut(true)}><Icon name="trash" size={18} />Borrar datos de este dispositivo</button>
      ) : (
        <button className="btn danger" onClick={() => confirm('¿Borrar TODOS tus datos de este dispositivo? No se puede deshacer.') && confirm('¿Seguro? Descarga un respaldo antes si lo quieres conservar.') && replaceAll(initialState())}><Icon name="trash" size={18} />Borrar todos mis datos</button>
      )}
      <p className="small muted" style={{ margin: '0 4px', textAlign: 'center' }}>Datos de anime, manga y personajes: AniList.</p>
      {toast}
    </div>
  );
}
