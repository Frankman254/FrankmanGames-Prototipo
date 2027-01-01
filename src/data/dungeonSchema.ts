// Mazmorra por pisos (`data/dungeon.json`). Todo número es PROPUESTA y vive en
// los datos; aquí sólo se valida y se tipa.
import dungeonJson from '../../data/dungeon.json';
import cuevaCocuyosJson from '../../data/dungeons/cueva_cocuyos/dungeon.json';
import islaAdornosJson from '../../data/dungeons/isla_adornos/dungeon.json';
import islaCumbreJson from '../../data/dungeons/isla_cumbre/dungeon.json';
import islaDuendesJson from '../../data/dungeons/isla_duendes/dungeon.json';
import islaEspejosJson from '../../data/dungeons/isla_espejos/dungeon.json';
import navidadHieloJson from '../../data/dungeons/navidad_hielo/dungeon.json';
import navidadNacimientoJson from '../../data/dungeons/navidad_nacimiento/dungeon.json';
import navidadRobadoJson from '../../data/dungeons/navidad_robado/dungeon.json';
import type { GameData } from './index';
import { Reader } from './validate';

export type Rgb = [number, number, number];

export interface DungeonThemeDef {
  id: string;
  floor: Rgb;
  /** Variación de brillo (±) entre baldosas del suelo. */
  floorVariation: number;
  wall: Rgb;
  wallTop: Rgb;
  /** Textura del suelo (sin extensión). Default: "baldosa". */
  floorTex?: string;
  /** Textura del muro (sin extensión). Default: "muro". */
  wallTex?: string;
  /** Kit de Blender propio del tema (`mazmorra_<tema>`); mientras falte se usa el kit base teñido. */
  kit?: string;
  /** Color de las antorchas del tema; si falta, `light.torch.color`. */
  torchColor?: Rgb;
  /** Color de la niebla del tema; si falta, `light.fogColor`. */
  fogColor?: Rgb;
  /** Cueva, bosque…: las salas salen irregulares en vez de labradas (MAZ-DISENO-01). */
  natural?: boolean;
  /** Color de los dibujos del suelo; si falta, sale del de las antorchas. */
  accent?: Rgb;
}

/** Planta de la arena de un jefe (`src/world/dungeonShapes.ts`). */
export const ARENA_SHAPES = ['claro', 'salon', 'circo', 'espejos', 'lago', 'juguetes', 'capilla', 'plaza', 'caverna'] as const;
export type ArenaShape = (typeof ARENA_SHAPES)[number];
/** Dibujos del suelo (`src/world/dungeonFloorArt.ts`). */
export const FLOOR_MOTIFS = ['sol', 'flor', 'anillos', 'greca', 'rombos', 'estrella', 'pista', 'copo', 'ajedrez', 'huaca'] as const;
export type FloorMotif = (typeof FLOOR_MOTIFS)[number];

/** Sala propia del guardián de un piso: planta, tamaño en baldosas y dibujo del suelo (MAZ-DISENO-01). */
export interface DungeonArenaDef {
  shape: ArenaShape;
  w: number;
  h: number;
  motif: FloorMotif;
  /** Dos colores del dibujo; si faltan, los del tema. */
  colors?: [Rgb, Rgb];
  /** Piezas propias de esta sala (CDX-ARENA-01). */
  scenery?: ArenaSceneryDef[];
}

/** Una pieza de `assets/models/` colocada respecto al sitio del guardián. */
export interface ArenaSceneryDef {
  model: string;
  /** Metros desde el guardián. */
  dx: number;
  dy: number;
  rotDeg: number;
  /** Ancho y fondo (m) que no se pisan; sin él es sólo adorno, como el agua baja. */
  size?: [number, number];
}

export function parseArena(r: Reader, raw: unknown): DungeonArenaDef {
  const o = r.obj(raw);
  const size = (key: string): number => {
    const v = r.num(o, key, { int: true, min: 11, max: 27 });
    // Con lado impar el jefe y las bocas quedan justo en el eje.
    if (v % 2 === 0) r.fail(key, 'el lado de una arena es impar');
    return v;
  };
  const arena: DungeonArenaDef = { shape: r.str(o, 'shape', ARENA_SHAPES) as ArenaShape, w: size('w'), h: size('h'), motif: r.str(o, 'motif', FLOOR_MOTIFS) as FloorMotif };
  if (o['colors'] !== undefined) {
    const list = r.arr(o, 'colors');
    if (list.length !== 2) r.fail('colors', 'se esperaban dos colores');
    const holder = { a: list[0], b: list[1] };
    arena.colors = [rgb(r.child('colors'), holder, 'a'), rgb(r.child('colors'), holder, 'b')];
  }
  if (o['scenery'] !== undefined) {
    const list = r.child('scenery');
    arena.scenery = r.arr(o, 'scenery').map((raw, i) => {
      const c = list.child(String(i));
      const p = c.obj(raw);
      const far = { min: -20, max: 20 };
      const piece: ArenaSceneryDef = { model: c.str(p, 'model'), dx: c.num(p, 'dx', far), dy: c.num(p, 'dy', far), rotDeg: c.num(p, 'rotDeg', { min: -360, max: 360 }) };
      if (p['size'] !== undefined) {
        const size = c.arr(p, 'size');
        if (size.length !== 2 || !size.every((v) => typeof v === 'number' && v > 0)) c.fail('size', 'se esperaban ancho y fondo');
        // Huella en ejes de la sala: con otro giro el rectángulo no valdría.
        if (piece.rotDeg % 90 !== 0) c.fail('rotDeg', 'una pieza que estorba gira de 90 en 90');
        piece.size = size as [number, number];
      }
      return piece;
    });
  }
  return arena;
}

/** Una pieza de utilería repartida con semilla por los pisos generados (DUN-OBST-01). */
export interface DungeonDecorPieceDef {
  piece: string;
  weight: number;
  /** Bloquea su baldosa (obstáculo). */
  solid: boolean;
  /** Sólo en rincones (dos muros a escuadra). */
  corner: boolean;
  /** Huella [ancho, fondo] en metros (de geometria.json de Codex). */
  footprint: [number, number];
  /** Altura sobre el suelo (m); la telaraña cuelga del rincón. */
  lift: number;
}

export interface DungeonDecorDef {
  /** Piezas por cada 100 baldosas de suelo. */
  per100Cells: number;
  pieces: DungeonDecorPieceDef[];
  /** Adornos del kit de cada tema (CDX-MAZ): sustituyen a `pieces` en sus pisos. */
  byTheme: Record<string, DungeonDecorPieceDef[]>;
}

export interface DungeonSpawnDef {
  archetype: string;
  weight: number;
  levelBonus: number;
}

export interface DungeonFloorDef {
  theme: string;
  cols: number;
  rows: number;
  rooms: { min: number; max: number };
  roomSize: { min: number; max: number };
  /** Pasillos de más (además del árbol que une todas las salas): crean bucles. */
  extraLinks: number;
  levelMin: number;
  levelMax: number;
  enemiesPerRoom: { min: number; max: number };
  spawns: DungeonSpawnDef[];
  chests: number;
  chestTable: string;
  /** Monstruo fuerte del último piso, en la sala más lejana (o null). */
  /** `size`: cuánto más grande que en el mundo se ve el guardián (sólo el modelo y su cuerpo). */
  guardian: { archetype: string; level: number; size?: number } | null;
  /** Estanques de pesca (salas grandes con agua en el centro). */
  pools: number;
  /** Tablas de pesca de los estanques (día y noche). */
  poolLootTable: string;
  poolNightLootTable: string | null;
  /** Jarras y barriles por sala, que se rompen con un clic. */
  breakablesPerRoom: { min: number; max: number };
  /** Probabilidad de que una boca de sala lleve puerta cerrada (0 = ninguna). */
  doorChance: number;
  /** Probabilidad de que una sala esconda una emboscada que sale al entrar. */
  ambushChance: number;
  /** Sala del guardián con planta propia, en la otra punta del piso (MAZ-DISENO-01). */
  arena?: DungeonArenaDef;
}

/** Botín y sorpresas de las jarras y barriles. */
export interface DungeonBreakableDef {
  /** Probabilidad de que suelte monedas, y fracción de las monedas de un cofre del piso. */
  goldChance: number;
  goldScale: number;
  /** Tiradas de objetos (de la tabla del cofre del piso). */
  rolls: number;
  /** Probabilidad de que salga un bicho al romperla. */
  monsterChance: number;
}

export interface DungeonLightDef {
  ambient: number;
  skyColor: Rgb;
  groundColor: Rgb;
  sun: number;
  sunColor: Rgb;
  fogDensity: number;
  fogColor: Rgb;
  torch: { color: Rgb; intensity: number; range: number; flicker: number };
  playerLight: { color: Rgb; intensity: number; range: number };
  /** Una antorcha cada tantas baldosas de pared de sala. */
  torchEvery: number;
}

/** Llave para entrar desde el mundo abierto (o null = entrada libre). */
export interface DungeonKeyDef {
  itemId: string;
  /** Se gasta al entrar. */
  consume: boolean;
  /** Dónde se consigue (se añade al aviso cuando falta). */
  hint: string;
}

export interface DungeonDef {
  /**
   * PN1-26 (creador 2026-12-18): id de la mazmorra (`crypt` = la Cripta de la Tulivieja). Es el que
   * llevan el evento `enterDungeon` y el guardado.
   */
  id: string;
  /**
   * Mapa aparte en el que está su boca (`navidad`), o null si está en el mundo abierto. Las de un mapa
   * aparte no dejan boca, plataforma ni marca en el mundo: las dibuja ese mapa.
   */
  mapa: string | null;
  /** Carpeta de `data/dungeons/` con los mapas de sus pisos (y, si es la de la Cripta, sus pisos a mano). */
  maps: string;
  /** PNJ que abre la boca (se le habla al pulsarla); null = la boca se cruza sin hablar con nadie. */
  entranceNpc: string | null;
  /** ISLA-NAV-01: vecino que espera en el último piso, junto al jefe, y saca a la boca al hablarle (`salida` en npcs.json); null = nadie. */
  exitNpc: string | null;
  /** CLA-CRIPTA2: ¿se ponen en cada piso el mercader y el guía de la Cripta? */
  staff: boolean;
  name: string;
  key: DungeonKeyDef | null;
  seed: number;
  tileSize: number;
  wallHeight: number;
  corridorWidth: number;
  entrance: { x: number; y: number; facingDeg: number; reach: number };
  /** Distancia (m) a la que se usa una escalera o se abre un cofre. */
  interactReach: number;
  /**
   * MUN-PERSIST-01 (creador 2026-12-13): segundos tras dejar un piso antes de que vuelva a poblarse.
   * Antes de ese tiempo el piso se encuentra como se dejó (vivos y muertos). Cifra PROPUESTA.
   */
  floorRespawnSeconds: number;
  camera: { distance: number; maxDistance: number };
  light: DungeonLightDef;
  chest: { goldPerFloor: number; extraRollsPerFloor: number };
  breakable: DungeonBreakableDef;
  themes: Record<string, DungeonThemeDef>;
  /** Orden de temas: el piso n usa `themeCycle[(n − 1) mod largo]` (DUN-TEMA-01). Vacío = cada piso su `theme`. */
  themeCycle: string[];
  decor: DungeonDecorDef;
  floors: DungeonFloorDef[];
}

function rgb(r: Reader, o: Record<string, unknown>, key: string): Rgb {
  const v = r.arr(o, key);
  if (v.length !== 3 || v.some((c) => typeof c !== 'number' || c < 0 || c > 1)) r.fail(key, 'se esperaba [r, g, b] con valores 0–1');
  return v as Rgb;
}

function range(r: Reader, o: Record<string, unknown>, key: string, min: number, max: number): { min: number; max: number } {
  const c = r.child(key);
  const v = c.obj(o[key]);
  const lo = c.num(v, 'min', { int: true, min, max });
  return { min: lo, max: c.num(v, 'max', { int: true, min: lo, max }) };
}

/** Un tramo de los pisos profundos: la familia de monstruos de una franja de niveles. */
interface DeepTier {
  fromLevel: number;
  theme: string;
  spawns: DungeonFloorDef['spawns'];
  chestTable: string;
  guardian: string;
  guardianSize?: number;
  poolLootTable: string;
  poolNightLootTable: string | null;
  arena?: DungeonArenaDef;
}

/** Crecimiento lineal con tope: start + perFloor · k, entero. */
const grow = (g: { start: number; perFloor: number; max: number }, k: number): number => Math.min(g.max, Math.round(g.start + g.perFloor * k));

/**
 * F25: pisos generados por tramos (cifras PROPUESTA de `data/dungeon.json` → `deep`). Devuelve
 * los pisos desde el número `first + 1` hasta `deep.floors`.
 */
export function parseDeep(r: Reader, raw: unknown, first: number, themes: readonly string[], archetypes: readonly string[], lootTables: readonly string[]): DungeonFloorDef[] {
  const o = r.obj(raw);
  const total = r.num(o, 'floors', { int: true, min: first, max: 200 });
  const growth = (key: string, min: number, max: number): { start: number; perFloor: number; max: number } => {
    const c = r.child(key);
    const v = c.obj(o[key]);
    return { start: c.num(v, 'start', { min, max }), perFloor: c.num(v, 'perFloor', { min: 0, max: 10 }), max: c.num(v, 'max', { int: true, min, max }) };
  };
  const size = growth('size', 16, 128);
  const rooms = growth('rooms', 2, 30);
  const firstLevel = r.num(o, 'firstLevel', { int: true, min: 1, max: 100 });
  const levelPerFloor = r.num(o, 'levelPerFloor', { min: 0, max: 5 });
  const levelSpread = r.num(o, 'levelSpread', { int: true, min: 0, max: 20 });
  const roomSize = range(r, o, 'roomSize', 3, 20);
  const enemiesPerRoom = range(r, o, 'enemiesPerRoom', 0, 12);
  const extraLinks = r.num(o, 'extraLinks', { int: true, min: 0, max: 10 });
  const chests = r.num(o, 'chests', { int: true, min: 0, max: 10 });
  const every = r.num(o, 'guardianEvery', { int: true, min: 1, max: 100 });
  const guardianBonus = r.num(o, 'guardianLevelBonus', { int: true, min: 0, max: 20 });
  const pools = o['pools'] === undefined ? { start: 0, perFloor: 0, max: 0 } : growth('pools', 0, 8);
  const breakablesPerRoom = o['breakablesPerRoom'] === undefined ? { min: 0, max: 0 } : range(r, o, 'breakablesPerRoom', 0, 12);
  const doorChance = r.num(o, 'doorChance', { min: 0, max: 1, def: 0 });
  const ambushChance = r.num(o, 'ambushChance', { min: 0, max: 1, def: 0 });
  const tiers: DeepTier[] = r.arr(o, 'tiers').map((tv, i) => {
    const c = r.child(`tiers[${i}]`);
    const t = c.obj(tv);
    const spawns = c.arr(t, 'spawns').map((sv, k) => {
      const sc = c.child(`spawns[${k}]`);
      const s = sc.obj(sv);
      return { archetype: sc.str(s, 'archetype', archetypes), weight: sc.num(s, 'weight', { min: 0.01 }), levelBonus: sc.num(s, 'levelBonus', { int: true, min: 0, max: 20, def: 0 }) };
    });
    if (spawns.length === 0) c.fail('spawns', 'hace falta al menos un monstruo');
    const poolLootTable = t['poolLootTable'] === undefined ? 'fishing_meadow' : c.str(t, 'poolLootTable', lootTables);
    const poolNightLootTable = t['poolNightLootTable'] === undefined ? (poolLootTable === 'fishing_meadow' ? 'fishing_meadow_night' : null) : t['poolNightLootTable'] === null ? null : c.str(t, 'poolNightLootTable', lootTables);
    return { fromLevel: c.num(t, 'fromLevel', { int: true, min: 1, max: 100 }), theme: c.str(t, 'theme', themes), spawns, chestTable: c.str(t, 'chestTable', lootTables), guardian: c.str(t, 'guardian', archetypes), ...(t['guardianSize'] === undefined ? {} : { guardianSize: c.num(t, 'guardianSize', { min: 1, max: 4 }) }), poolLootTable, poolNightLootTable, ...(t['arena'] === undefined ? {} : { arena: parseArena(c.child('arena'), t['arena']) }) };
  });
  if (tiers.length === 0) r.fail('tiers', 'hace falta al menos un tramo');
  for (let i = 1; i < tiers.length; i++) if (tiers[i]!.fromLevel <= tiers[i - 1]!.fromLevel) r.fail(`tiers[${i}].fromLevel`, 'los tramos van de menor a mayor');
  const out: DungeonFloorDef[] = [];
  for (let n = first + 1; n <= total; n++) {
    const k = n - (first + 1);
    const levelMin = Math.min(100, Math.round(firstLevel + levelPerFloor * k));
    const levelMax = Math.min(100, levelMin + levelSpread);
    const tier = [...tiers].reverse().find((t) => t.fromLevel <= levelMin) ?? tiers[0]!;
    const side = grow(size, k);
    const roomCount = grow(rooms, k);
    const guarded = n % every === 0 || n === total;
    out.push({
      theme: tier.theme,
      cols: side,
      rows: side,
      rooms: { min: roomCount, max: Math.min(30, roomCount + 2) },
      roomSize,
      extraLinks,
      levelMin,
      levelMax,
      enemiesPerRoom,
      spawns: tier.spawns,
      chests,
      chestTable: tier.chestTable,
      guardian: guarded ? { archetype: tier.guardian, level: Math.min(100, levelMax + guardianBonus), ...(tier.guardianSize ? { size: tier.guardianSize } : {}) } : null,
      pools: grow(pools, k),
      poolLootTable: tier.poolLootTable,
      poolNightLootTable: tier.poolNightLootTable,
      breakablesPerRoom,
      doorChance,
      ambushChance,
      ...(guarded && tier.arena ? { arena: tier.arena } : {}),
    });
  }
  return out;
}

/**
 * `archetypes` y `lootTables` son los ids que existen (data/enemies.json y
 * data/rpg/loot.json): un nombre mal escrito falla al cargar.
 */
export function parseDungeon(raw: unknown, archetypes: readonly string[], lootTables: readonly string[], items?: readonly string[]): DungeonDef {
  const r = new Reader('dungeon.json');
  const o = r.obj(raw);
  const tileSize = r.num(o, 'tileSize', { min: 0.5, max: 4 });
  const corridorWidth = r.num(o, 'corridorWidth', { int: true, min: 1, max: 4 });
  const ec = r.child('entrance');
  const e = ec.obj(o['entrance']);
  const cc = r.child('camera');
  const cam = cc.obj(o['camera']);
  const lc = r.child('light');
  const l = lc.obj(o['light']);
  const tc = lc.child('torch');
  const t = tc.obj(l['torch']);
  const pc = lc.child('playerLight');
  const pl = pc.obj(l['playerLight']);
  const chc = r.child('chest');
  const ch = chc.obj(o['chest']);
  const bkc = r.child('breakable');
  const bk = o['breakable'] === undefined ? {} : bkc.obj(o['breakable']);

  const themes: Record<string, DungeonThemeDef> = {};
  const thc = r.child('themes');
  const th = thc.obj(o['themes']);
  for (const id of Object.keys(th)) {
    if (id.startsWith('_')) continue;
    const c = thc.child(id);
    const v = c.obj(th[id]);
    const entry: DungeonThemeDef = { id, floor: rgb(c, v, 'floor'), floorVariation: c.num(v, 'floorVariation', { min: 0, max: 0.5 }), wall: rgb(c, v, 'wall'), wallTop: rgb(c, v, 'wallTop') };
    if (v['floorTex'] !== undefined) entry.floorTex = c.str(v, 'floorTex');
    if (v['wallTex'] !== undefined) entry.wallTex = c.str(v, 'wallTex');
    if (v['kit'] !== undefined) entry.kit = c.str(v, 'kit');
    if (v['torchColor'] !== undefined) entry.torchColor = rgb(c, v, 'torchColor');
    if (v['fogColor'] !== undefined) entry.fogColor = rgb(c, v, 'fogColor');
    if (v['natural'] !== undefined) entry.natural = v['natural'] === true;
    if (v['accent'] !== undefined) entry.accent = rgb(c, v, 'accent');
    themes[id] = entry;
  }
  const cyc = o['themeCycle'] === undefined ? [] : r.arr(o, 'themeCycle');
  const themeCycle = cyc.map((_, i) => r.child('themeCycle').str(cyc as unknown as Record<string, unknown>, String(i), Object.keys(themes)));
  const dc = r.child('decor');
  const dv = o['decor'] === undefined ? { per100Cells: 0, pieces: [] } : dc.obj(o['decor']);
  const decorPieces = (list: readonly unknown[], where: string): DungeonDecorPieceDef[] =>
    list.map((raw, i) => {
      const pc2 = dc.child(`${where}[${i}]`);
      const pv = pc2.obj(raw);
      const fpc = pc2.child('footprint');
      const fp = pc2.arr(pv, 'footprint');
      if (fp.length !== 2) pc2.fail('footprint', 'se esperaba [ancho, fondo]');
      const footprint: [number, number] = [fpc.num(fp as unknown as Record<string, unknown>, '0', { min: 0.05, max: 1.5 }), fpc.num(fp as unknown as Record<string, unknown>, '1', { min: 0.05, max: 1.5 })];
      return { piece: pc2.str(pv, 'piece'), weight: pc2.num(pv, 'weight', { min: 0.01 }), solid: pv['solid'] === true, corner: pv['corner'] === true, footprint, lift: pc2.num(pv, 'lift', { min: 0, max: 5, def: 0 }) };
    });
  const byThemeRaw = dv['byTheme'] === undefined ? {} : dc.child('byTheme').obj(dv['byTheme']);
  const byTheme: Record<string, DungeonDecorPieceDef[]> = {};
  for (const id of Object.keys(byThemeRaw)) {
    if (!themes[id]) dc.fail('byTheme', `tema desconocido: ${id}`);
    byTheme[id] = decorPieces(dc.child('byTheme').arr(byThemeRaw, id), `byTheme.${id}`);
  }
  const decor: DungeonDecorDef = {
    per100Cells: dc.num(dv, 'per100Cells', { min: 0, max: 20, def: 0 }),
    pieces: dv['pieces'] === undefined ? [] : decorPieces(dc.arr(dv, 'pieces'), 'pieces'),
    byTheme,
  };

  const floors = r.arr(o, 'floors').map((raw, i): DungeonFloorDef => {
    const c = r.child(`floors[${i}]`);
    const f = c.obj(raw);
    const theme = c.str(f, 'theme', Object.keys(themes));
    const cols = c.num(f, 'cols', { int: true, min: 16, max: 128 });
    const rows = c.num(f, 'rows', { int: true, min: 16, max: 128 });
    const roomSize = range(c, f, 'roomSize', corridorWidth + 2, 20);
    const levelMin = c.num(f, 'levelMin', { int: true, min: 1, max: 200 });
    const spawns = c.arr(f, 'spawns').map((sv, k) => {
      const sc = c.child(`spawns[${k}]`);
      const s = sc.obj(sv);
      return { archetype: sc.str(s, 'archetype', archetypes), weight: sc.num(s, 'weight', { min: 0.01 }), levelBonus: sc.num(s, 'levelBonus', { int: true, min: 0, max: 20, def: 0 }) };
    });
    if (spawns.length === 0) c.fail('spawns', 'hace falta al menos un monstruo');
    let guardian: DungeonFloorDef['guardian'] = null;
    if (f['guardian'] !== null && f['guardian'] !== undefined) {
      const gc = c.child('guardian');
      const g = gc.obj(f['guardian']);
      guardian = { archetype: gc.str(g, 'archetype', archetypes), level: gc.num(g, 'level', { int: true, min: 1, max: 200 }), ...(g['size'] === undefined ? {} : { size: gc.num(g, 'size', { min: 1, max: 4 }) }) };
    }
    return {
      theme,
      cols,
      rows,
      rooms: range(c, f, 'rooms', 2, 30),
      roomSize,
      extraLinks: c.num(f, 'extraLinks', { int: true, min: 0, max: 10 }),
      levelMin,
      levelMax: c.num(f, 'levelMax', { int: true, min: levelMin, max: 200 }),
      enemiesPerRoom: range(c, f, 'enemiesPerRoom', 0, 12),
      spawns,
      chests: c.num(f, 'chests', { int: true, min: 0, max: 10 }),
      chestTable: c.str(f, 'chestTable', lootTables),
      guardian,
      pools: c.num(f, 'pools', { int: true, min: 0, max: 8, def: 0 }),
      poolLootTable: f['poolLootTable'] === undefined ? 'fishing_meadow' : c.str(f, 'poolLootTable', lootTables),
      poolNightLootTable: f['poolNightLootTable'] === undefined ? 'fishing_meadow_night' : f['poolNightLootTable'] === null ? null : c.str(f, 'poolNightLootTable', lootTables),
      breakablesPerRoom: f['breakablesPerRoom'] === undefined ? { min: 0, max: 0 } : range(c, f, 'breakablesPerRoom', 0, 12),
      doorChance: c.num(f, 'doorChance', { min: 0, max: 1, def: 0 }),
      ambushChance: c.num(f, 'ambushChance', { min: 0, max: 1, def: 0 }),
      ...(f['arena'] === undefined ? {} : { arena: parseArena(c.child('arena'), f['arena']) }),
    };
  });
  if (floors.length === 0) r.fail('floors', 'hace falta al menos un piso');
  // F25: los pisos profundos se generan detrás de los hechos a mano. Un guardián ya no cierra
  // la mazmorra: guarda la escalera de su piso; solo el último piso no tiene bajada.
  if (o['deep'] !== undefined) floors.push(...parseDeep(r.child('deep'), o['deep'], floors.length, Object.keys(themes), archetypes, lootTables));

  let key: DungeonKeyDef | null = null;
  if (o['key'] !== undefined && o['key'] !== null) {
    const kc = r.child('key');
    const k = kc.obj(o['key']);
    key = { itemId: kc.str(k, 'itemId', items), consume: k['consume'] !== false, hint: k['hint'] === undefined ? '' : kc.str(k, 'hint') };
  }

  // PN1-26: sin `id`, el archivo es la Cripta, con sus valores de siempre.
  const id = o['id'] === undefined ? CRYPT_DUNGEON_ID : r.str(o, 'id');
  const crypt = id === CRYPT_DUNGEON_ID;
  if (!/^[a-z][a-z0-9_]*$/.test(id)) r.fail('id', 'se esperaba un id en minúsculas (a-z, 0-9, _)');
  return {
    id,
    maps: o['maps'] === undefined ? (crypt ? 'cripta-tulivieja' : id) : r.str(o, 'maps'),
    mapa: o['mapa'] === undefined || o['mapa'] === null ? null : r.str(o, 'mapa'),
    entranceNpc: o['entranceNpc'] === undefined ? (crypt ? 'crypt_warden' : null) : o['entranceNpc'] === null ? null : r.str(o, 'entranceNpc'),
    exitNpc: o['exitNpc'] === undefined || o['exitNpc'] === null ? null : r.str(o, 'exitNpc'),
    staff: o['staff'] === undefined ? crypt : typeof o['staff'] === 'boolean' ? o['staff'] : r.fail('staff', 'se esperaba true o false'),
    name: r.str(o, 'name'),
    key,
    seed: r.num(o, 'seed', { int: true, min: 0 }),
    tileSize,
    wallHeight: r.num(o, 'wallHeight', { min: 1, max: 10 }),
    corridorWidth,
    entrance: { x: ec.num(e, 'x'), y: ec.num(e, 'y'), facingDeg: ec.num(e, 'facingDeg'), reach: ec.num(e, 'reach', { min: 0.5, max: 10 }) },
    interactReach: r.num(o, 'interactReach', { min: 0.5, max: 10 }),
    floorRespawnSeconds: r.num(o, 'floorRespawnSeconds', { min: 0, max: 86400, def: 900 }),
    camera: { distance: cc.num(cam, 'distance', { min: 3 }), maxDistance: cc.num(cam, 'maxDistance', { min: 3 }) },
    light: {
      ambient: lc.num(l, 'ambient', { min: 0, max: 2 }),
      skyColor: rgb(lc, l, 'skyColor'),
      groundColor: rgb(lc, l, 'groundColor'),
      sun: lc.num(l, 'sun', { min: 0, max: 2 }),
      sunColor: rgb(lc, l, 'sunColor'),
      fogDensity: lc.num(l, 'fogDensity', { min: 0, max: 0.2 }),
      fogColor: rgb(lc, l, 'fogColor'),
      torch: { color: rgb(tc, t, 'color'), intensity: tc.num(t, 'intensity', { min: 0 }), range: tc.num(t, 'range', { min: 1 }), flicker: tc.num(t, 'flicker', { min: 0, max: 1 }) },
      playerLight: { color: rgb(pc, pl, 'color'), intensity: pc.num(pl, 'intensity', { min: 0 }), range: pc.num(pl, 'range', { min: 1 }) },
      torchEvery: lc.num(l, 'torchEvery', { int: true, min: 2, max: 40 }),
    },
    chest: { goldPerFloor: chc.num(ch, 'goldPerFloor', { min: 0, max: 10 }), extraRollsPerFloor: chc.num(ch, 'extraRollsPerFloor', { int: true, min: 0, max: 10 }) },
    breakable: {
      goldChance: bkc.num(bk, 'goldChance', { min: 0, max: 1, def: 0.5 }),
      goldScale: bkc.num(bk, 'goldScale', { min: 0, max: 1, def: 0.25 }),
      rolls: bkc.num(bk, 'rolls', { int: true, min: 0, max: 5, def: 1 }),
      monsterChance: bkc.num(bk, 'monsterChance', { min: 0, max: 1, def: 0 }),
    },
    themes,
    themeCycle,
    decor,
    floors: themeCycle.length ? floors.map((f, i) => ({ ...f, theme: themeCycle[i % themeCycle.length]! })) : floors,
  };
}

/** Id de la Cripta de la Tulivieja: la mazmorra de siempre, la que se usa cuando no se dice otra. */
export const CRYPT_DUNGEON_ID = 'crypt';

/** PN1-26: el resto de mazmorras (la Cripta vive en `data/dungeon.json`). */
const OTHER_DUNGEONS: readonly unknown[] = [cuevaCocuyosJson, navidadNacimientoJson, navidadRobadoJson, navidadHieloJson, islaDuendesJson, islaAdornosJson, islaEspejosJson, islaCumbreJson];

/** PN1-26: bocas en el mundo abierto de las demás mazmorras (sin validar el resto), para el asiento de su plataforma. */
export function otherDungeonEntrances(): { id: string; x: number; y: number }[] {
  return OTHER_DUNGEONS.flatMap((raw) => {
    const o = raw as { id: string; mapa?: string | null; entrance: { x: number; y: number } };
    if (o.mapa) return [];
    return { id: o.id, x: o.entrance.x, y: o.entrance.y };
  });
}

/**
 * PN1-26: todas las mazmorras por id, la Cripta la primera. Falla si dos comparten id o carpeta de
 * mapas (los pisos de una pisarían los de la otra).
 */
export function loadDungeons(data: GameData): Record<string, DungeonDef> {
  const archetypes = Object.keys(data.enemies.archetypes);
  const loot = Object.keys(data.rpg.lootTables);
  const items = Object.keys(data.rpg.items);
  return dungeonRegistry([loadDungeon(data), ...OTHER_DUNGEONS.map((raw) => parseDungeon(raw, archetypes, loot, items))]);
}

export function dungeonRegistry(list: readonly DungeonDef[]): Record<string, DungeonDef> {
  const out: Record<string, DungeonDef> = {};
  const maps = new Set<string>();
  for (const d of list) {
    if (out[d.id]) throw new Error(`[dungeons] dos mazmorras con el id «${d.id}»`);
    if (maps.has(d.maps)) throw new Error(`[dungeons] dos mazmorras con la carpeta de mapas «${d.maps}»`);
    out[d.id] = d;
    maps.add(d.maps);
  }
  if (!out[CRYPT_DUNGEON_ID]) throw new Error('[dungeons] falta la Cripta');
  return out;
}

/** `data/dungeon.json` validado contra los arquetipos y las tablas de botín cargados. */
export function loadDungeon(data: GameData): DungeonDef {
  return parseDungeon(dungeonJson, Object.keys(data.enemies.archetypes), Object.keys(data.rpg.lootTables), Object.keys(data.rpg.items));
}

/** Luz del piso con el color de antorcha y de niebla de su tema (DUN-TEMA-01). */
export function themedLight(light: DungeonLightDef, theme: DungeonThemeDef): DungeonLightDef {
  if (!theme.torchColor && !theme.fogColor) return light;
  return {
    ...light,
    fogColor: theme.fogColor ?? light.fogColor,
    torch: { ...light.torch, color: theme.torchColor ?? light.torch.color },
  };
}
