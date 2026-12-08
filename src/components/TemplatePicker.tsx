import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { uid, useStore } from '../lib/store';
import { convertToTemplate, createFromTemplate, templateGroups, TEMPLATES } from '../lib/templates';
import { Switch } from './ui';

/** Crear una tier list ya armada (personajes + criterios) desde una plantilla. */
export function TemplatePicker() {
  const { state, update } = useStore();
  const nav = useNavigate();
  const [alsoWaifus, setAlsoWaifus] = useState(true);
  return (
    <div className="col" style={{ gap: 10 }}>
      <h2 style={{ fontSize: 15, padding: '0 4px' }}>Desde una plantilla</h2>
      {TEMPLATES.map((t) => {
        const females = t.items.filter((i) => i.female).length;
        const groups = templateGroups(t);
        // Listas tuyas que son de uno de estos juegos (p. ej. tu "Genshin Impact") y se pueden sumar a esta.
        const convertible = groups.length ? state.lists.filter((l) => groups.includes(l.name) && l.items.some((i) => !i.group)) : [];
        return (
          <div key={t.id} className="card col" style={{ padding: 14, gap: 10 }}>
            <div className="col" style={{ gap: 2 }}>
              <b style={{ fontSize: 15 }}>{t.name}</b>
              <span className="small muted">
                {groups.length > 1 ? groups.map((g) => `${g} (${t.items.filter((i) => i.group === g).length})`).join(' · ') + ', con filtro por juego' : `${t.items.length} personajes jugables`}
                {' · '}criterios: {t.criteria.map((c) => c.name).join(', ')}.
              </span>
            </div>
            {females > 0 && (
              <div className="row" style={{ gap: 10 }}>
                <span className="grow small" style={{ fontWeight: 600 }}>Agregar también las {females} chicas a Waifus (vinculadas; las que ya tengas no se duplican)</span>
                <Switch on={alsoWaifus} label="Agregar también las chicas a Waifus" onChange={setAlsoWaifus} />
              </div>
            )}
            {convertible.map((l) => (
              <button key={l.id} className="btn primary" onClick={() => {
                if (!confirm(`Tu lista "${l.name}" pasará a llamarse "${t.name}": conserva todas tus notas y se agregan los personajes de los otros juegos. ¿Seguir?`)) return;
                update((s) => convertToTemplate(s, l.id, t, { fromGroup: l.name, alsoWaifus, now: Date.now() }));
                nav(`/tiers/${l.id}`, { replace: true });
              }}>Convertir mi lista «{l.name}» en {t.name}</button>
            ))}
            <button className={'btn' + (convertible.length ? '' : ' primary')} onClick={() => {
              const listId = uid();
              update((s) => createFromTemplate(s, t, { alsoWaifus, now: Date.now(), listId }).state);
              nav(`/tiers/${listId}`, { replace: true });
            }}>{convertible.length ? `Crear una lista de ${t.name} nueva` : `Crear tier list de ${t.name}`}</button>
          </div>
        );
      })}
      <h2 style={{ fontSize: 15, padding: '6px 4px 0' }}>O desde cero</h2>
    </div>
  );
}
