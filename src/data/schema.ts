// Tipos de datos ajustables y su parseo con validación. Todo número aquí es
// PROPUESTA: vive en `data/*.json`, no en el código.
import type { CameraTuning } from '../camera/types';
import type { CameraFeel } from '../camera/feel';
import type { PathDef } from '../sim/paths';
import type { SharedWorld, NavPaint, RectObstacle } from '../sim/navGrid';
import { ELEMENTS, type Element } from '../rpg/contracts';
import { Reader } from './validate';

export interface CameraDef {
  pitchDeg: number;
  yawDeg: number;
  distance: number;
  fovDeg: number;
  followLerpPerSecond: number;
  minDistance: number;
  maxDistance: number;
  /** Órbita con la rueda pulsada: límites de inclinación y sensibilidad. */
  minPitchDeg: number;
  maxPitchDeg: number;
  orbitDegPerPixel: number;
  invertX: boolean;
  invertY: boolean;
  /** Metros que la cámara se mantiene por encima del terreno. */
  groundClearance: number;
  /** Ajustes de los modos de cámara (giro de la inteligente, casilla de la estática…). */
  tuning: Partial<CameraTuning>;
  /** CAM-PUL-01: tacto (zoom suave, cámara baja, muros de interiores, fijado isométrico). */
  feel: Partial<CameraFeel>;
}

function parseCameraFeel(r: Reader, o: Record<string, unknown>): Partial<CameraFeel> {
  if (o['feel'] === undefined) return {};
  const c = r.child('feel');
  const f = c.obj(o['feel']);
  const out: Partial<CameraFeel> = {};
  const opt = (key: keyof CameraFeel, min: number, max: number): void => {
    if (f[key] !== undefined) out[key] = c.num(f, key, { min, max });
  };
  opt('zoomStepFactor', 1.01, 2);
  opt('zoomKeyNotchesPerSecond', 0.5, 30);
  opt('zoomRate', 0.5, 40);
  opt('lowPitchStartDeg', -30, 60);
  opt('lowLookLift', 0, 5);
  opt('lowGroundClearance', 0.05, 5);
  opt('interiorMinDistance', 1, 60);
  opt('interiorMaxDistance', 2, 120);
  opt('wallLiftMaxDeg', 0, 80);
  opt('wallLiftRate', 0.1, 30);
  opt('wallLiftUpRate', 0.1, 60);
  opt('followMinSpeed', 0, 20);
  opt('lockPitchDeg', 10, 89);
  opt('lockDistance', 2, 120);
  opt('lockTargetWeight', 0, 0.5);
  opt('lockMaxRange', 0, 200);
  return out;
}

function parseCameraTuning(r: Reader, o: Record<string, unknown>): Partial<CameraTuning> {
  if (o['tuning'] === undefined) return {};
  const c = r.child('tuning');
  const t = c.obj(o['tuning']);
  return {
    smartTurnRateDeg: c.num(t, 'smartTurnRateDeg', { min: 0, max: 360 }),
    manualPauseSeconds: c.num(t, 'manualPauseSeconds', { min: 0, max: 60 }),
    zoneCellSize: c.num(t, 'zoneCellSize', { min: 4, max: 256 }),
  };
}

export function parseCamera(raw: unknown): CameraDef {
  const r = new Reader('camera.json');
  const o = r.obj(raw);
  const minDistance = r.num(o, 'minDistance', { min: 1 });
  const maxDistance = r.num(o, 'maxDistance', { min: minDistance });
  // CAM-PUL-01: la inclinación puede ser negativa (cámara al ras mirando hacia arriba).
  const minPitchDeg = r.num(o, 'minPitchDeg', { min: -30, max: 89, def: 15 });
  const maxPitchDeg = r.num(o, 'maxPitchDeg', { min: minPitchDeg, max: 89, def: 80 });
  const bool = (key: string): boolean => {
    const v = o[key];
    if (v === undefined) return false;
    if (typeof v !== 'boolean') r.fail(key, `se esperaba true o false (llegó ${JSON.stringify(v)})`);
    return v as boolean;
  };
  return {
    pitchDeg: r.num(o, 'pitchDeg', { min: minPitchDeg, max: maxPitchDeg }),
    yawDeg: r.num(o, 'yawDeg', { min: -360, max: 360 }),
    distance: r.num(o, 'distance', { min: minDistance, max: maxDistance }),
    fovDeg: r.num(o, 'fovDeg', { min: 10, max: 120 }),
    followLerpPerSecond: r.num(o, 'followLerpPerSecond', { min: 0.1 }),
    minDistance,
    maxDistance,
    minPitchDeg,
    maxPitchDeg,
    orbitDegPerPixel: r.num(o, 'orbitDegPerPixel', { min: 0.01, max: 5, def: 0.3 }),
    invertX: bool('invertX'),
    invertY: bool('invertY'),
    groundClearance: r.num(o, 'groundClearance', { min: 0, max: 20, def: 1.5 }),
    tuning: parseCameraTuning(r, o),
    feel: parseCameraFeel(r, o),
  };
}

export interface LoadTestDef {
  seed: number;
  speed: number;
  radius: number;
  minSpawnDistance: number;
  repathSeconds: number;
  maxRepathsPerTick: number;
}

export function parseLoadTest(raw: unknown): LoadTestDef {
  const r = new Reader('loadtest.json');
  const o = r.obj(raw);
  return {
    seed: r.num(o, 'seed', { int: true, min: 0 }),
    speed: r.num(o, 'speed', { min: 0.1, max: 50 }),
    radius: r.num(o, 'radius', { min: 0.05, max: 3 }),
    minSpawnDistance: r.num(o, 'minSpawnDistance', { min: 0 }),
    repathSeconds: r.num(o, 'repathSeconds', { min: 0.05 }),
    maxRepathsPerTick: r.num(o, 'maxRepathsPerTick', { int: true, min: 1 }),
  };
}

export interface ZoneDef {
  width: number;
  depth: number;
  cellSize: number;
  navRadius: number;
  playerStart: { x: number; y: number };
  playerSpeed: number;
  playerRadius: number;
  holdRepathSeconds: number;
  obstacles: RectObstacle[];
  /** Celdas pintadas a mano en el editor (data/navpaint.json, sólo en la zona continua). */
  navPaint?: NavPaint;
  /** Esquina de la zona; el mundo grande empieza en coordenadas negativas. */
  originX?: number;
  originY?: number;
  /** Caminos del mundo continuo: los recursos de oficio no caen encima (F12). */
  paths?: readonly PathDef[];
  shared?: SharedWorld;
}

export function parseZone(raw: unknown): ZoneDef {
  const r = new Reader('zone.json');
  const o = r.obj(raw);
  const width = r.num(o, 'width', { min: 10, max: 1000 });
  const depth = r.num(o, 'depth', { min: 10, max: 1000 });
  const playerStart = r.vec(o, 'playerStart');
  if (playerStart.x < 0 || playerStart.x > width || playerStart.y < 0 || playerStart.y > depth) {
    r.fail('playerStart', 'fuera de la zona');
  }
  const obstacles = r.arr(o, 'obstacles').map((v, i) => {
    const c = r.child(`obstacles[${i}]`);
    const ob = c.obj(v);
    return { x: c.num(ob, 'x'), y: c.num(ob, 'y'), w: c.num(ob, 'w', { min: 0.1 }), d: c.num(ob, 'd', { min: 0.1 }) };
  });
  return {
    width,
    depth,
    cellSize: r.num(o, 'cellSize', { min: 0.1, max: 4 }),
    navRadius: r.num(o, 'navRadius', { min: 0, max: 4 }),
    playerStart,
    playerSpeed: r.num(o, 'playerSpeed', { min: 0.1, max: 50 }),
    playerRadius: r.num(o, 'playerRadius', { min: 0.05, max: 3 }),
    holdRepathSeconds: r.num(o, 'holdRepathSeconds', { min: 0.016, max: 2 }),
    obstacles,
  };
}

/** Forma de un área de efecto sobre el plano XZ (ver `src/sim/shapes.ts`). */
export type ShapeDef =
  | { type: 'circle'; radius: number }
  | { type: 'cone'; length: number; angleDeg: number }
  | { type: 'line'; length: number; width: number }
  /** Cruz centrada en el origen: dos barras de `2·arm` de largo y `width` de ancho. */
  | { type: 'cross'; arm: number; width: number }
  | { type: 'square'; size: number }
  | { type: 'star'; arm: number; width?: number };

export function parseShape(r: Reader, raw: unknown): ShapeDef {
  const o = r.obj(raw);
  const type = r.str(o, 'type', ['circle', 'cone', 'line', 'cross', 'square', 'star']);
  if (type === 'cross') return { type, arm: r.num(o, 'arm', { min: 0.2, max: 30 }), width: r.num(o, 'width', { min: 0.1, max: 10 }) };
  if (type === 'star') return { type, arm: r.num(o, 'arm', { min: 0.2, max: 30 }), width: r.num(o, 'width', { min: 0.1, max: 10, def: 1 }) };
  if (type === 'square') return { type, size: r.num(o, 'size', { min: 0.2, max: 50 }) };
  if (type === 'circle') return { type, radius: r.num(o, 'radius', { min: 0.1, max: 50 }) };
  if (type === 'cone') return { type, length: r.num(o, 'length', { min: 0.1, max: 50 }), angleDeg: r.num(o, 'angleDeg', { min: 1, max: 360 }) };
  return { type: 'line', length: r.num(o, 'length', { min: 0.1, max: 100 }), width: r.num(o, 'width', { min: 0.05, max: 20 }) };
}

/** Daño = uniforme en [damageMin, damageMax], ×(1 + critBonus) si sale crítico. Nunca falla. */
export interface DamageDef {
  damageMin: number;
  damageMax: number;
  critChance: number;
  critBonus: number;
}

export function parseDamage(r: Reader, o: Record<string, unknown>, def?: number): DamageDef {
  const damageMin = r.num(o, 'damageMin', { min: 0, def });
  return {
    damageMin,
    damageMax: r.num(o, 'damageMax', { min: damageMin, def }),
    critChance: r.num(o, 'critChance', { min: 0, max: 1, def: 0 }),
    critBonus: r.num(o, 'critBonus', { min: 0, max: 10, def: 0 }),
  };
}

/** Ataque básico (combate v2): cargas que se recargan de una en una y un coste opcional. */
export interface BasicAttackDef {
  charges: number;
  rechargeSeconds: number;
  /** Recurso de la clase por golpe; `classCost` lo sustituye para una clase concreta. */
  resourceCost: number;
  /** Coste por golpe según la clase (id → recurso). Sin entrada, vale `resourceCost`. */
  classCost: Record<string, number>;
  /**
   * Un clic sigue golpeando al mismo objetivo mientras haya cargas, enfriamiento y recurso
   * (sin perseguir esperando recarga ni elegir otro al morir). `false`: un clic = un golpe.
   */
  autoRepeat: boolean;
}

/** Reglas de combate comunes del jugador; vida, recurso y estadísticas vienen de la clase (`data/rpg/classes.json`). */
export interface PlayerDef {
  basicAttack: BasicAttackDef;
  /** Distancia entre bordes hasta la que un golpe es cuerpo a cuerpo (contra). */
  meleeReach: number;
  /** Velocidad de los proyectiles teledirigidos de los enemigos. */
  homingSpeed: number;
  /** Segundos hasta que vuelve la mascota del amuleto si muere. */
  petRespawnSeconds: number;
  /** Radio (m) para atacar un enemigo al clic en el suelo cerca de él. */
  clickAttackRadius: number;
  /** Radio (m) para hablar con un PNJ al clic en el suelo cerca de él. */
  clickTalkRadius: number;
  /** Segundos de enfriamiento propio que puede faltarle a un hechizo para guardarlo en la cola. 0 = sin cola. */
  commandQueueWindow: number;
  /** Cuántos hechizos distintos caben en la cola. */
  commandQueueSize: number;
  /** Radio (m) de asistencia al apuntar. Si el cursor cae dentro de este radio de un enemigo, se pega al más cercano. 0 = desactivado. */
  aimAssistRadius: number;
  /** CAM-PUL-01: radio (m) alrededor del personaje en el que un clic no lo mueve. */
  clickDeadZone: number;
  /** CAM-PUL-01: al mantener el clic, metros que debe cambiar el destino para retrazar la ruta. */
  holdRepathMinDistance: number;
}

function parseClassCost(r: Reader, raw: unknown): Record<string, number> {
  if (raw === undefined) return {};
  const o = r.obj(raw);
  const out: Record<string, number> = {};
  for (const k of Object.keys(o)) if (!k.startsWith('_')) out[k] = r.num(o, k, { min: 0 });
  return out;
}

function parseFlag(r: Reader, o: Record<string, unknown>, key: string): boolean {
  const v = o[key];
  if (v === undefined) return false;
  if (typeof v !== 'boolean') r.fail(key, `se esperaba true o false (llegó ${JSON.stringify(v)})`);
  return v;
}

export function parsePlayer(raw: unknown): PlayerDef {
  const r = new Reader('player.json');
  const o = r.obj(raw);
  const bc = r.child('basicAttack');
  const b = bc.obj(o['basicAttack']);
  return {
    basicAttack: {
      charges: bc.num(b, 'charges', { int: true, min: 1, max: 20 }),
      rechargeSeconds: bc.num(b, 'rechargeSeconds', { min: 0.05, max: 30 }),
      resourceCost: bc.num(b, 'resourceCost', { min: 0, def: 0 }),
      classCost: parseClassCost(bc.child('classCost'), b['classCost']),
      autoRepeat: parseFlag(bc, b, 'autoRepeat'),
    },
    meleeReach: r.num(o, 'meleeReach', { min: 0.1, max: 10 }),
    homingSpeed: r.num(o, 'homingSpeed', { min: 1, max: 200 }),
    petRespawnSeconds: r.num(o, 'petRespawnSeconds', { min: 0, max: 600 }),
    clickAttackRadius: r.num(o, 'clickAttackRadius', { min: 0.1, max: 10 }),
    clickTalkRadius: r.num(o, 'clickTalkRadius', { min: 0.1, max: 10 }),
    commandQueueWindow: r.num(o, 'commandQueueWindow', { min: 0, max: 2, def: 0.3 }),
    commandQueueSize: r.num(o, 'commandQueueSize', { min: 1, max: 6, int: true, def: 3 }),
    aimAssistRadius: r.num(o, 'aimAssistRadius', { min: 0, max: 5, def: 1.5 }),
    clickDeadZone: r.num(o, 'clickDeadZone', { min: 0, max: 5, def: 0 }),
    holdRepathMinDistance: r.num(o, 'holdRepathMinDistance', { min: 0, max: 5, def: 0 }),
  };
}

/** Área de una habilidad: un objetivo, o una forma centrada en el jugador. */
export type AbilityArea = { type: 'single' } | ShapeDef;

/**
 * Resumen de un hechizo (o del ataque básico) con la forma del Slice 01, para
 * el HUD y el render. Lo construye `World.ability()` a partir de `SpellDef`.
 */
export interface AbilityDef extends DamageDef {
  id: string;
  label: string;
  resourceCost: number;
  cooldown: number;
  globalCooldown: number;
  castTime: number;
  range: number;
  area: AbilityArea;
}

export interface SummonDef {
  archetype: string;
  count: number;
  maxAlive: number;
  /** Distancia del punto de invocación al invocador, hacia el jugador. */
  distance: number;
  /** Dispersión de los esbirros alrededor del punto de invocación. */
  spread: number;
}

/** Combate táctico: trampa invisible que pone un enemigo (daño y `status` del ataque al pisarla). */
export interface EnemyTrapDef {
  radius: number;
  duration: number;
  /** Trampas vivas como mucho por enemigo; null = la regla de `data/rpg/tactics.json`. */
  maxActive: number | null;
  /** Distancia mínima a otra trampa enemiga; null = la regla de `data/rpg/tactics.json`. */
  minSpacing: number | null;
}

/** Estado que deja un ataque enemigo al conectar (id de `data/rpg/statuses.json`). */
export interface EnemyStatusOnHit {
  id: string;
  /** Segundos; null = la duración del estado. */
  duration: number | null;
}

export interface EnemyAttackDef extends DamageDef {
  /** Nombre que se enseña (aviso y registro); vacío en el ataque básico. */
  name: string;
  /** `trap` (combate táctico): pone una trampa invisible a sus pies que hace el daño y el estado del ataque a quien la pise. */
  effect: 'damage' | 'summon' | 'trap';
  /** Elemento del golpe; null = el de la ficha RPG del enemigo. */
  element: Element | null;
  /** Dónde se coloca el aviso: `self` sale del enemigo; `target` se centra en el jugador (sólo círculos). */
  placement: 'self' | 'target';
  /** Distancia mínima (entre bordes) para usarlo; 0 = ninguna. */
  minRange: number;
  /** Nivel del monstruo a partir del que lo usa (1 = siempre). */
  minLevel: number;
  /** REB-18: fase de jefe (`bossPhases.ts`, 0 = la primera) a partir de la que lo usa; 0 = siempre. */
  minPhase: number;
  status: EnemyStatusOnHit | null;
  range: number;
  cooldown: number;
  telegraphSeconds: number;
  attackSeconds: number;
  recoverSeconds: number;
  shape: ShapeDef;
  summon: SummonDef | null;
  /** Combate táctico: la trampa (sólo con `effect: 'trap'`). */
  trap: EnemyTrapDef | null;
  /** Combate v2: proyectil teledirigido a un objetivo (no se esquiva andando; sí con inmunidad o reenvío). */
  homing: boolean;
  /**
   * HZ-CONTROL: el cuerpo se mueve al final del aviso. `leap` cae en el centro del área fijada
   * (`placement: 'target'`); `charge` recorre su línea. null = golpea sin moverse.
   */
  move: 'leap' | 'charge' | null;
  /** HZ-CONTROL: metros que aparta al jugador al conectar; en negativo, lo atrae. 0 = no lo mueve. */
  push: number;
}

export interface EnemyLookDef {
  mesh: 'box' | 'cylinder' | 'cone' | 'sphere';
  color: [number, number, number];
  height: number;
}

/**
 * CARACTER-01: cuándo ataca un monstruo que te ve. `respectful`: no ataca a quien le saca
 * `respectLevelGap` niveles o más; `peaceful`: nunca. Los dos se defienden si les pegan (y su
 * grupo se suma). Sin el campo, agresivo: ataca en cuanto te ve, como siempre.
 */
export type EnemyTemper = 'respectful' | 'peaceful';

export interface ArchetypeDef {
  id: string;
  /** CARACTER-01; ausente = agresivo. */
  temper?: EnemyTemper;
  /** SACO-01: saco de práctica: no ataca ni muere, y vuelve entero a su sitio al dejar de pegarle. */
  training?: true;
  maxHealth: number;
  radius: number;
  speed: number;
  sightRange: number;
  leashRange: number;
  acquireSeconds: number;
  /** Distancia (entre bordes) a la que se para al perseguir; 0 = la del ataque. */
  preferredRange: number;
  /** Si el jugador está más cerca que esto, retrocede; 0 = nunca. */
  retreatRange: number;
  /** Daño de un solo golpe que provoca Stagger; 0 = inmune. */
  staggerDamage: number;
  staggerSeconds: number;
  corpseSeconds: number;
  look: EnemyLookDef;
  /** Ataque básico: lo usa cuando ningún hechizo está listo. */
  attack: EnemyAttackDef;
  /** Hechizos propios, por prioridad: usa el primero listo y a su alcance. */
  spells: EnemyAttackDef[];
  /** Se esconde tras atacar; la cercanía o el tiempo lo hacen reaparecer. */
  hide: { seconds: number; revealDistance: number } | null;
  /** Distancia máxima a la que recoge un objeto que ya está en el suelo. */
  stealLootRadius: number;
}

export interface EnemiesDef {
  repathSeconds: number;
  maxRepathsPerTick: number;
  /** CARACTER-01: niveles que el jugador debe sacar a un monstruo `respectful` para que no le ataque. */
  respectLevelGap?: number;
  archetypes: Record<string, ArchetypeDef>;
}

/**
 * HZ-NOM-01: una criatura que hereda los hechizos de su base les pone su nombre, en el mismo orden.
 * Los golpes pasan a ser del elemento de la criatura; daño, forma y tiempos son los heredados.
 * Con `{ name, status }` cambia además qué estado deja (una gota de escarcha no quema).
 */
function renameSpells(r: Reader, inherited: unknown, names: unknown): unknown[] {
  const spells = Array.isArray(inherited) ? (inherited as Record<string, unknown>[]) : [];
  const list = Array.isArray(names) ? (names as unknown[]) : [];
  return spells.map((spell, i) => {
    const n = list[i];
    if (n === undefined) return spell; // el recuento se comprueba en `parseEnemies`, tras leer la base
    const own = typeof n === 'string' ? { name: n } : r.obj(n);
    const { element: _element, ...rest } = spell;
    const out: Record<string, unknown> = { ...rest, name: own['name'] };
    if ('status' in own && own['status'] !== undefined) out['status'] = { ...(spell['status'] as object | undefined), id: own['status'] };
    return out;
  });
}

/**
 * Variantes por datos: un arquetipo con `base` copia el arquetipo base y
 * sustituye sólo lo que define; `look` y `attack` se mezclan campo a campo.
 */
function resolveVariants(r: Reader, archRaw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const resolve = (id: string, seen: string[]): Record<string, unknown> => {
    const c = r.child(id);
    const a = c.obj(archRaw[id]);
    if (a['base'] === undefined) return a;
    const baseId = String(a['base']);
    if (typeof a['base'] !== 'string' || !(baseId in archRaw) || baseId.startsWith('_')) c.fail('base', `arquetipo base desconocido "${baseId}"`);
    if (seen.includes(baseId)) c.fail('base', 'herencia circular');
    const b = resolve(baseId, [...seen, id]);
    const merged: Record<string, unknown> = { ...b, ...a };
    delete merged['base'];
    // CARACTER-01: el carácter es de cada monstruo; una variante no hereda el de su base.
    if (a['temper'] === undefined) delete merged['temper'];
    // HZ-CONTROL: `traitSpells` también es de cada monstruo; va antes que lo heredado.
    if (a['traitSpells'] === undefined) delete merged['traitSpells'];
    if (a['spellNames'] !== undefined) {
      if (a['spells'] !== undefined) c.fail('spellNames', 'sólo vale con los hechizos heredados de `base`');
      merged['spells'] = renameSpells(c.child('spellNames'), b['spells'], a['spellNames']);
    }
    delete merged['spellNames'];
    for (const k of ['look', 'attack']) {
      if (a[k] !== undefined) merged[k] = { ...c.child(k).obj(b[k]), ...c.child(k).obj(a[k]) };
    }
    return merged;
  };
  for (const id of Object.keys(archRaw)) out[id] = id.startsWith('_') ? archRaw[id] : resolve(id, [id]);
  return out;
}

function parseEnemyAttack(ac: Reader, raw: unknown, named = false): EnemyAttackDef {
  const at = ac.obj(raw);
  const effect = ac.str(at, 'effect', ['damage', 'summon', 'trap']) as EnemyAttackDef['effect'];
  let trap: EnemyTrapDef | null = null;
  if (effect === 'trap') {
    const tc = ac.child('trap');
    const t = tc.obj(at['trap']);
    trap = {
      radius: tc.num(t, 'radius', { min: 0.2, max: 5 }),
      duration: tc.num(t, 'duration', { min: 1, max: 600 }),
      maxActive: t['maxActive'] === undefined ? null : tc.num(t, 'maxActive', { int: true, min: 1, max: 20 }),
      minSpacing: t['minSpacing'] === undefined ? null : tc.num(t, 'minSpacing', { min: 0, max: 20 }),
    };
  }
  let summon: SummonDef | null = null;
  if (effect === 'summon') {
    const sc = ac.child('summon');
    const s = sc.obj(at['summon']);
    summon = {
      archetype: sc.str(s, 'archetype'),
      count: sc.num(s, 'count', { int: true, min: 1, max: 20 }),
      maxAlive: sc.num(s, 'maxAlive', { int: true, min: 1, max: 50 }),
      distance: sc.num(s, 'distance', { min: 0 }),
      spread: sc.num(s, 'spread', { min: 0 }),
    };
  }
  let status: EnemyStatusOnHit | null = null;
  if (at['status'] !== undefined) {
    const stc = ac.child('status');
    const so = stc.obj(at['status']);
    status = { id: stc.str(so, 'id'), duration: so['duration'] === undefined || so['duration'] === null ? null : stc.num(so, 'duration', { min: 0.1, max: 60 }) };
  }
  const shape = parseShape(ac.child('shape'), at['shape']);
  const placement = at['placement'] === undefined ? 'self' : (ac.str(at, 'placement', ['self', 'target']) as 'self' | 'target');
  if (placement === 'target' && shape.type !== 'circle') ac.fail('placement', '"target" sólo vale para círculos');
  const move = at['move'] === undefined ? null : (ac.str(at, 'move', ['leap', 'charge']) as 'leap' | 'charge');
  if (move === 'leap' && placement !== 'target') ac.fail('move', '"leap" necesita placement "target"');
  if (move === 'charge' && shape.type !== 'line') ac.fail('move', '"charge" necesita una línea');
  return {
    name: named ? ac.str(at, 'name') : at['name'] === undefined ? '' : ac.str(at, 'name'),
    effect,
    element: at['element'] === undefined ? null : (ac.str(at, 'element', ELEMENTS) as Element),
    placement,
    minRange: ac.num(at, 'minRange', { min: 0, def: 0 }),
    minLevel: ac.num(at, 'minLevel', { int: true, min: 1, max: 100, def: 1 }),
    minPhase: ac.num(at, 'minPhase', { int: true, min: 0, max: 3, def: 0 }),
    status,
    range: ac.num(at, 'range', { min: 0 }),
    cooldown: ac.num(at, 'cooldown', { min: 0 }),
    // Sin aviso no hay ataque justo: el mínimo evita un golpe sin telegraph.
    telegraphSeconds: ac.num(at, 'telegraphSeconds', { min: 0.1 }),
    attackSeconds: ac.num(at, 'attackSeconds', { min: 0 }),
    recoverSeconds: ac.num(at, 'recoverSeconds', { min: 0 }),
    shape,
    summon,
    trap,
    homing: at['homing'] === true,
    move,
    push: ac.num(at, 'push', { min: -10, max: 10, def: 0 }),
    ...parseDamage(ac, at, effect === 'summon' ? 0 : undefined),
  };
}

export function parseEnemies(raw: unknown): EnemiesDef {
  const r = new Reader('enemies.json');
  const o = r.obj(raw);
  const archRaw = resolveVariants(r.child('archetypes'), r.child('archetypes').obj(o['archetypes']));
  const archetypes: Record<string, ArchetypeDef> = {};
  for (const [id, v] of Object.entries(archRaw)) {
    if (id.startsWith('_')) continue;
    const c = r.child(`archetypes.${id}`);
    const a = c.obj(v);
    const lc = c.child('look');
    const look = lc.obj(a['look']);
    const color = lc.arr(look, 'color');
    if (color.length !== 3 || color.some((x) => typeof x !== 'number' || x < 0 || x > 1)) lc.fail('color', 'se esperaban 3 números en [0, 1]');
    // `damageScale` (familias de franjas altas): multiplica el daño del básico y de todos los hechizos, propios o heredados.
    const k = c.num(a, 'damageScale', { min: 0.01, max: 10000, def: 1 });
    const scaled = (at: EnemyAttackDef): EnemyAttackDef => (k === 1 || at.effect === 'summon' ? at : { ...at, damageMin: at.damageMin * k, damageMax: at.damageMax * k });
    const temper = a['temper'] === undefined || a['temper'] === 'aggressive' ? undefined : (c.str(a, 'temper', ['aggressive', 'respectful', 'peaceful']) as EnemyTemper);
    archetypes[id] = {
      id,
      ...(temper ? { temper } : {}),
      ...(a['training'] === true ? { training: true as const } : {}),
      maxHealth: c.num(a, 'maxHealth', { min: 1 }),
      radius: c.num(a, 'radius', { min: 0.1, max: 3 }),
      speed: c.num(a, 'speed', { min: 0, max: 50 }),
      sightRange: c.num(a, 'sightRange', { min: 0 }),
      leashRange: c.num(a, 'leashRange', { min: 1 }),
      acquireSeconds: c.num(a, 'acquireSeconds', { min: 0 }),
      preferredRange: c.num(a, 'preferredRange', { min: 0 }),
      retreatRange: c.num(a, 'retreatRange', { min: 0 }),
      staggerDamage: c.num(a, 'staggerDamage', { min: 0 }),
      staggerSeconds: c.num(a, 'staggerSeconds', { min: 0 }),
      corpseSeconds: c.num(a, 'corpseSeconds', { min: 0 }),
      look: {
        mesh: lc.str(look, 'mesh', ['box', 'cylinder', 'cone', 'sphere']) as EnemyLookDef['mesh'],
        color: color as [number, number, number],
        height: lc.num(look, 'height', { min: 0.2, max: 6 }),
      },
      attack: scaled(parseEnemyAttack(c.child('attack'), a['attack'])),
      spells: (['traitSpells', 'spells'] as const).flatMap((k) =>
        a[k] === undefined ? [] : c.arr(a, k).map((sp, i) => scaled(parseEnemyAttack(c.child(`${k}.${i}`), sp, true))),
      ),
      hide:
        a['hide'] === undefined
          ? null
          : (() => {
                const hc = c.child('hide');
                const h = hc.obj(a['hide']);
                return {
                  seconds: hc.num(h, 'seconds', { min: 0.1, max: 60 }),
                  revealDistance: hc.num(h, 'revealDistance', { min: 0.1, max: 50 }),
                };
            })(),
      stealLootRadius: c.num(a, 'stealLootRadius', { min: 0, max: 30, def: 0 }),
    };
  }
  const rawArchetypes = r.child('archetypes').obj(o['archetypes']) as Record<string, { base?: string; spellNames?: unknown[] } | undefined>;
  for (const [id, v] of Object.entries(archRaw)) {
    const names = rawArchetypes[id]?.spellNames;
    const count = names ? (v as { spells?: unknown[] }).spells?.length ?? 0 : 0;
    if (names && names.length !== count) r.fail(`archetypes.${id}.spellNames`, `hacen falta ${count} nombres, uno por hechizo heredado`);
  }
  for (const a of Object.values(archetypes)) {
    for (const [k, at] of [['attack', a.attack], ...a.spells.map((sp, i) => [`spells.${i}`, sp] as const)] as const) {
      const s = at.summon;
      if (s && !archetypes[s.archetype]) r.fail(`archetypes.${a.id}.${k}.summon.archetype`, `arquetipo desconocido "${s.archetype}"`);
    }
  }
  if (Object.keys(archetypes).length === 0) r.fail('archetypes', 'no hay ningún arquetipo');
  const respectful = Object.values(archetypes).some((a) => a.temper === 'respectful');
  if (respectful && o['respectLevelGap'] === undefined) r.fail('respectLevelGap', 'hace falta con arquetipos "respectful"');
  return {
    repathSeconds: r.num(o, 'repathSeconds', { min: 0.05 }),
    maxRepathsPerTick: r.num(o, 'maxRepathsPerTick', { int: true, min: 1 }),
    ...(o['respectLevelGap'] === undefined ? {} : { respectLevelGap: r.num(o, 'respectLevelGap', { int: true, min: 1, max: 100 }) }),
    archetypes,
  };
}

export interface SpawnDef {
  archetype: string;
  x: number;
  y: number;
}

export interface EncounterDef {
  spawns: SpawnDef[];
}

export function parseEncounter(raw: unknown, archetypes: Record<string, ArchetypeDef>, zone: ZoneDef): EncounterDef {
  const r = new Reader('encounter.json');
  const o = r.obj(raw);
  const spawns = r.arr(o, 'spawns').map((v, i) => {
    const c = r.child(`spawns[${i}]`);
    const s = c.obj(v);
    const archetype = c.str(s, 'archetype', Object.keys(archetypes));
    const x = c.num(s, 'x', { min: 0, max: zone.width });
    const y = c.num(s, 'y', { min: 0, max: zone.depth });
    return { archetype, x, y };
  });
  return { spawns };
}

/** Configuración del guardado (data/save.json). */
export interface SaveDef {
  /** Intervalo en segundos entre autoguardados silenciosos. */
  autosaveSeconds: number;
  /** Copiar el guardado anterior antes de sobrescribir una ranura. */
  backup: boolean;
}

export function parseSave(raw: unknown): SaveDef {
  const r = new Reader('save.json');
  const o = r.obj(raw);
  return {
    autosaveSeconds: r.num(o, 'autosaveSeconds', { min: 1, max: 3600, def: 5 }),
    backup: o['backup'] === true,
  };
}
