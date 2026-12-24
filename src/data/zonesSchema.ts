// Zonas con franja de niveles y escalado de monstruos por nivel
// (`data/zones.json`). Todo número es PROPUESTA y vive en los datos.
import { ELEMENTS, PRIMARY_STATS } from '../rpg/contracts';
import type { ArchetypeLevelsDef, LevelRange } from '../sim/levelRange';
import type { ArchetypeDef } from './schema';
import { Reader } from './validate';

/** Una pieza de zona en el plano XZ (metros). */
export type ZoneArea = { type: 'circle'; x: number; y: number; radius: number } | { type: 'rect'; x0: number; y0: number; x1: number; y1: number };

/** A qué hora puede nacer un monstruo de la tabla. */
export type SpawnTime = 'any' | 'day' | 'night';
export const SPAWN_TIMES: readonly SpawnTime[] = ['any', 'day', 'night'];

/** Clima de una zona: decide qué tiempo hace (data/weather.json). */
export type Climate = 'hot' | 'temperate' | 'cold';
export const CLIMATES: readonly Climate[] = ['hot', 'temperate', 'cold'];

/** Tiempos que conoce el juego (cada uno con su efecto y su render). */
export type WeatherKind = 'clear' | 'rain' | 'sun' | 'snow';
export const WEATHER_KINDS: readonly WeatherKind[] = ['clear', 'rain', 'sun', 'snow'];

export interface ZoneSpawnDef {
  archetype: string;
  weight: number;
  /** Niveles que se suman a la tirada de la franja (variantes más duras). */
  levelBonus: number;
  /** Sólo nace a esa hora (`any` = siempre). */
  time: SpawnTime;
  /**
   * LOBO-01 (creador, 2026-12-20, pregunta 13): metros mínimos desde el borde de cualquier camino
   * para que nazca este monstruo (el lobo alfa, lejos del camino). Sin él, el despeje general.
   */
  pathClearance?: number;
}

/**
 * PN1-26c: botín propio de la zona, aparte de la tabla del arquetipo. Cada monstruo
 * nacido en la zona tira `chance` (0–1) al morir; si sale, suelta una unidad de `itemId`.
 */
export interface ZoneDropDef {
  itemId: string;
  chance: number;
  /** PN1-26c: tras `pity` bichos seguidos sin soltarlo, el siguiente lo suelta seguro. Sin él, solo azar. */
  pity?: number;
}

/** Grupos de monstruos: entre min y max miembros a menos de `radius` m del ancla. */
export interface ZoneGroupDef {
  min: number;
  max: number;
  radius: number;
}

export interface LevelGradient {
  x: number;
  y: number;
  /** Hasta aquí, el nivel más bajo de la zona. */
  inner: number;
  /** Desde aquí, el más alto. */
  outer: number;
  /** Niveles arriba y abajo del que toca. */
  spread: number;
}

function parseGradient(c: Reader, raw: unknown): LevelGradient {
  const r = c.child('gradient');
  const o = r.obj(raw, 'gradient');
  const inner = r.num(o, 'inner', { min: 0 });
  return { x: r.num(o, 'x'), y: r.num(o, 'y'), inner, outer: r.num(o, 'outer', { min: inner + 1 }), spread: r.num(o, 'spread', { int: true, min: 0, max: 10 }) };
}

export interface LevelZoneDef {
  id: string;
  /** Prolonga otra zona: comparte su franja y su familia de monstruos. */
  extends?: string;
  name: string;
  /** Sin monstruos ni franja (el pueblo). */
  safe: boolean;
  climate: Climate;
  /** Pesos de tiempo propios de la zona (null = los de su clima en data/weather.json). */
  weather: Partial<Record<WeatherKind, number>> | null;
  /** Zona preparada para cuando el mundo crezca: dónde iría (sin áreas no se puebla). null = colocada. */
  planned: string | null;
  levelMin: number;
  levelMax: number;
  /** El nivel sube al alejarse de un punto: cerca del pueblo, lo más fácil. */
  gradient?: LevelGradient;
  /** Monstruos vivos por hectárea de suelo caminable de la zona. */
  density: number;
  /** Lo que tarda en volver un grupo tras caer su último miembro. */
  respawnSeconds: number;
  group: ZoneGroupDef;
  areas: ZoneArea[];
  spawns: ZoneSpawnDef[];
  /** PN1-26c: botín propio de la zona (p. ej. la llave de su mazmorra). */
  drops?: ZoneDropDef[];
}

/** curva(n) = (1 + linear·(n−1)) · (1 + compound)^(n−1). */
export interface LevelCurveDef {
  linear: number;
  compound: number;
}

export interface LevelScalingDef {
  maxHealth: LevelCurveDef;
  damage: LevelCurveDef;
  xp: LevelCurveDef;
  gold: LevelCurveDef;
  /** Una tirada de objeto más cada tantos niveles por encima del base (0 = nunca). */
  extraLootRollEvery: number;
  /** Estadística → cantidad por nivel por encima del base; `resist.*` = todas las resistencias. */
  flatPerLevel: Record<string, number>;
}

export interface LevelDifferenceDef {
  perLevel: number;
  maxBonus: number;
  maxPenalty: number;
}

export interface LevelColorDef {
  minDiff: number;
  color: string;
}

export interface ZonesDef {
  minSpawnDistance: number;
  /** Margen caminable adicional alrededor del radio de un grupo para que el combate no nazca encajonado. */
  combatClearance: number;
  /** Separación (m) de los puntos de muestra con los que se mide y se puebla cada zona. */
  sampleStep: number;
  /**
   * LOBO-01 (creador, 2026-12-20: «Los caminos entre misiones deben ser seguros»): ningún monstruo
   * de zona nace a menos de estos metros del borde de un camino de `terrain.json`; fuera de la vista
   * de quien va por él. 0 = sin despeje.
   */
  pathClearance: number;
  /** Segundos dentro de una zona nueva antes de anunciarla (evita parpadeos en el borde). */
  zoneDwellSeconds: number;
  /** Al anochecer, parte (0–1) de los grupos quietos y lejos del jugador se retira y vuelve con la tabla de noche. */
  nightSwap: number;
  scaling: LevelScalingDef;
  /** Rango de niveles y tamaño de cada monstruo (F20); sin él, la franja de la zona y tamaño fijo. */
  archetypeLevels?: ArchetypeLevelsDef;
  levelDifference: LevelDifferenceDef;
  levelColors: LevelColorDef[];
  zones: LevelZoneDef[];
}

/** Estadísticas que admite `flatPerLevel` (más `resist.*`). */
function flatStatKeys(): string[] {
  return [
    ...PRIMARY_STATS,
    'damagePercent',
    'critChance',
    'critBonus',
    'healthRegen',
    'moveSpeed',
    'resist.*',
    ...ELEMENTS.map((e) => `resist.${e}`),
    ...ELEMENTS.map((e) => `damage.${e}`),
  ];
}

function parseCurve(r: Reader, raw: unknown): LevelCurveDef {
  const o = r.obj(raw);
  return { linear: r.num(o, 'linear', { min: 0, max: 5 }), compound: r.num(o, 'compound', { min: 0, max: 1 }) };
}

function parseArea(r: Reader, raw: unknown): ZoneArea {
  const o = r.obj(raw);
  const type = r.str(o, 'type', ['circle', 'rect']);
  if (type === 'circle') return { type, x: r.num(o, 'x'), y: r.num(o, 'y'), radius: r.num(o, 'radius', { min: 0.5 }) };
  const x0 = r.num(o, 'x0');
  const y0 = r.num(o, 'y0');
  return { type: 'rect', x0, y0, x1: r.num(o, 'x1', { min: x0 + 0.5 }), y1: r.num(o, 'y1', { min: y0 + 0.5 }) };
}

/** Pesos de tiempo propios de una zona; la nieve sólo en zonas frías. */
function parseWeatherWeights(c: Reader, z: Record<string, unknown>, climate: Climate): Partial<Record<WeatherKind, number>> | null {
  if (z['weather'] === undefined) return null;
  const wc = c.child('weather');
  const wo = wc.obj(z['weather']);
  const out: Partial<Record<WeatherKind, number>> = {};
  for (const k of Object.keys(wo)) {
    if (k.startsWith('_')) continue;
    if (!(WEATHER_KINDS as readonly string[]).includes(k)) wc.fail(k, `tiempo desconocido (usa ${WEATHER_KINDS.join(', ')})`);
    out[k as WeatherKind] = wc.num(wo, k, { min: 0, max: 100 });
  }
  if ((out.snow ?? 0) > 0 && climate !== 'cold') wc.fail('snow', 'sólo nieva en zonas de clima "cold"');
  if (!Object.values(out).some((v) => v > 0)) wc.fail('weather', 'hace falta al menos un tiempo con peso');
  return out;
}

export function parseZones(raw: unknown, archetypes: Record<string, ArchetypeDef>): ZonesDef {
  const r = new Reader('zones.json');
  const o = r.obj(raw);
  const sc = r.child('scaling');
  const s = sc.obj(o['scaling']);
  const fc = sc.child('flatPerLevel');
  const flatRaw = fc.obj(s['flatPerLevel']);
  const allowed = flatStatKeys();
  const flatPerLevel: Record<string, number> = {};
  for (const k of Object.keys(flatRaw)) {
    if (k.startsWith('_')) continue;
    if (!allowed.includes(k)) fc.fail(k, `estadística no admitida (usa una de ${allowed.join(', ')})`);
    flatPerLevel[k] = fc.num(flatRaw, k, { min: -10, max: 10 });
  }
  const scaling: LevelScalingDef = {
    maxHealth: parseCurve(sc.child('maxHealth'), s['maxHealth']),
    damage: parseCurve(sc.child('damage'), s['damage']),
    xp: parseCurve(sc.child('xp'), s['xp']),
    gold: parseCurve(sc.child('gold'), s['gold']),
    extraLootRollEvery: sc.num(s, 'extraLootRollEvery', { int: true, min: 0, max: 100 }),
    flatPerLevel,
  };
  let archetypeLevels: ArchetypeLevelsDef | undefined;
  if (o['archetypeLevels'] !== undefined) {
    const ac = r.child('archetypeLevels');
    const al = ac.obj(o['archetypeLevels']);
    const rc = ac.child('ranges');
    const rr = al['ranges'] === undefined ? {} : rc.obj(al['ranges']);
    const ranges: Record<string, LevelRange> = {};
    for (const k of Object.keys(rr)) {
      if (k.startsWith('_')) continue;
      if (!archetypes[k]) rc.fail(k, 'arquetipo desconocido');
      const c = rc.child(k);
      const v = c.obj(rr[k]);
      const min = c.num(v, 'min', { int: true, min: 1, max: 200 });
      const max = c.num(v, 'max', { int: true, min, max: 200 });
      ranges[k] = { min, max };
    }
    const sizeMin = ac.num(al, 'sizeMin', { min: 0.3, max: 1 });
    archetypeLevels = {
      below: ac.num(al, 'below', { int: true, min: 0, max: 50 }),
      above: ac.num(al, 'above', { int: true, min: 0, max: 50 }),
      sizePerLevel: ac.num(al, 'sizePerLevel', { min: 0, max: 0.2 }),
      sizeMin,
      sizeMax: ac.num(al, 'sizeMax', { min: 1, max: 3 }),
      ranges,
    };
  }
  const dc = r.child('levelDifference');
  const d = dc.obj(o['levelDifference']);
  const levelDifference: LevelDifferenceDef = {
    perLevel: dc.num(d, 'perLevel', { min: 0, max: 1 }),
    maxBonus: dc.num(d, 'maxBonus', { min: 0, max: 10 }),
    maxPenalty: dc.num(d, 'maxPenalty', { min: 0, max: 0.95 }),
  };
  const levelColors = r.arr(o, 'levelColors').map((v, i) => {
    const c = r.child(`levelColors[${i}]`);
    const lc = c.obj(v);
    const color = c.str(lc, 'color');
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) c.fail('color', 'se esperaba un color #rrggbb');
    return { minDiff: c.num(lc, 'minDiff', { int: true }), color };
  });
  for (let i = 1; i < levelColors.length; i++) {
    if (levelColors[i]!.minDiff <= levelColors[i - 1]!.minDiff) r.fail(`levelColors[${i}].minDiff`, 'los umbrales deben ir de menor a mayor');
  }
  const ids = new Set<string>();
  const zones = r.arr(o, 'zones').map((v, i): LevelZoneDef => {
    const c = r.child(`zones[${i}]`);
    const z = c.obj(v);
    const id = c.str(z, 'id');
    if (ids.has(id)) c.fail('id', `id repetido "${id}"`);
    ids.add(id);
    const safe = z['safe'] === true;
    const planned = z['planned'] === undefined ? null : c.str(z, 'planned');
    const areas = c.arr(z, 'areas').map((a, k) => parseArea(c.child(`areas[${k}]`), a));
    if (areas.length === 0 && planned === null) c.fail('areas', 'una zona necesita al menos un área (o "planned" si espera a que el mundo crezca)');
    const name = c.str(z, 'name');
    const climate = (z['climate'] === undefined ? 'temperate' : c.str(z, 'climate', CLIMATES)) as Climate;
    const weather = parseWeatherWeights(c, z, climate);
    if (safe) {
      if (z['spawns'] !== undefined) c.fail('spawns', 'una zona segura no tiene monstruos');
      return { id, name, safe, climate, weather, planned, levelMin: 0, levelMax: 0, density: 0, respawnSeconds: 0, group: { min: 1, max: 1, radius: 0 }, areas, spawns: [] };
    }
    const levelMin = c.num(z, 'levelMin', { int: true, min: 1, max: 100 });
    const levelMax = c.num(z, 'levelMax', { int: true, min: levelMin, max: 100 });
    const spawns = c.arr(z, 'spawns').map((sp, k) => {
      const cc = c.child(`spawns[${k}]`);
      const so = cc.obj(sp);
      return {
        archetype: cc.str(so, 'archetype', Object.keys(archetypes)),
        weight: cc.num(so, 'weight', { min: 0.001 }),
        levelBonus: cc.num(so, 'levelBonus', { int: true, min: -20, max: 20, def: 0 }),
        time: (so['time'] === undefined ? 'any' : cc.str(so, 'time', SPAWN_TIMES)) as SpawnTime,
        ...(so['pathClearance'] === undefined ? {} : { pathClearance: cc.num(so, 'pathClearance', { min: 0, max: 200 }) }),
      };
    });
    if (spawns.length === 0) c.fail('spawns', 'una zona con franja necesita al menos un monstruo (o "safe": true)');
    if (!spawns.some((sp) => sp.time !== 'night')) c.fail('spawns', 'hace falta al menos un monstruo que nazca de día');
    if (!spawns.some((sp) => sp.time !== 'day')) c.fail('spawns', 'hace falta al menos un monstruo que nazca de noche');
    const gc = c.child('group');
    const go = gc.obj(z['group'] ?? { min: 1, max: 1, radius: 3 });
    const gmin = gc.num(go, 'min', { int: true, min: 1, max: 12 });
    const group = { min: gmin, max: gc.num(go, 'max', { int: true, min: gmin, max: 12 }), radius: gc.num(go, 'radius', { min: 0, max: 20 }) };
    return {
      id,
      name,
      safe,
      climate,
      weather,
      planned,
      levelMin,
      levelMax,
      density: c.num(z, 'density', { min: 0, max: 20 }),
      respawnSeconds: c.num(z, 'respawnSeconds', { min: 1, max: 3600 }),
      group,
      areas,
      spawns,
      ...(z['extends'] === undefined ? {} : { extends: c.str(z, 'extends') }),
      ...(z['gradient'] === undefined ? {} : { gradient: parseGradient(c, z['gradient']) }),
      ...(z['drops'] === undefined
        ? {}
        : {
            drops: c.arr(z, 'drops').map((d, k) => {
              const dc = c.child(`drops[${k}]`);
              const dobj = dc.obj(d);
              return {
                itemId: dc.str(dobj, 'itemId'),
                chance: dc.num(dobj, 'chance', { min: 0, max: 1 }),
                ...(dobj['pity'] === undefined ? {} : { pity: dc.num(dobj, 'pity', { int: true, min: 1 }) }),
              };
            }),
          }),
    };
  });
  return {
    minSpawnDistance: r.num(o, 'minSpawnDistance', { min: 0, max: 200 }),
    combatClearance: r.num(o, 'combatClearance', { min: 0, max: 10, def: 1.5 }),
    sampleStep: r.num(o, 'sampleStep', { min: 0.5, max: 16 }),
    pathClearance: r.num(o, 'pathClearance', { min: 0, max: 100, def: 0 }),
    zoneDwellSeconds: r.num(o, 'zoneDwellSeconds', { min: 0, max: 10, def: 0.6 }),
    nightSwap: r.num(o, 'nightSwap', { min: 0, max: 1, def: 0.35 }),
    scaling,
    ...(archetypeLevels ? { archetypeLevels } : {}),
    levelDifference,
    levelColors,
    zones,
  };
}
