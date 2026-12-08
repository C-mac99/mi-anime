import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../lib/store';
import { wrapped, type Pick } from '../lib/wrapped';
import { fmt } from '../lib/scoring';
import { exportNode } from '../lib/exportImage';
import { Cover, Icon, useToast } from '../components/ui';

const BG = ['#4A1324', '#1F2A44', '#2D1B3D', '#1E3A2F', '#3D2A14', '#4A1324', '#262626'];

function Big({ n, label }: { n: ReactNode; label: string }) {
  return <div className="col" style={{ alignItems: 'center', gap: 4 }}><span style={{ fontSize: 64, fontWeight: 800, lineHeight: 1, letterSpacing: '-0.03em' }}>{n}</span><span style={{ fontSize: 16, opacity: 0.85 }}>{label}</span></div>;
}

function Hero({ p, note }: { p: Pick; note?: string }) {
  return (
    <div className="col" style={{ alignItems: 'center', gap: 12 }}>
      <Cover src={p.image} src2={p.image2} pair={!!p.image2} name={p.name} w={190} h={266} radius={20} fontSize={36} />
      <span style={{ fontSize: 24, fontWeight: 800, textAlign: 'center' }}>{p.name}</span>
      <span style={{ fontSize: 15, opacity: 0.85 }}>{fmt(p.score)} puntos{note ? ` · ${note}` : ''}</span>
    </div>
  );
}

export default function Wrapped() {
  const { state } = useStore();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const now = new Date().getFullYear();
  const year = Number(params.get('year')) || now;
  const w = useMemo(() => wrapped(state, year), [state, year]);
  const [i, setI] = useState(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const [toast, show] = useToast();
  const [saving, setSaving] = useState(false);

  const slides: { key: string; body: ReactNode }[] = [
    { key: 'intro', body: <div className="col" style={{ alignItems: 'center', gap: 10, textAlign: 'center' }}><span style={{ fontSize: 18, opacity: 0.85 }}>Tu</span><span style={{ fontSize: 72, fontWeight: 800, lineHeight: 1 }}>{year}</span><span style={{ fontSize: 22, fontWeight: 700 }}>en anime y waifus</span><span className="small" style={{ opacity: 0.7, marginTop: 20 }}>Toca a la derecha para seguir</span></div> },
  ];
  if (w.animeDone) slides.push({ key: 'done', body: <div className="col" style={{ gap: 28 }}><Big n={w.animeDone} label={w.animeDone === 1 ? 'anime terminado' : 'animes terminados'} /><Big n={w.episodes} label={`episodios · unas ${Math.round((w.episodes * 23) / 60)} horas`} />{w.mangaDone > 0 && <Big n={w.mangaDone} label="mangas terminados" />}</div> });
  if (w.busiestMonth) slides.push({ key: 'month', body: <div className="col" style={{ alignItems: 'center', gap: 10, textAlign: 'center' }}><span style={{ fontSize: 18, opacity: 0.85 }}>Tu mes más intenso fue</span><span style={{ fontSize: 52, fontWeight: 800, textTransform: 'capitalize' }}>{w.busiestMonth.month}</span><span style={{ fontSize: 16, opacity: 0.85 }}>con {w.busiestMonth.n} obras terminadas</span></div> });
  if (w.topGenre) slides.push({ key: 'genre', body: <div className="col" style={{ alignItems: 'center', gap: 10, textAlign: 'center' }}><span style={{ fontSize: 18, opacity: 0.85 }}>Tu género del año</span><span style={{ fontSize: 48, fontWeight: 800 }}>{w.topGenre.name}</span><span style={{ fontSize: 16, opacity: 0.85 }}>{w.topGenre.n} animes</span></div> });
  if (w.topAnime) slides.push({ key: 'anime', body: <div className="col" style={{ alignItems: 'center', gap: 16 }}><span style={{ fontSize: 18, opacity: 0.85 }}>Tu anime del año</span><Hero p={w.topAnime} /></div> });
  if (w.waifusAdded || w.topNewWaifu) slides.push({ key: 'newwaifu', body: <div className="col" style={{ alignItems: 'center', gap: 16 }}><Big n={w.waifusAdded} label="waifus nuevas este año" />{w.topNewWaifu && <><span style={{ fontSize: 16, opacity: 0.85 }}>La mejor de las nuevas</span><Hero p={w.topNewWaifu} /></>}</div> });
  if (w.topWaifu) slides.push({ key: 'waifu', body: <div className="col" style={{ alignItems: 'center', gap: 16 }}><span style={{ fontSize: 18, opacity: 0.85 }}>Tu waifu #1</span><Hero p={w.topWaifu} /></div> });
  if (w.newTop3Waifus.length) slides.push({ key: 'ex', body: <div className="col" style={{ alignItems: 'center', gap: 14 }}><span style={{ fontSize: 18, opacity: 0.85, textAlign: 'center' }}>Entraron a tu EX+ este año</span><div className="row" style={{ gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>{w.newTop3Waifus.map((p) => <div key={p.name} className="col" style={{ alignItems: 'center', gap: 6, width: 100 }}><Cover src={p.image} name={p.name} w={100} h={140} radius={14} fontSize={20} /><b className="ellipsis" style={{ fontSize: 13, maxWidth: 100 }}>{p.name}</b></div>)}</div></div> });
  if (w.biggestWaifuRise) slides.push({ key: 'rise', body: <div className="col" style={{ alignItems: 'center', gap: 16 }}><span style={{ fontSize: 18, opacity: 0.85 }}>La que más subió</span><Hero p={w.biggestWaifuRise} note={`▲${w.biggestWaifuRise.delta} puestos, hoy #${w.biggestWaifuRise.pos}`} /></div> });
  if (w.topCouple) slides.push({ key: 'couple', body: <div className="col" style={{ alignItems: 'center', gap: 16 }}><span style={{ fontSize: 18, opacity: 0.85 }}>Tu pareja favorita</span><Hero p={w.topCouple} /></div> });

  const summary = (
    <div ref={cardRef} style={{ width: 340, padding: 20, borderRadius: 24, background: '#4A1324', color: '#fff', fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif", display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="row between"><b style={{ fontSize: 22 }}>Mi {year}</b><span style={{ fontSize: 12, opacity: 0.8 }}>Mi Anime</span></div>
      <div className="grid3" style={{ gap: 8 }}>
        {[[w.animeDone, 'animes'], [w.episodes, 'episodios'], [w.waifusAdded, 'waifus nuevas']].map(([n, l]) => <div key={String(l)} style={{ background: 'rgba(255,255,255,0.08)', borderRadius: 12, padding: 10 }}><div style={{ fontSize: 22, fontWeight: 800 }}>{n}</div><div style={{ fontSize: 11, opacity: 0.8 }}>{l}</div></div>)}
      </div>
      <div className="row" style={{ gap: 10, alignItems: 'stretch' }}>
        {w.topAnime && <div className="col" style={{ flex: 1, gap: 4 }}><span style={{ fontSize: 11, opacity: 0.8 }}>Anime del año</span><Cover src={w.topAnime.image} name={w.topAnime.name} w="100%" h={150} radius={12} fontSize={22} /><b className="ellipsis" style={{ fontSize: 13 }}>{w.topAnime.name}</b></div>}
        {w.topWaifu && <div className="col" style={{ flex: 1, gap: 4 }}><span style={{ fontSize: 11, opacity: 0.8 }}>Waifu #1</span><Cover src={w.topWaifu.image} name={w.topWaifu.name} w="100%" h={150} radius={12} fontSize={22} /><b className="ellipsis" style={{ fontSize: 13 }}>{w.topWaifu.name}</b></div>}
      </div>
      {(w.topGenre || w.busiestMonth) && <span style={{ fontSize: 13, opacity: 0.9 }}>{[w.topGenre && `Género: ${w.topGenre.name}`, w.busiestMonth && `Mes más intenso: ${w.busiestMonth.month}`].filter(Boolean).join(' · ')}</span>}
    </div>
  );
  slides.push({ key: 'end', body: (
    <div className="col" style={{ alignItems: 'center', gap: 14 }}>
      {summary}
      <button className="btn primary" disabled={saving} style={{ width: 340 }} onClick={async (ev) => {
        ev.stopPropagation(); if (!cardRef.current) return; setSaving(true);
        try { const r = await exportNode(cardRef.current, `mi-anime-${year}.png`); show(r === 'shared' ? 'Listo para compartir' : 'Imagen descargada'); } catch { show('No se pudo crear la imagen'); } finally { setSaving(false); }
      }}><Icon name="download" size={18} />{saving ? 'Creando imagen…' : 'Guardar / compartir imagen'}</button>
    </div>
  ) });

  const cur = Math.min(i, slides.length - 1);
  const go = (d: number) => setI((x) => Math.max(0, Math.min(slides.length - 1, x + d)));
  const years = [...new Set(state.entries.map((e) => e.completedAt?.slice(0, 4)).filter(Boolean) as string[])].map(Number).concat(now).filter((y, k, a) => a.indexOf(y) === k).sort((a, b) => b - a);

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 40, background: BG[cur % BG.length], color: '#fff', display: 'flex', flexDirection: 'column', transition: 'background 0.3s' }}>
      <div style={{ padding: 'calc(env(safe-area-inset-top) + 12px) 14px 8px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="row" style={{ gap: 4 }}>{slides.map((s, k) => <div key={s.key} style={{ flex: 1, height: 3, borderRadius: 2, background: k <= cur ? '#fff' : 'rgba(255,255,255,0.3)' }} />)}</div>
        <div className="row between">
          <select aria-label="Año" value={year} onChange={(e) => { setParams({ year: e.target.value }, { replace: true }); setI(0); }} style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', border: 0, borderRadius: 10, padding: '6px 10px', fontWeight: 700 }}>
            {years.map((y) => <option key={y} value={y} style={{ color: '#000' }}>{y}</option>)}
          </select>
          <button aria-label="Cerrar" onClick={() => nav(-1)} style={{ width: 40, height: 40, border: 0, borderRadius: 99, background: 'rgba(255,255,255,0.12)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="close" /></button>
        </div>
      </div>
      <div style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        {slides[cur].body}
        {cur < slides.length - 1 && <button aria-label="Siguiente" onClick={() => go(1)} style={{ position: 'absolute', inset: '0 0 0 35%', background: 'transparent', border: 0 }} />}
        {cur > 0 && <button aria-label="Anterior" onClick={() => go(-1)} style={{ position: 'absolute', inset: '0 65% 0 0', background: 'transparent', border: 0 }} />}
      </div>
      {!w.animeDone && cur === 0 && <p className="small" style={{ textAlign: 'center', opacity: 0.8, padding: '0 24px 24px' }}>Para contar lo que terminaste en {year} la app usa la fecha de fin. Importa de nuevo tu lista de MyAnimeList (Ajustes → Importar) para traer tus fechas anteriores. <Link to="/importar" style={{ textDecoration: 'underline' }}>Ir a importar</Link></p>}
      {toast}
    </div>
  );
}
