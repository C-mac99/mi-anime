import type { CharacterCandidate } from './anilist';
import { dropPrefs, uid } from './store';
import { WAIFUS_ANTERIORES } from '../data/waifusAnteriores';
import type { AppState, Character } from './types';

/** Nota rápida (y Plus) para cada tier de la lista anterior. Solo para la carga inicial. */
const RULES: Record<string, { quick?: number; plus?: string[] }> = {
  'la waifu': { quick: 10 },
  'top 5': { quick: 9.8 },
  'top 15': { quick: 9.7 },
  'top 30': { quick: 9.5 },
  'top 60': { quick: 9.4 },
  's': { quick: 9.2 },
  'a': { quick: 8.5 },
  'b': { quick: 7.5 },
  'c': { quick: 6.5 },
  'd': { quick: 5.5 },
  'e': { quick: 5 },
  'f': { quick: 4.5 },
  'diseños god': { quick: 9.6, plus: ['diseno'] },
  'diseños top': { quick: 9, plus: ['diseno'] },
  'diseños muy buenos': { quick: 8.7, plus: ['diseno'] },
  'lolis +': { quick: 8.5 },
  'lolis -': { quick: 6.5 },
  'caen mal': { quick: 4 },
  'no me gustan': { quick: 3.5 },
  'basura infecta': { quick: 3 },
  'sepa judas': {},
};

export function tierRule(tier: string): { quick?: number; plus: string[] } {
  const r = RULES[tier.trim().toLowerCase()] ?? {};
  return { quick: r.quick, plus: r.plus ?? [] };
}

export const norm = (s: string) =>
  s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9぀-ヿ一-鿿]+/g, ' ').trim();

/** Nombres cortos o en inglés que no aparecen tal cual en AniList → parte del título oficial. */
const ALIAS: Record<string, string[]> = {
  aobuta: ['seishun buta yarou'], oregairu: ['yahari ore no seishun'], '5 toubun': ['gotoubun no hanayome'],
  tensura: ['tensei shitara slime'], mobseka: ['otome game sekai wa mob'], makeine: ['make heroine ga oosugiru'],
  roshidere: ['tokidoki bosotto russia'], higehiro: ['hige wo soru'], saekano: ['saenai heroine'],
  majotabi: ['majo no tabitabi'], hamehura: ['hametsu flag'], bokuben: ['bokutachi wa benkyou'],
  'love is war': ['kaguya sama'], danmachi: ['dungeon ni deai'], konosuba: ['kono subarashii'],
  'monogatari series': ['monogatari'], 'fate series': ['fate'], '100 kanojo': ['100 nin no kanojo'],
  'pseudo harem': ['giji harem'], 'iruma kun': ['mairimashita iruma'], 'shield hero': ['tate no yuusha'],
  'redo of healer': ['kaifuku jutsushi'], 'the angel next door': ['otonari no tenshi'],
  'dangers in my heart': ['boku no kokoro no yabai'], 'my dress up darling': ['sono bisque doll'],
  'the eminence in shadow': ['kage no jitsuryokusha'], 'masamune kun s revenge': ['masamune kun no revenge'],
  'yamada and the seven witches': ['yamada kun to 7 nin no majo'], 'rent a girlfriend': ['kanojo okarishimasu'],
  'chained soldier': ['mato seihei no slave'], 'sing yesterday for me': ['yesterday wo utatte'],
  'classroom of the elite': ['youkoso jitsuryoku'], 'blue box': ['ao no hako'], 'solo leveling': ['ore dake level up'],
  'in spectre': ['kyokou suiri'], 'toaru index': ['toaru majutsu no index'], 'toaru railgun': ['toaru kagaku no railgun'],
  sakurasou: ['sakurasou no pet'], 'demon slayer': ['kimetsu no yaiba'], 'food wars': ['shokugeki no souma'],
  'your lie in april': ['shigatsu wa kimi no uso'], 'your name': ['kimi no na wa'], 'my hero academia': ['boku no hero academia'],
  'attack on titan': ['shingeki no kyojin'], chunibyo: ['chuunibyou'], 'kobayashi s dragon maid': ['kobayashi san chi no maid dragon'],
  tonikawa: ['tonikaku kawaii'], bofuri: ['itai no wa iya'], 'kamisama kiss': ['kamisama hajimemashita'],
  'apothecary diaries': ['kusuriya no hitorigoto'], 'the familiar of zero': ['zero no tsukaima'],
  'domestic girlfriend': ['domestic na kanojo'], 'seraph of the end': ['owari no seraph'],
  'delicious in dungeon': ['dungeon meshi'], 'shikimori s not just a cutie': ['kawaii dake ja nai shikimori'],
  'komi san': ['komi san wa komyushou'], 'takagi san': ['karakai jouzu no takagi'], 'the promised neverland': ['yakusoku no neverland'],
  anohana: ['ano hi mita hana'], 'hanako kun': ['jibaku shounen hanako'], 'nagatoro san': ['ijiranaide nagatoro'],
  'the seven deadly sins': ['nanatsu no taizai'], mahoyome: ['mahoutsukai no yome'], 'sound euphonium': ['hibike euphonium'],
  'madoka magica': ['mahou shoujo madoka'], 'spice and wolf': ['ookami to koushinryou'], 'is this a zombie': ['kore wa zombie'],
  'stone ocean': ['jojo'], wotakoi: ['wotaku ni koi'], 'ouran high school': ['ouran koukou'], suzumiya: ['suzumiya haruhi'],
  'haruhi suzumiya': ['suzumiya haruhi'], watamote: ['watashi ga motenai'], haganai: ['boku wa tomodachi ga sukunai'],
  'senko san': ['sewayaki kitsune no senko'], 'so i m a spider so what': ['kumo desu ga'], 'the slayers': ['slayers'],
  'tatami galaxy': ['yojouhan shinwa taikei'], 'battle angel alita': ['gunnm'], sukasuka: ['shuumatsu nani shitemasu'],
  'magical girl lyrical nanoha': ['mahou shoujo lyrical nanoha'], eizouken: ['eizouken ni wa te wo dasu na'],
  higurashi: ['higurashi no naku koro ni'], 'the wallflower': ['yamato nadeshiko shichihenge'], 'sailor moon': ['bishoujo senshi sailor moon'],
  'nyaruko san': ['haiyore nyaruko'], 'a sister s all you need': ['imouto sae ireba ii'], 'ascendance of a bookworm': ['honzuki no gekokujou'],
  'eureka seven': ['koukyoushihen eureka seven'], 'girls last tour': ['shoujo shuumatsu ryokou'], 'is the order a rabbit': ['gochuumon wa usagi'],
  'spirited away': ['sen to chihiro'], oreimo: ['ore no imouto ga konnani'], 'monthly girls nozaki kun': ['gekkan shoujo nozaki'],
  tsukihime: ['tsukihime'], 'blast of tempest': ['zetsuen no tempest'], 'dusk maiden of amnesia': ['tasogare otome'],
  'humanity has declined': ['jinrui wa suitai'], 'revolutionary girl utena': ['shoujo kakumei utena'], 'detective conan': ['meitantei conan'],
  'chivalry of a failed knight': ['rakudai kishi'], 'high school of the dead': ['gakuen mokushiroku'], gate: ['gate jieitai'],
  'lovely complex': ['love com'], 'welcome to the n h k': ['nhk ni youkoso'], 'mysterious girlfriend x': ['nazo no kanojo x'],
  'princess mononoke': ['mononoke hime'], 'the rose of versailles': ['versailles no bara'], 'nausicaa of the valley of the wind': ['kaze no tani no nausicaa'],
  'gurren lagann': ['tengen toppa'], erased: ['boku dake ga inai machi'], 'kino s journey': ['kino no tabi'], 'hell girl': ['jigoku shoujo'],
  'aria the animation': ['aria'], 'bloom into you': ['yagate kimi ni naru'], 'scum s wish': ['kuzu no honkai'], 'prison school': ['kangoku gakuen'],
  'a silent voice': ['koe no katachi'], 'i want to eat your pancreas': ['kimi no suizou'], 'yona of the dawn': ['akatsuki no yona'],
  'fire force': ['enen no shouboutai'], 'vanitas no carte': ['vanitas no karte'], 'maid sama': ['kaichou wa maid sama'],
  oresuki: ['ore wo suki nano wa omae dake'], 'scissor seven': ['cike wu liuqi', 'scissor seven'], evangelion: ['evangelion'],
  umineko: ['umineko no naku koro ni'], 'ghost in the shell': ['koukaku kidoutai'], frieren: ['sousou no frieren'],
  grisaia: ['grisaia'], 'zom 100': ['zom 100'], 'nier automata': ['nier'], 'little witch academia': ['little witch academia'],
};

function sourceKeys(src: string): string[] {
  const n = norm(src);
  return [n, ...(ALIAS[n] ?? [])].filter((k) => k.length >= 2);
}

function mediaMatches(c: CharacterCandidate, keys: string[]): boolean {
  return c.media.some((m) => m.titles.some((t) => {
    const nt = norm(t);
    return keys.some((k) => nt.includes(k) || (nt.length >= 4 && k.includes(nt)));
  }));
}

function nameMatches(c: CharacterCandidate, query: string): boolean {
  const q = norm(query).split(' ');
  const names = [c.name, ...c.alternatives].map(norm);
  return names.some((n) => { const toks = n.split(' '); return q.every((t) => toks.includes(t)); });
}

/** Elige el personaje de la obra indicada; si ninguno coincide con la obra, no adivina. */
export function pickCharacter(query: string, source: string, candidates: CharacterCandidate[]): CharacterCandidate | null {
  const keys = sourceKeys(source);
  const bySource = candidates.filter((c) => mediaMatches(c, keys));
  if (!bySource.length) return null;
  return bySource.find((c) => nameMatches(c, query)) ?? bySource[0];
}

const sameText = (a?: string, b?: string) => !!a && !!b && norm(a) === norm(b);

/** Variantes de romanización: Aiz/Ais, Tohsaka/Toosaka/Tosaka, Yuuki/Yuki. */
const canon = (t: string) => t.replace(/oh(?![aeiou])/g, 'o').replace(/ou|oo/g, 'o').replace(/uu/g, 'u').replace(/ii/g, 'i').replace(/z/g, 's');
const nameTokens = (s: string) => norm(s).split(' ').filter(Boolean).map(canon);

/** Todas las palabras del nombre corto están en el nombre largo (Ais ⊂ Aiz Wallenstein). */
export function nameLike(short: string, long: string): boolean {
  const a = nameTokens(short), b = nameTokens(long);
  if (!a.length || !b.length) return false;
  const [s1, l1] = a.length <= b.length ? [a, b] : [b, a];
  return s1.every((t) => l1.includes(t));
}

/** La obra coincide, aceptando abreviaturas (Danmachi ↔ Dungeon ni Deai wo…). */
export function originLike(x?: string, y?: string): boolean {
  if (!x || !y) return false;
  const nx = norm(x), ny = norm(y);
  const hit = (keys: string[], t: string) => keys.some((k) => t.includes(k) || (t.length >= 4 && k.includes(t)));
  return hit(sourceKeys(x), ny) || hit(sourceKeys(y), nx);
}

const sameCharacter = (c: Character, name: string, origin: string, altName?: string) =>
  (nameLike(name, c.name) || (!!altName && nameLike(altName, c.name))) && originLike(origin, c.origin);

/** Agrega la lista anterior sin duplicar: lo que ya existe solo gana nota rápida, Plus y etiqueta si le faltan. */
export function applyWaifuImport(state: AppState, rows: [string, string, string][], matches: (CharacterCandidate | null)[], now: number): AppState {
  const characters = state.characters.slice();
  rows.forEach(([tier, name, source], i) => {
    const m = matches[i];
    const rule = tierRule(tier);
    const tag = 'Lista anterior: ' + tier;
    const existing = characters.find((c) =>
      (m && c.anilistId === m.id) || (sameText(c.name, name) && sameText(c.origin, source)) || sameCharacter(c, name, source, m?.name));
    if (existing) {
      const k = characters.indexOf(existing);
      characters[k] = {
        ...existing,
        quickScore: existing.quickScore ?? rule.quick,
        quickRank: existing.quickRank ?? i,
        plus: existing.plus.length ? existing.plus : rule.plus,
        tags: existing.tags?.includes(tag) ? existing.tags : [...(existing.tags ?? []), tag],
        image: existing.image ?? m?.image,
        anilistId: existing.anilistId ?? m?.id,
      };
      return;
    }
    const ch: Character = {
      id: uid(), name: m?.name || name, origin: source,
      originType: m?.media[0]?.type === 'MANGA' ? 'manga' : 'anime',
      anilistId: m?.id, image: m?.image, scores: {}, plus: rule.plus.slice(),
      quickScore: rule.quick, quickRank: i, tags: [tag], addedAt: now,
    };
    characters.push(ch);
  });
  return { ...state, characters };
}

/** Tier de personajes que el dueño no conoce: no se importan. */
const UNKNOWN_TIER = 'Sepa judas';
const UNKNOWN_TAG = 'Lista anterior: ' + UNKNOWN_TIER;

export const waifusToImport = (): [string, string, string][] => WAIFUS_ANTERIORES.filter((r) => r[0] !== UNKNOWN_TIER);

export const countUnknownImported = (s: AppState) =>
  s.characters.filter((c) => c.tags?.includes(UNKNOWN_TAG) && !Object.values(c.scores).some((v) => typeof v === 'number')).length;

/** Quita las de "Sepa judas" que se hayan cargado y que sigan sin calificar. */
export function removeUnknownImported(s: AppState): AppState {
  let next = s;
  const drop = s.characters.filter((c) => c.tags?.includes(UNKNOWN_TAG) && !Object.values(c.scores).some((v) => typeof v === 'number'));
  if (!drop.length) return s;
  const ids = new Set(drop.map((c) => c.id));
  next = { ...next, characters: next.characters.filter((c) => !ids.has(c.id)) };
  for (const id of ids) next = dropPrefs(next, id);
  return next;
}

const isImported = (c: Character) => !!c.tags?.some((t) => t.startsWith('Lista anterior'));
const isRated = (c: Character) => Object.values(c.scores).some((v) => typeof v === 'number');

/**
 * Une los personajes importados que ya existían en la app (mismo AniList o mismo nombre y obra):
 * se conserva el tuyo (foto, notas, pareja) y recibe la etiqueta, la nota rápida y el orden del importado.
 */
export function mergeImportedDuplicates(state: AppState): { state: AppState; merged: number } {
  let characters = state.characters.slice();
  const removed: string[] = [];
  for (const imp of state.characters) {
    if (!isImported(imp) || isRated(imp)) continue;
    const keeper = characters.find((c) => c.id !== imp.id && !removed.includes(c.id) && !isImported(c)
      && ((imp.anilistId && c.anilistId === imp.anilistId) || sameCharacter(c, imp.name, imp.origin)));
    if (!keeper) continue;
    characters = characters.map((c) => (c.id === keeper.id ? {
      ...c,
      quickScore: c.quickScore ?? imp.quickScore,
      quickRank: c.quickRank ?? imp.quickRank,
      plus: c.plus.length ? c.plus : imp.plus,
      tags: [...(c.tags ?? []), ...(imp.tags ?? []).filter((t) => !c.tags?.includes(t))],
      image: c.image ?? imp.image,
      anilistId: c.anilistId ?? imp.anilistId,
    } : c)).filter((c) => c.id !== imp.id);
    removed.push(imp.id);
  }
  let next: AppState = { ...state, characters };
  for (const id of removed) next = dropPrefs(next, id);
  return { state: next, merged: removed.length };
}

/** Rellena foto y AniList de los importados sin foto con lo que encontró la búsqueda. */
export function fillMissingPhotos(state: AppState, found: Map<string, CharacterCandidate>): AppState {
  return { ...state, characters: state.characters.map((c) => {
    const m = found.get(c.id);
    if (!m || c.image || c.customImage) return c;
    return { ...c, image: m.image, anilistId: c.anilistId ?? m.id, name: nameLike(c.name, m.name) ? m.name : c.name };
  }) };
}
