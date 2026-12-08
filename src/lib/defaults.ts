import type { AppState, Criterion, Group } from './types';

const c = (id: string, name: string, group: Group, weight: number, optional = false): Criterion => ({ id, name, group, weight, optional });

export const defaultAnimeCriteria = (): Criterion[] => [
  c('historia', 'Historia', 'obj', 20),
  c('personajes', 'Personajes', 'obj', 15),
  c('animacion', 'Animación / arte', 'obj', 10),
  c('musica', 'Música / OST', 'obj', 5),
  c('cierre', 'Cierre / final', 'obj', 5, true),
  c('disfrute', 'Disfrute personal', 'pers', 20),
  c('impacto', 'Impacto emocional', 'pers', 10),
  c('nostalgia', 'Nostalgia', 'pers', 10, true),
  c('romance', 'Romance', 'pers', 10, true),
];

export const defaultMangaCriteria = (): Criterion[] => [
  c('historia', 'Historia', 'obj', 20),
  c('personajes', 'Personajes', 'obj', 15),
  c('arte', 'Arte / dibujo', 'obj', 15),
  c('cierre', 'Cierre / final', 'obj', 5, true),
  c('disfrute', 'Disfrute personal', 'pers', 20),
  c('impacto', 'Impacto emocional', 'pers', 10),
  c('nostalgia', 'Nostalgia', 'pers', 10, true),
  c('romance', 'Romance', 'pers', 10, true),
];

export const defaultWaifuCriteria = (): Criterion[] => [
  c('diseno', 'Diseño', 'obj', 20),
  c('personalidad', 'Personalidad', 'obj', 15),
  c('desarrollo', 'Desarrollo', 'obj', 15),
  c('pareja', 'Relación con su pareja', 'pers', 20, true),
  c('carino', 'Cariño personal', 'pers', 20),
  c('momentos', 'Momentos memorables', 'pers', 10),
];

export const defaultCoupleCriteria = (): Criterion[] => [
  c('quimica', 'Química', 'obj', 25),
  c('desarrollo', 'Desarrollo de la relación', 'obj', 25),
  c('final', 'Final / desenlace', 'obj', 15, true),
  c('momentos', 'Momentos memorables', 'pers', 15),
  c('carino', 'Cariño personal', 'pers', 20),
];

export const initialState = (): AppState => ({
  version: 1,
  entries: [],
  characters: [],
  lists: [],
  criteria: { anime: defaultAnimeCriteria(), manga: defaultMangaCriteria(), waifu: defaultWaifuCriteria(), pareja: defaultCoupleCriteria() },
  prefs: {},
  history: {},
  franchises: [],
  couples: [],
  settings: { overMax: 15, underMin: -5, plusMult: 2 },
});

export interface TierStep { letter: string; sym: string; min: number; color: string }

/** Ordenado de mayor a menor. */
export const TIERS: TierStep[] = [
  { letter: 'EX+', sym: '•', min: 100, color: '#F5F1F2' },
  { letter: 'EX', sym: '•', min: 100, color: '#B3123F' },
  { letter: 'EX−', sym: '•', min: 100, color: '#6E1230' },
  { letter: 'S', sym: '+', min: 97, color: '#E5484D' },
  { letter: 'S', sym: '•', min: 94, color: '#E5484D' },
  { letter: 'S', sym: '−', min: 90, color: '#E5484D' },
  { letter: 'A', sym: '+', min: 87, color: '#F08C2E' },
  { letter: 'A', sym: '•', min: 84, color: '#F08C2E' },
  { letter: 'A', sym: '−', min: 80, color: '#F08C2E' },
  { letter: 'B', sym: '+', min: 77, color: '#E0B100' },
  { letter: 'B', sym: '•', min: 73, color: '#E0B100' },
  { letter: 'B', sym: '−', min: 70, color: '#E0B100' },
  { letter: 'C', sym: '•', min: 60, color: '#3FA45B' },
  { letter: 'D', sym: '•', min: 0, color: '#3B82F6' },
  { letter: 'NEG', sym: '▼', min: -Infinity, color: '#3F3F46' },
];

/** Puestos que van en EX+ y en EX (sobre 100 puntos). El resto sobre 100 va en EX−. */
export const EX_PLUS_TOP = 3;
export const EX_TOP = 10;

/** Tier de un puntaje. Sobre 100 decide el puesto en el ranking: 1–3 EX+, 4–10 EX, resto EX−. */
export const tierOf = (score: number, pos?: number): TierStep => {
  if (score >= 100) {
    const letter = pos === undefined ? 'EX' : pos <= EX_PLUS_TOP ? 'EX+' : pos <= EX_TOP ? 'EX' : 'EX−';
    return TIERS.find((t) => t.letter === letter)!;
  }
  return TIERS.find((t) => !t.letter.startsWith('EX') && score >= t.min)!;
};
export const tierLabel = (score: number, pos?: number) => {
  const t = tierOf(score, pos);
  if (t.letter === 'NEG') return 'NEG';
  return t.sym === '•' ? t.letter : t.letter + (t.sym === '+' ? '+' : '−');
};

export const STATUS_LABEL: Record<string, string> = {
  viendo: 'Viendo', completado: 'Completado', pendiente: 'Pendiente', pausa: 'En pausa', abandonado: 'Abandonado',
};

export const ORIGIN_LABEL: Record<string, string> = { anime: 'Anime', manga: 'Manga', juego: 'Videojuego', otro: 'Otro' };

export const PALETTE = ['#3B2A33', '#2E3442', '#3A3326', '#2C3A30', '#3B2C40', '#40302A', '#2F3236'];
export const paletteFor = (s: string) => PALETTE[[...s].reduce((a, ch) => a + ch.charCodeAt(0), 0) % PALETTE.length];
export const initials = (s: string) => s.replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';

/** Texto claro u oscuro según el color del tier. */
export const tierInk = (t: TierStep) => (t.letter === 'EX+' ? '#18181B' : t.letter.startsWith('EX') || t.letter === 'NEG' ? '#fff' : '#18181B');

/** Etiquetas de los criterios con Plus: Diseño se muestra como "Belleza+". */
export function plusLabels(criteria: Criterion[], plus: string[]): string[] {
  return plus.map((id) => criteria.find((c) => c.id === id)).filter((c): c is Criterion => !!c)
    .map((c) => (c.id === 'diseno' ? 'Belleza+' : c.name + '+'));
}
