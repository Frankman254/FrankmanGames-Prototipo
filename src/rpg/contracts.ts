// Contratos del Slice 03 (contenido RPG). Fijan la frontera entre la lógica
// (`src/rpg/`, rama `slice03-sistemas`) y la interfaz (`src/ui/menus/`, rama
// `slice03-interfaz`) para que ambas se construyan a la vez.
//
// Regla: este archivo sólo crece. Renombrar o quitar algo exige anotarlo en el
// handoff. Todo número de juego vive en `data/rpg/*.json` (PROPUESTA).
//
// Modelo: *definiciones* (inmutables, cargadas de datos, compartidas) frente a
// *instancias* (estado de partida). Una clase de personaje, un hechizo o un
// objeto nuevo es una entrada de datos más, no código nuevo; el código nuevo
// sólo hace falta para un *tipo* de efecto o una *conducta* de mascota nueva.

// ─── Estadísticas ───────────────────────────────────────────────────────────

import type { ChallengeResult } from './challenges';
import type { StrokeSave } from './strokes';
import type { SiteLogSave } from './siteLog';
import type { StatusFigures } from '../sim/figures';
import type { LoadoutPins, LoadoutSave, LoadoutView } from './loadouts';
import type { Appearance } from './appearance';
import type { MakeoverChange, MakeoverPart } from './makeover';
import type { SpectralSaveData } from './spectral';
import type { QuestPhaseDef } from './questGraph';
import type { ProfessionSave, ProfessionView } from './professions';
import type { FishCatalogEntry } from './fishCatalog';

export const ELEMENTS = ['earth', 'fire', 'air', 'water', 'frost', 'lightning'] as const;
export type Element = (typeof ELEMENTS)[number];

/** R10/V4: 8 primarias: 6 ofensivas (1:1 con elementos) + Vitalidad + Espíritu. */
export const PRIMARY_STATS = [
    'strength',
    'agility',
    'intellect',
    'calm',
    'flow',
    'will',
    'vitality',
    'spirit',
] as const;
export type PrimaryStat = (typeof PRIMARY_STATS)[number];

/** Todas las estadísticas que un modificador puede tocar. */
export type StatId =
    | PrimaryStat
    | 'maxHealth'
    | 'maxResource'
    | 'healthRegen'
    | 'resourceRegen'
    /** Potencia (creador, 2026-12-24): +N a cada característica elemental; 300 de potencia pega como +300 en las seis. */
    | 'power'
    /** % de daño de los monstruos (nivel y rango). Nunca lo dan hechizos ni objetos: los jugadores usan `power`. */
    | 'damagePercent'
    | 'weaponPower' // Potencia sólo para ataques básicos con arma
    | 'experienceGain' // % de XP de personaje; sólo equipo especializado y con coste de combate
    | 'critChance' // 0..1
    | 'critBonus' // +x al multiplicador de crítico
    | 'moveSpeed' // m/s
    | 'cooldownReduction' // 0..0.5
    | 'pickupRadius'
    | 'carryCapacity' // capacidad adicional de mochila, en Briznas
    /** Combate táctico: % que acorta los controles en tiempo real (agotamiento, embotamiento, desorientación). Tope en `data/rpg/tactics.json`. */
    | 'slowResist'
    /** Combate táctico V4: Placaje y Huida para retención determinista en tiempo real. */
    | 'tackle'
    | 'escape'
    /** Curación V4: Intelecto y bonos explícitos de curación. */
    | 'healingPower'
    /** Puntos de vida que se suman a cada cura (creador, 2026-12-30: «los sets no dan curas fijas»). */
    | 'flatHealing'
    /** Progresión V4: Hallazgo (Caudal), peso relativo de botín raro sin inflación. */
    | 'discovery'
    /** Combate táctico V4: Concentración (Voluntad), resistencia a fallos/retrasos por embotamiento. */
    | 'castStability'
    /** EQ-07 (creador, 2026-11-18): daño plano añadido a todos los elementos; solo piezas de Potencia (seis elementos). */
    | 'elementalDamage'
    /** Resistencia fija (creador, 2026-12-30: «resistencias fijas y %»): resta N a cada golpe recibido, tras el %, y nunca más de la mitad. */
    | 'ward'
    | `damage.${Element}` // daño plano añadido de ese elemento
    | `resist.${Element}`; // % de reducción de ese elemento (tope en datos)

/** flat se suma; percent multiplica el total por (1 + Σ%/100). */
export interface StatModifier {
    stat: StatId;
    op: 'flat' | 'percent';
    value: number;
    /** Quién lo aporta, para tooltips y para retirarlo: "item:<uid>", "status:<id>", "pet:<id>", "level", "set:<id>". */
    source: string;
}

export type StatBlock = Partial<Record<StatId, number>>;

// ─── Definiciones (datos) ───────────────────────────────────────────────────

export interface ResourceDef {
    id: string; // "vigor", "mana"…
    name: string;
    color: string; // CSS
    max: number;
    regenPerSecond: number;
}

export interface ClassDef {
    id: string;
    name: string;
    description: string;
    role: string; // texto libre: "cuerpo a cuerpo", "a distancia"…
    icon: string; // id de icono o emoji provisional
    resource: ResourceDef;
    baseStats: StatBlock;
    statsPerLevel: StatBlock;
    /** Elementos con bonificación de clase (+affinityBonus % de daño). */
    affinity: Element[];
    affinityBonus: number;
    startingSpells: string[];
    startingItems: { itemId: string; quantity: number }[];
    /** Hotbar inicial (huecos 1..6). */
    startingHotbar: (string | null)[];
    /** Añadido (rama A): estadística que multiplica `scaling` en daño y curación. Por defecto, la primaria más alta de `baseStats`. */
    mainStat?: PrimaryStat;
}

export type AreaDef =
    | { type: 'self' }
    | { type: 'single' } // objetivo bajo el cursor
    | { type: 'circle'; radius: number; atTarget: boolean }
    | { type: 'cone'; length: number; angleDeg: number }
    | { type: 'line'; length: number; width: number }
    /** P06: cruz centrada en el punto apuntado; `arm` = metros desde el centro a cada punta. */
    | { type: 'cross'; arm: number; width: number }
    | { type: 'square'; size: number; atTarget?: boolean }
    | { type: 'star'; arm: number; width?: number; atTarget?: boolean };

/** Tipos de efecto. Añadir uno = nueva subclase de `Effect` + entrada en el registro. */
export type EffectDef =
    | {
          type: 'damage';
          min: number;
          max: number;
          element: Element;
          scaling?: number;
          /** Daño adicional por nivel del lanzador (se suma a min/max antes de power). */ perLevel?: number;
          /** Parte del daño hecho que cura a quien pega: 0,5 = la mitad (creador, 2026-12-30). */
          lifesteal?: number;
      }
    | {
          type: 'heal';
          min: number;
          max: number;
          scaling?: number;
          /** Curación adicional por nivel del lanzador (se suma a min/max antes de power). */ perLevel?: number;
      }
    /**
     * `rankModifiers` sustituye los modificadores del estado por cifras escritas por rango;
     * `rankCounter` hace lo mismo con el % que devuelve una contra. Con ellos el crítico suma lo
     * que diga `crit` en vez de multiplicar.
     */
    | {
          type: 'status';
          statusId: string;
          duration?: number;
          chance?: number;
          rankModifiers?: RankModifier[];
          rankCounter?: RankValues;
      }
    | {
          type: 'shield';
          amount: number;
          duration: number;
          /** Daño adicional por nivel del lanzador (se suma a amount). */ perLevel?: number;
      }
    /** `perRank` (también en dash, pull y recoil): metros que suma cada rango por encima del 1. */
    | {
          type: 'knockback';
          distance: number;
          perRank?: number;
          /** Desde el centro del área, no desde el lanzador. */ fromCenter?: true;
      }
    | { type: 'dash'; distance: number; perRank?: number }
    | { type: 'teleport'; maxDistance: number }
    | {
          type: 'restoreResource';
          amount: number;
          /** % del recurso máximo, además de `amount` (BAL-RECURSO). */ percent?: number;
      }
    | { type: 'summon'; archetype: string; count: number; duration: number }
    /** Añadido (rama A): zona persistente que aplica `effects` a los enemigos dentro cada `every` s. En `summon`, `archetype` = id de `PetDef`. */
    /** `veil`: estado (con `conceal`) que lleva quien la puso y sus aliados mientras están dentro. */
    | { type: 'zone'; radius: number; duration: number; every: number; effects: EffectDef[]; veil?: string }
    // Combate v2: desplazamientos de los hechizos de clase (no hay evasión genérica).
    /** El lanzador aparece en el punto apuntado (a ≤ maxDistance), sin necesitar línea de visión. */
    | { type: 'blink'; maxDistance: number }
    /** Lanzador y objetivo intercambian sus posiciones. */
    | { type: 'swap' }
    /** El objetivo es atraído hacia el lanzador (como mucho `distance`; se para al tocarlo). */
    | {
          type: 'pull';
          distance: number;
          perRank?: number;
          /** Hacia el centro del área, no hacia el lanzador. */ toCenter?: true;
      }
    /** El lanzador sale despedido `distance` en sentido contrario al punto apuntado. */
    | { type: 'recoil'; distance: number; perRank?: number }
    /**
     * RD-06 (experimental): muro sólido temporal donde estaba el lanzador, de cara al punto
     * apuntado. Bloquea el paso y la línea de visión; los enemigos lo rodean. Ver `src/sim/walls.ts`.
     */
    | { type: 'wall'; length: number; thickness: number; duration: number }
    // Combate táctico.
    /**
     * Trampa invisible en el punto apuntado (o a los pies con área `self`). Se
     * dispara cuando un rival la pisa y le aplica `effects` (daño, estado, empuje,
     * atracción). `maxActive` por lanzador (la más vieja desaparece) y
     * `minSpacing` m con cualquier otra trampa del mismo bando; sin ellos, los de
     * `data/rpg/tactics.json`.
     */
    | { type: 'trap'; radius: number; duration: number; maxActive?: number; minSpacing?: number; effects: EffectDef[] }
    /** Revela las trampas rivales a ≤ radius m del punto apuntado (o del lanzador) durante `duration` s. */
    | { type: 'reveal'; radius: number; duration: number }
    /**
     * HZ-04b: Rebote — salta a `jumps` objetivos dentro de `radius` m del último
     * alcanzado. Si `onlyStatus` está, solo salta a quienes tienen ese estado.
     * `falloffPercent` reduce el daño en ese % por salto (1er salto = 100 %,
     * 2º = 100 − falloff, etc.). Sin `falloffPercent`, no baja.
     */
    | {
          type: 'chain';
          jumps: number;
          radius: number;
          onlyStatus?: string;
          falloffPercent?: number;
          /** Daño base que suma cada salto, acumulado (salto n: +n × valor). Creador 2026-11-20. */
          damagePerJump?: number;
      }
    /**
     * HZ-04b: Daño extra si el objetivo tiene un estado. `statusId` es el estado
     * requerido; `bonusDamage` se suma al daño base (antes de scaling).
     * Si `consume` es true, se gasta una acumulación del estado.
     */
    | { type: 'bonusVsStatus'; statusId: string; bonusDamage: number; consume?: boolean }
    /**
     * HZ-04b: Carga al lanzar — cada lanzamiento del mismo hechizo suma
     * `percent` % de daño al lanzador hasta `max` acumulaciones; caduca a los
     * `duration` s sin relanzarlo. Se ve como el estado `selfStack_<spellId>`
     * (el efecto lo crea si no existe).
     */
    | { type: 'selfStack'; percent: number; max: number; duration: number }
    /**
     * HZ-04b-potenciadores: más potencia (stat `power`, +N a cada elemento).
     * `value` = puntos de potencia; `duration` = segundos que dura el buff.
     */
    | { type: 'power'; value: number; duration: number }
    /**
     * HZ-04b-potenciadores: más probabilidad de crítico (stat `critChance`, en %).
     * `value` = % extra de crítico (0-100); `duration` = segundos.
     */
    | { type: 'critChance'; value: number; duration: number }
    /**
     * HZ-04b-potenciadores: más multiplicador de crítico (stat `critBonus`).
     * `value` = fracción extra al multiplicador (ej. 0,15 = +15 % de daño crítico);
     * `duration` = segundos.
     */
    | { type: 'critDamage'; value: number; duration: number }
    /**
     * HZ-04b-potenciadores: daño fijo añadido a todos los elementos del lanzador
     * (stat `elementalDamage`). `value` = daño plano; `duration` = segundos.
     * `perLevel` escala el daño fijo con el nivel del lanzador.
     */
    | { type: 'fixedDamage'; value: number; duration: number; perLevel?: number }
    /**
     * HZ-04b-potenciadores: daño de empuje. Cuando un empujado choca con un muro,
     * un obstáculo u otro cuerpo, recibe `value` de daño por metro que no pudo
     * recorrer. El daño es del elemento del hechizo. `duration` = segundos que
     * permanece activo el efecto (puede dispararse varias veces).
     * `perLevel` escala el daño por metro con el nivel del lanzador.
     */
    | { type: 'pushDamage'; value: number; duration: number; perLevel?: number }
    /**
     * HZ-04b-defensa: Dispel — quita los estados buff y los escudos del objetivo.
     * Si `kind` está, solo quita buffs o debuffs; sin él, quita todo lo que no sea
     * escudo. Si `statusId` está, solo quita ese estado.
     */
    | { type: 'dispel'; kind?: 'buff' | 'debuff'; statusId?: string }
    /**
     * HZ-04b-defensa: ShareDamage — un aliado (`targetId` en el contexto) recibe
     * `percent` % del daño que recibe el objetivo durante `duration` s.
     */
    | { type: 'shareDamage'; percent: number; duration: number };

/**
 * Valor escrito rango a rango, sin fórmula: `values[r − 1]` en el rango r (el último vale para los
 * que falten) y `crit` se SUMA si el lanzamiento es crítico (una cifra, o una por rango).
 */
export interface RankValues {
    values: number[];
    crit?: number | number[];
}

export interface RankModifier extends RankValues {
    stat: StatId;
    op: 'flat' | 'percent';
}

export interface SpellDef {
    id: string;
    name: string;
    description: string;
    icon: string;
    element: Element;
    /** Clase de origen; null = universal (pergaminos). Cualquier clase puede equiparlo (PROPUESTA). */
    classId: string | null;
    /** Nivel en que la clase de origen lo aprende automáticamente; 1 si falta. */
    unlockLevel?: number;
    resourceCost: number;
    cooldown: number;
    globalCooldown: number;
    castTime: number;
    range: number;
    area: AreaDef;
    /** Proyectil visible (null = instantáneo). */
    projectileSpeed: number | null;
    effects: EffectDef[];
    maxRank: number;
    /** Por rango por encima de 1: % extra de efectos numéricos y de coste, y % menos de enfriamiento. */
    perRank: { effectPercent: number; areaPercent?: number; cooldownPercent?: number };
    critChance: number;
    critBonus: number;
    tags: string[];
    /** Combate v2: un área también alcanza a aliados y mascotas (no al lanzador). Por defecto no. */
    friendlyFire?: boolean;
    /**
     * HZ-BUG-01: hechizo de apoyo de un blanco (`area: single`) que se lanza sobre un aliado
     * (mascota o compañero) o sobre uno mismo, nunca sobre un enemigo. Uno mismo siempre está al
     * alcance. Por defecto no.
     */
    allyTargetable?: boolean;
    /** Combate v2: se lanza sin pararse (y, con `castTime`, se carga andando). Por defecto no. */
    castWhileMoving?: boolean;
    /**
     * GCD-01 opción A (creador 2026-11-24): ni pone ni espera el enfriamiento global, así que se
     * lanza encima de otro hechizo. Por defecto no.
     */
    offGlobalCooldown?: boolean;
    /** Prueba/QA: no se aprende por clase, ni cae de cofre, ni lo venden; sólo se concede en dev. */
    devOnly?: boolean;
}

export interface StatusDef {
    id: string;
    name: string;
    description: string;
    icon: string;
    kind: 'buff' | 'debuff';
    duration: number;
    maxStacks: number;
    modifiers: Omit<StatModifier, 'source'>[];
    /** Efecto periódico (quemadura, regeneración…). */
    tick?: { every: number; effect: EffectDef };
    /** Control: impide moverse/lanzar. */
    control?: 'stun' | 'root' | 'silence';
    // Combate v2: mecánicas defensivas (sustituyen a la evasión genérica).
    /** Inmunidad: no recibe daño, perjuicios ni desplazamientos ajenos. */
    immune?: boolean;
    /** Reenvío: los hechizos de un objetivo (no el ataque básico) vuelven al lanzador. */
    reflect?: boolean;
    /** Contra: devuelve `percent` % de cada golpe cuerpo a cuerpo recibido a quien lo dio. */
    counter?: { percent: number };
    /** Retroceso: al acabarse el estado vuelve a la posición y la vida que tenía al recibirlo. */
    rewind?: boolean;
    /**
     * HZ-04b-defensa: Invulnerabilidad selectiva — solo contra `ranged` (hechizos)
     * o `melee` (ataques básicos y cuerpo a cuerpo). Sin `vs`, la inmunidad es total
     * (comportamiento existente de `immune`).
     */
    vs?: 'ranged' | 'melee';
    /**
     * Combate táctico: control en tiempo real (equivalente a perder movimiento o
     * el turno). Su duración se acorta con `slowResist` y con rendimientos
     * decrecientes por familia (`data/rpg/tactics.json`).
     */
    hinder?: HinderDef;
    /**
     * RD-05: oculto. Los enemigos no lo ven ni lo persiguen salvo a `seenWithin` m (borde a
     * borde); atacar lo delata `revealSeconds` s.
     */
    conceal?: { seenWithin: number; revealSeconds: number };
}

export const HINDER_FAMILIES = ['exhaust', 'daze', 'disorient'] as const;
export type HinderFamily = (typeof HINDER_FAMILIES)[number];

export interface HinderDef {
    /**
     * exhaust = agotamiento (la lentitud va en `modifiers`; `cooldownSlow` frena
     * los enfriamientos, × acumulaciones, con tope); daze = embotamiento (el
     * próximo lanzamiento tarda `castDelay` s más o falla con `failChance`);
     * disorient = desorientación (no se pueden usar hechizos de desplazamiento).
     */
    family: HinderFamily;
    cooldownSlow?: number;
    castDelay?: number;
    failChance?: number;
}

export const ITEM_CATEGORIES = [
    'weapon',
    'armor',
    'jewel',
    'consumable',
    'scroll',
    'petCharm',
    'material',
    'quest',
] as const;
export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

/** `back` (capa) y `waist` (cinturón): añadidos en `equipo-objetos`, al final para no mover los índices. */
export const EQUIP_SLOTS = [
    'weapon',
    'offhand',
    'head',
    'chest',
    'hands',
    'feet',
    'ring1',
    'ring2',
    'amulet',
    'back',
    'waist',
    'mount',
    // Huacas (creador, 2026-11-19): seis huecos para objetos raros que potencian. Un objeto
    // `slot: 'huaca'` va en el primero libre y no se puede llevar dos veces el mismo.
    'huaca1',
    'huaca2',
    'huaca3',
    'huaca4',
    'huaca5',
    'huaca6',
] as const;
export type EquipSlot = (typeof EQUIP_SLOTS)[number];
/** Los seis huecos de huaca, en orden. */
export const HUACA_SLOTS = [
    'huaca1',
    'huaca2',
    'huaca3',
    'huaca4',
    'huaca5',
    'huaca6',
] as const satisfies readonly EquipSlot[];

/**
 * Añadido en `equipo-objetos`: tipo concreto de un objeto (decide el icono, la
 * pieza 3D y las reglas de manos). Lo agrupa `ITEM_KIND_GROUP`.
 */
export const ITEM_KINDS = [
    // Armas de una mano (valen también para la mano izquierda).
    'sword',
    'dagger',
    'axe',
    'mace',
    'wand',
    'orb',
    // Armas de dos manos (bloquean la mano izquierda).
    'greatsword',
    'hammer',
    'spear',
    'bow',
    'crossbow',
    'staff',
    // Mano izquierda.
    'shield',
    'buckler',
    // Armadura por hueco.
    'helmet',
    'hat',
    'hood',
    'armor',
    'robe',
    'cape',
    'belt',
    'gloves',
    'bracers',
    'boots',
    'sandals',
    // Joyas.
    'ring',
    'amulet',
    // Huacas: figuras de oro raras (seis huecos propios).
    'huaca',
    // Monturas.
    'mount',
    // Resto.
    'potion',
    'elixir',
    'food',
    'fish',
    'scroll',
    'charm',
    'material',
    'ore',
    'hide',
    'fang',
    'essence',
    'gem',
    'key',
    'junk',
] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const;
export type Rarity = (typeof RARITIES)[number];

/** Aspecto de una montura (se dibuja con primitivas). */
export interface MountLook {
    color: string;
    accent: string;
    scale: number;
    /** Lo que sube el jinete sobre el suelo. */
    rideHeight: number;
    /** Fracción de la altura del jinete que baja desde la silla (0.42 por defecto). */
    seatDrop?: number;
    /** Vuela (Tab): WASD para moverse y Espacio para subir; en vuelo no se lanzan hechizos. */
    flying?: boolean;
    /** Modelo propio en `assets/models/<model>.glb`; sin él (o si falta el archivo), `montura`. */
    model?: string;
    /** Variante de color por defecto del modelo (p. ej. `turquesa_clasica`, ver `data/art/<modelo>_variantes.json`). */
    variant?: string;
    /** Variantes que el jugador puede elegir con «Cambiar apariencia» (misma malla, otro color). */
    variants?: string[];
}

export interface ItemDef {
    id: string;
    name: string;
    description: string;
    icon: string;
    category: ItemCategory;
    /** Hueco que ocupa; los anillos valen para ring1 o ring2. */
    slot: EquipSlot | 'ring' | 'huaca' | null;
    rarity: Rarity;
    level: number;
    value: number; // precio base en monedas
    maxStack: number; // 1 = no apilable
    /** Peso por unidad en la mochila; falta = defaultItemWeight. */
    weight?: number;
    /** Modificadores fijos del prototipo. */
    implicit: Omit<StatModifier, 'source'>[];
    /** Tiradas por instancia: cada una sale entre min y max al crear el objeto. */
    rolls: { stat: StatId; op: 'flat' | 'percent'; min: number; max: number }[];
    /** Arma: daño del ataque básico. */
    weapon?: { min: number; max: number; element: Element; speed: number; range: number };
    /** Al usar (consumibles, pergaminos, amuletos de mascota). */
    use?:
        | { kind: 'effects'; effects: EffectDef[]; cooldown: number }
        | { kind: 'learnSpell'; spellId: string }
        | { kind: 'summonPet'; petId: string }
        | { kind: 'recall'; cooldown: number }
        | { kind: 'dungeonReturn'; cooldown: number }
        /** PN1-02: el hada guía empieza a acompañar al personaje (recompensa de la zona de luciérnagas). */
        | { kind: 'unlockFairy' }
        /** Pócima de cambio: abre la ventana de nombre, colores o cuerpo; se gasta al confirmar. */
        | { kind: 'makeover'; part: MakeoverPart };
    setId?: string;
    /** Peso relativo en el botín (idea: peso = base − rareza). */
    dropWeight: number;
    /** Añadido en `equipo-objetos`: tipo concreto. `content.ts` lo deduce si falta en los datos. */
    kind?: ItemKind;
    /** Sólo las monturas. */
    mount?: MountLook;
    /**
     * Añadido en `equipo-objetos`: manos que ocupa un arma. 1 = puede ir también
     * en la mano izquierda (dos armas); 2 = bloquea la mano izquierda. Si falta,
     * sale del `kind` (`TWO_HANDED_KINDS`).
     */
    hands?: 1 | 2;
}

/** Añadido en `equipo-objetos`: armas que ocupan las dos manos por defecto. */
export const TWO_HANDED_KINDS: readonly ItemKind[] = ['greatsword', 'hammer', 'spear', 'bow', 'crossbow', 'staff'];

export interface ItemSetDef {
    id: string;
    name: string;
    /** Bonos por número de piezas equipadas. */
    bonuses: { pieces: number; modifiers: Omit<StatModifier, 'source'>[] }[];
}

/** Estado que deja el golpe de una mascota. Se configura en datos, nunca por el nombre del animal. */
export interface PetOnHit {
    statusId: string;
    /** Probabilidad (0–1) por golpe. */
    chance: number;
    /** Segundos mínimos entre dos aplicaciones. */
    cooldown: number;
    /** Duración propia; sin ella, la del estado. */
    duration?: number;
}

export interface PetDef {
    id: string;
    name: string;
    description: string;
    icon: string;
    behavior: 'fighter' | 'collector' | 'guardian';
    speed: number;
    followDistance: number;
    /** fighter: su ataque; guardian: su efecto periódico sobre el dueño. */
    attack?: { min: number; max: number; element: Element; range: number; cooldown: number; onHit?: PetOnHit };
    aura?: { every: number; effect: EffectDef };
    /** Bono pasivo al dueño mientras está invocada. */
    ownerBonus: Omit<StatModifier, 'source'>[];
    /** Añadido (rama A): vida mostrada en `PetView` (las mascotas aún no reciben golpes). */
    maxHealth?: number;
    /** Añadido (rama A): radio de acción alrededor del dueño (fighter: busca enemigos; collector: busca botín). */
    reach?: number;
    /**
     * MASC-SKINS: aspectos elegibles (solo cosméticos). El id es la variante de material del GLB
     * de la mascota; la elegida se guarda en `ItemInstance.look` del amuleto.
     */
    skins?: { default: string; options: { id: string; name: string }[] };
}

export interface LootTableDef {
    id: string;
    gold: { min: number; max: number; chance: number };
    /** Número de tiradas de objeto. */
    rolls: number;
    /** Probabilidad de que cada tirada dé algo. */
    chance: number;
    entries: { itemId: string; weight: number; min?: number; max?: number }[];
}

/** Base de contenido completa (lo que carga `src/rpg/content.ts`). */
export interface ContentDb {
    classes: Record<string, ClassDef>;
    spells: Record<string, SpellDef>;
    statuses: Record<string, StatusDef>;
    items: Record<string, ItemDef>;
    sets: Record<string, ItemSetDef>;
    pets: Record<string, PetDef>;
    lootTables: Record<string, LootTableDef>;
    /** Añadido en el Slice 06 (opcional para no romper contenidos falsos de la interfaz). */
    quests?: Record<string, QuestDef>;
    /** Añadido en el Slice 06. */
    npcs?: Record<string, NpcDef>;
    /** Pulso: su nombre y cuánto devuelve cada consumible (la ficha del objeto lo dice). */
    energy?: { readonly name: string; readonly items: Readonly<Record<string, number>> };
    progression: {
        maxLevel: number;
        /** xpToNext(n) = round(base · n^exponent). */
        xp: { base: number; exponent: number };
        /** Recompensa por cercanía entre nivel del objetivo/grupo y del jugador/oficio. */
        rewardProximity: {
            maxPenalty: number;
            maxBonus: number;
            belowSensitivity: number;
            aboveSensitivity: number;
        };
        groupXpCurve: { coefficient: number; exponent: number };
        statPointsPerLevel: number;
        /** Vida base adicional por nivel, aparte del crecimiento propio de la clase. */
        healthPerLevel: number;
        /** Capacidad de mochila adicional por nivel, en la unidad de peso configurada. */
        inventoryWeightPerLevel: number;
        resistCap: number; // % máximo de resistencia (combate v2: única defensa; no hay armadura)
        hotbarSize: number;
        inventorySize: number;
        inventoryMaxWeight?: number;
        defaultItemWeight?: number;
        weightUnit?: string;
        /** Factores de rango automático por maxRank (opcional; sin él, todo queda en rango 1). */
        /** Recurso que se gana una sola vez al llegar a un nivel; entre medias no crece (creador, 2027-01-01). */
        resourceMilestones?: { level: number; maxResource: number; resourceRegen: number }[];
        spellRankFactors?: { [maxRank: string]: number[] | undefined };
    };
}

// ─── Instancias (estado de partida) ─────────────────────────────────────────

export interface ItemInstance {
    uid: string;
    itemId: string;
    quantity: number;
    /** Resultado de las tiradas de `ItemDef.rolls`. */
    rolled: Omit<StatModifier, 'source'>[];
    /**
     * Bonificaciones añadidas a esta copia aparte de sus tiradas (mejora o
     * forja, partidas de prueba). La migración de tiradas no las toca.
     */
    bonus?: Omit<StatModifier, 'source'>[];
    /**
     * Apariencia elegida para esta copia: una de `ItemDef.mount.variants`, `camuflaje` (sigue la ropa del
     * jinete) o un color fijo `#rrggbb` (ver `mountColor.ts`); sin ella, la de por defecto.
     * En el amuleto de una mascota con aspectos (MASC-SKINS), el id del aspecto (ver `petSkins.ts`).
     */
    look?: string;
}

// ─── Vistas para la interfaz (sólo lectura) ─────────────────────────────────

export interface StatLine {
    stat: StatId;
    value: number;
    /** Desglose para el tooltip de la hoja de personaje. */
    breakdown: { source: string; op: 'flat' | 'percent'; value: number }[];
}

export interface PlayerView {
    /** Sexo para seleccionar el retrato; guardados antiguos usan masculino. */
    sex?: CharacterSex;
    spectral?: SpectralSaveData;
    name: string;
    classId: string;
    level: number;
    xp: number;
    xpToNext: number;
    health: number;
    maxHealth: number;
    resource: number;
    maxResource: number;
    gold: number;
    unspentStatPoints: number;
    stats: StatLine[];
    statuses: { statusId: string; remaining: number; stacks: number }[];
    /** Añadido en `muerte-botin`: energía («Pulso»). Falta en sesiones sin ella. */
    energy?: EnergyView;
}

export interface InventoryView {
    size: number;
    weight?: number;
    maxWeight?: number;
    weightUnit?: string;
    /** Longitud = size; null = hueco vacío. */
    slots: (ItemInstance | null)[];
}

export type EquipmentView = Record<EquipSlot, ItemInstance | null>;

export interface SpellbookView {
    known: { spellId: string; rank: number }[];
    hotbar: (string | null)[];
}

export interface PetView {
    petId: string;
    itemUid: string; // amuleto que la invoca
    health: number;
    maxHealth: number;
}

/** Diferencia de estadísticas si se equipara un objeto (tooltip comparativo). */
export interface StatDelta {
    stat: StatId;
    before: number;
    after: number;
}

export type CommandResult = { ok: true } | { ok: false; reason: string };

export type SessionEvent =
    | { type: 'changed' } // cualquier cambio de las vistas
    | { type: 'levelUp'; level: number }
    | { type: 'loot'; itemId: string; quantity: number }
    | { type: 'gold'; amount: number }
    | { type: 'learned'; spellId: string }
    /** Un hechizo conocido sube de rango (por pergamino: un solo hechizo). */
    | { type: 'rankUp'; spellId: string; rank: number }
    /** Varios hechizos suben de rango al mismo tiempo (por subir de nivel). La UI muestra un solo aviso agrupado. */
    | { type: 'rankUpBatch'; items: { spellId: string; rank: number }[] }
    | { type: 'message'; text: string }
    /** Añadido en el Slice 05: el jugador llegó junto a un mercader y le habló. */
    | { type: 'openMerchant'; merchantId: string }
    /** Se usó una pócima de cambio: la interfaz abre su ventana. */
    | { type: 'openMakeover'; uid: string; part: MakeoverPart }
    /** Vuelve a la última Piedra Pintada (poción de recuerdo). */
    | { type: 'recall' }
    /** Vuelve a la superficie desde la cripta (Ovillo de regreso). */
    | { type: 'dungeonReturn' }
    // Añadidos en el Slice 06 (misiones y diálogos).
    /** El jugador llegó junto a un PNJ con diálogo y le habló (la interfaz abre el diálogo). */
    | { type: 'talkNpc'; npcId: string }
    /** La conversación pidió reproducir un clip extra en el modelo del PNJ (máscara on/off). */
    | { type: 'npcClip'; npcId: string; clip: string }
    /** El mundo avisa de un enemigo abatido por el jugador o sus aliados (objetivos de matar). */
    | { type: 'enemyKilled'; archetype: string }
    /** HECHIZO-AVISO: el jugador lanzó un hechizo de su barra (no el golpe básico). */
    | { type: 'spellCast'; spellId: string }
    /** Un guardián de piso de mazmorra ha caído. `floor` es el índice del piso (0 = primero). */
    | { type: 'guardianDefeated'; floor: number; archetype: string; level: number }
    /** TRAZOS-01: cambió lo que llevas: por un jefe, por sus retos, al fijarlos o al caer. */
    | { type: 'strokes'; why: 'boss' | 'challenge' | 'fixed' | 'lost' | 'low'; sure: number; fresh: number }
    /** El mundo avisa de una captura en la pesca (itemId null = sólo monedas). */
    | { type: 'fished'; itemId: string | null }
    | { type: 'questAccepted'; questId: string }
    /** Un objetivo avanzó (también al retroceder un objetivo de recoger si se suelta el objeto). */
    | { type: 'questProgress'; questId: string; objective: number; text: string; current: number; required: number }
    /** Todos los objetivos cumplidos: falta entregarla. */
    | { type: 'questReady'; questId: string }
    | { type: 'questCompleted'; questId: string }
    | { type: 'questAbandoned'; questId: string }
    /** PN1-10: la misión se quedó con objetos tuyos (se entregaron o se dejaron en un sitio). */
    | { type: 'questItemsTaken'; questId: string; itemId: string; quantity: number }
    /** Zonas con franja de niveles: el jugador entró en otra zona (la interfaz enseña el aviso). */
    | { type: 'zoneEnter'; zoneId: string; name: string; levelMin: number; levelMax: number; safe: boolean; dungeon?: boolean }
    /** Añadido en `muerte-botin`: acabó un combate con botín (la interfaz abre la ventana de botín). */
    | { type: 'spoils'; spoils: SpoilsView }
    /** MUE-01: el Pulso bajó a 20 o menos por primera vez (aviso de que el siguiente golpe mata). */
    | { type: 'pulseLow' }
    /** MUE-02: al entrar en la cripta, hay un piso pendiente de retomar. La interfaz pregunta. */
    | { type: 'dungeonFloorChoice'; floor: number }
    /** DUN-03: el portero de la cripta pide entrar en un piso concreto. PN1-26: `dungeon` = id de la mazmorra; sin él, la Cripta. */
    | { type: 'enterDungeon'; floor: number | null; dungeon?: string }
    /** CLA-CRIPTA2: el guía de la cripta devuelve al pueblo sin pociones. */
    | { type: 'leaveDungeon' }
    /** PN1-06: el barquero invita a subir a su lancha. */
    | { type: 'boardBoat' }
    /** SACO-01: el templo de práctica: entrar, salir o cambiar cuántos sacos hay. */
    | { type: 'practice'; order: PracticeOrder };

/** SACO-01: orden al templo de práctica. */
export type PracticeOrder = 'enter' | 'leave' | 'rehearse' | { bags: number };

/** Lo que la interfaz usa. La lógica lo implementa en `src/rpg/session.ts`. */
export interface GameSessionApi {
    readonly content: ContentDb;
    player(): PlayerView;
    inventory(): InventoryView;
    equipment(): EquipmentView;
    spellbook(): SpellbookView;
    pet(): PetView | null;

    equip(uid: string, slot?: EquipSlot): CommandResult;
    unequip(slot: EquipSlot): CommandResult;
    /** Cambia la apariencia de una montura (en la mochila o puesta) a otra de sus variantes, o el aspecto del amuleto de una mascota (MASC-SKINS). Opcional. */
    setItemLook?(uid: string, look: string): CommandResult;
    /** HADA-02: aspecto del hada guía de este personaje (null = por defecto). Opcional. */
    fairyLook?(): FairyLookSave | null;
    setFairyLook?(look: FairyLookSave): CommandResult;
    /** PN1-02: ¿ya acompaña el hada a este personaje? Falta = sí (sesiones de prueba). */
    fairyUnlocked?(): boolean;
    /** CIFRAS-01: cifras completas de los efectos que lleva el personaje. Opcional. */
    statusFigures?(): StatusFigures[];
    /** HZ-REAC-01: ¿esta partida lleva encendidas las reacciones entre elementos? */
    reactionsOn?(): boolean;
    useItem(uid: string): CommandResult;
    /** Confirma una pócima de cambio: aplica lo que esa pócima permite y la gasta. */
    applyMakeover?(uid: string, change: MakeoverChange): CommandResult;
    dropItem(uid: string, quantity: number): CommandResult;
    moveItem(fromIndex: number, toIndex: number): CommandResult;
    /** `by` añadido en `equipo-objetos` (por defecto 'category', el orden de siempre). */
    sortInventory(by?: InventorySortKey): CommandResult;
    assignHotbar(index: number, spellId: string | null): CommandResult;
    /** BAR-02: pone en huecos libres los hechizos aprendidos que no están en la barra. */
    fillHotbar?(): { placed: number; left: number };
    /** CONJ-01: conjuntos de equipo y barra (null = vacío). */
    loadouts?(): (LoadoutView | null)[];
    saveLoadout?(index: number, name?: string): CommandResult;
    useLoadout?(index: number): CommandResult;
    renameLoadout?(index: number, name: string): CommandResult;
    setLoadoutIcon?(index: number, icon: string | null): CommandResult;
    clearLoadout?(index: number): CommandResult;
    /** Conjunto fijado en cada hueco de la barra de objetos. */
    loadoutPins?(): Readonly<LoadoutPins>;
    pinLoadout?(slot: number, index: number | null): CommandResult;
    spendStatPoint(stat: PrimaryStat): CommandResult;
    /** Gasta hasta `budget` puntos libres en una característica (Infinity = todos los que alcancen). */
    spendStatPoints(stat: PrimaryStat, budget: number): CommandResult;
    /** Coste del siguiente punto de `stat` según la regla vigente del catálogo. */
    statPointCost(stat: PrimaryStat): number;
    /** Capital que devolvería un reinicio ahora (regla vigente sobre las unidades asignadas). */
    allocatedStatCapital(): number;
    /** Devuelve todos los puntos principales asignados a la reserva libre. */
    resetStatPoints(): CommandResult;
    /** TRAZOS-01: trazos que llevas y los pintados en cada característica. */
    strokes?(): StrokeView;
    drawStrokes?(stat: PrimaryStat, n: number): CommandResult;
    eraseStrokes?(): CommandResult;
    /** Junto a una Piedra Pintada: los frescos pasan a fijos. */
    fixStrokes?(): void;
    /** `slot` añadido en `equipo-objetos`: comparar en un hueco concreto (p. ej. la mano izquierda). */
    compareEquip(uid: string, slot?: EquipSlot): StatDelta[];
    /** Valor de venta (sin tienda todavía; se muestra en el tooltip). */
    sellValue(uid: string): number;

    save(): SaveData;
    on(listener: (e: SessionEvent) => void): () => void;

    // Añadido por `slice03-interfaz` (B). Opcionales para no romper a la rama A;
    // ver docs/historico/handoffs/HANDOFF_SLICE_03_B.md. Sin ellos el HUD funciona sin barrido ni atajos.
    /** Enfriamiento restante y total por hechizo de la barra (barrido del HUD). */
    hotbarState?(): HotbarSlotState[];
    /** Tecla 1–6. La lógica decide objetivo/apuntado; la interfaz sólo pide el lanzamiento. */
    castHotbar?(index: number): CommandResult;
    /** Pociones rápidas (Q vida, E recurso): usa el mejor consumible del inventario. */
    quickUse?(kind: QuickUseKind): CommandResult;

    /** Banco: sólo objetos de mochila, sin acceso al equipo. */
    bank?(): ItemInstance[];
    bankDeposit?(uids: readonly string[]): CommandResult;
    bankWithdraw?(uids: readonly string[]): CommandResult;
    /** Niveles de oficio. */
    professions?(): ProfessionView[];
    /** PN1-19: peces de los estanques con su nivel, para la ventana de oficios. */
    fishCatalog?(): FishCatalogEntry[];
    /** ¿Hay un taller de estos al alcance? */
    nearStation?(stationId: string): boolean;
    /** Fabrica una receta; `quality` (0–1) sale del minijuego opcional. */
    craft?(recipeId: string, quality?: number): CommandResult;

    // Añadido en el Slice 05 (mercaderes). Opcionales.
    merchant?(merchantId: string): MerchantView | null;
    buy?(merchantId: string, index: number, quantity: number): CommandResult;
    sell?(merchantId: string, uid: string, quantity: number): CommandResult;
    buyBack?(merchantId: string, index: number): CommandResult;

    // Añadido en el Slice 06 (misiones y diálogos). Opcionales.
    /** Empieza (o retoma) la conversación con un PNJ. null si no tiene diálogo. */
    talk?(npcId: string): DialogueView | null;
    /** Elige una opción de la conversación abierta. Devuelve el siguiente nodo o null si se cerró. */
    chooseDialogue?(index: number): DialogueView | null;
    /** Conversación abierta, o null. */
    dialogue?(): DialogueView | null;
    endDialogue?(): void;
    /** Diario: misiones activas, por entregar y completadas (no las bloqueadas ni las sin aceptar). */
    quests?(): QuestView[];
    /** PRIN-NIVEL: la siguiente principal que solo espera nivel, con secundarias cercanas (null = ninguna). */
    storyGate?(): StoryGateView | null;
    /** Misión seguida en el HUD (null = ninguna). */
    trackedQuest?(): QuestView | null;
    /** RUMBO-01: línea de rumbo del seguimiento de objetivos (null = la partida no lleva este inicio). */
    rumbo?(): string | null;
    /** RUMBO-01: escena de texto pendiente (naufragio al empezar, marca de la orilla); null = ninguna. */
    storyScene?(): {
        id: 'naufragio' | 'marca' | 'tutorial';
        style: 'shipwreck' | 'note' | 'choice';
        lines: readonly string[];
        choices?: readonly [string, string];
    } | null;
    /** RUMBO-01: la escena se vio o se saltó; no vuelve a salir. REB-19: `choice` = botón elegido (0 o 1). */
    closeStoryScene?(id: 'naufragio' | 'marca' | 'tutorial', choice?: number): void;
    /** REB-19: paso en curso del tutorial opcional (null = no se hace o ya terminó). */
    tutorial?(): { text: string; step: number; total: number } | null;
    trackQuest?(questId: string | null): CommandResult;
    abandonQuest?(questId: string): CommandResult;
    /** «!» (misión disponible) o «?» (misión por entregar) sobre un PNJ. */
    npcMarker?(npcId: string): NpcMarker | null;

    // Añadido en `muerte-botin` (energía y botín de fin de combate). Opcionales.
    /** Botín de los combates terminados que aún no se recogió (null = nada pendiente). */
    spoils?(): SpoilsView | null;
    /** EQUIPO-AVISO (creador, 2026-12-20): arma o prenda de la mochila para un hueco vacío (null = nada). */
    equipHint?(): { uid: string; itemId: string; name: string; slot: EquipSlot; more: number } | null;
    /** HECHIZO-AVISO (creador, 2026-12-21): primer hechizo de la barra que conviene lanzar (null = nada). */
    spellHint?(): { slot: number; spellId: string; name: string } | null;
    /** Recoge del botín pendiente: un objeto por uid, 'gold' (monedas) o 'all'. Lo que no cabe se queda. */
    takeSpoils?(which: string): CommandResult;
    /** Cierra el botín: recoge lo que quepa y lo demás cae a los pies del jugador. */
    closeSpoils?(): void;
    /** Registra una muerte y devuelve la pérdida de energía. */
    onDeath?(): { lost: number; value: number; max: number; exhausted: boolean; justExhausted: boolean };
    /** Recupera energía al descansar junto a una piedra de viaje. */
    restEnergy?(dt: number): void;
}

/** Añadido por `slice03-interfaz` (B). */
export type QuickUseKind = 'health' | 'resource';

/** Añadido en `equipo-objetos`: criterio de «Ordenar» de la mochila. */
export const INVENTORY_SORT_KEYS = ['category', 'kind', 'rarity', 'level', 'name'] as const;
export type InventorySortKey = (typeof INVENTORY_SORT_KEYS)[number];

/** Añadido por `slice03-interfaz` (B). */
export interface HotbarSlotState {
    spellId: string | null;
    /** Segundos restantes del enfriamiento propio o del global, el mayor. */
    cooldownRemaining: number;
    /** Duración total del enfriamiento que corre (para el barrido). */
    cooldownTotal: number;
    /** Hay recurso suficiente para lanzarlo. */
    affordable: boolean;
    /** El objetivo está al alcance y hay línea de visión. Falta (= true) en sesiones antiguas. */
    inRange?: boolean;
    /** Está en la cola: saldrá en cuanto acabe el que se prepara. */
    queued?: boolean;
}

/** P09: sexo del personaje (modelo o figura). Guardados antiguos: masculino. */
export type CharacterSex = 'masculino' | 'femenino';
export const CHARACTER_SEXES: readonly CharacterSex[] = ['masculino', 'femenino'];

export interface SaveMigrationInfo {
    /** Versión del guardado del que viene esta partida. */
    sourceVersion: 1 | 2;
    /**
     * `refund-historic-capital` (v1→): las características se devolvieron a capital libre.
     * `keep-units-new-cost-rule` (v2→): las unidades asignadas se conservan tal cual;
     * el coste futuro y el reembolso del reset siguen la regla nueva (Espíritu ×2,
     * Vitalidad ×1, demás por tramos). Nadie paga dos veces por las mismas unidades.
     */
    policy: 'refund-historic-capital' | 'keep-units-new-cost-rule';
    migratedAt: string;
    historicAllocated: Partial<Record<PrimaryStat, number>>;
    warnings: string[];
}

/** Crecimiento que una partida fija al crearse; los perfiles QA no mutan producción. */
export interface ProgressionGains {
    statPointsPerLevel: number;
    healthPerLevel: number;
    inventoryWeightPerLevel: number;
}

/** Formato activo. Los v1 y v2 sólo existen como entrada del migrador y respaldo. */
export interface StrokeView {
    sure: number;
    fresh: number;
    /** Frescos que dará el próximo jefe distinto. */
    next: number;
    cap: number;
    drawn: Readonly<Partial<Record<PrimaryStat, number>>>;
}

export interface SaveData {
    version: 3;
    savedAt: string;
    name: string;
    classId: string;
    sex?: CharacterSex;
    appearance?: Appearance;
    level: number;
    xp: number;
    gold: number;
    allocated: Partial<Record<PrimaryStat, number>>;
    unspentStatPoints: number;
    /** Instantánea de crecimiento. Falta en guardados anteriores (= valores productivos vigentes). */
    progressionGains?: ProgressionGains;
    inventory: (ItemInstance | null)[];
    /** Almacén personal ilimitado; ausente en guardados antiguos. */
    bank?: ItemInstance[];
    equipment: Partial<Record<EquipSlot, ItemInstance>>;
    known: { spellId: string; rank: number }[];
    hotbar: (string | null)[];
    activePetItemUid: string | null;
    /** Añadido en el Slice 06. Falta en guardados anteriores (= ninguna misión). */
    quests?: QuestSaveData;
    /** Añadido en `muerte-botin`. Falta en guardados anteriores (= energía inicial). */
    energy?: EnergySaveData;
    /** Falta en partidas antiguas (= personaje en forma viva). */
    spectral?: SpectralSaveData;
    /** Recompensas pendientes: no perderlas al guardar durante el recorrido espectral. */
    spoils?: SpoilsView;
    /** Añadido en `guardado-presets`: dónde estaba el jugador. Falta en guardados anteriores (= en su Piedra Pintada). */
    place?: SavePlace;
    /** Nivel de cada oficio. Falta en guardados anteriores (= todos a nivel 1). */
    professions?: ProfessionSave;
    /** Añadido en `guardado-presets`: nombre de la ranura que eligió el jugador (si falta, el del personaje). */
    label?: string;
    /** Presente sólo cuando esta partida procede de un v1. */
    migration?: SaveMigrationInfo;
    /** Estado del piso mientras el jugador está dentro. Se reinicia al salir. (DUN-02) */
    dungeonState?: DungeonSaveState;
    /** Piso más hondo alcanzado en la cripta. Persiste al salir. (DUN-02) */
    deepestFloor?: number;
    /** HADA-02: skin y color del brillo del hada guía de este personaje. Falta = cocuyo blanco. */
    fairy?: FairyLookSave;
    /**
     * PN1-02 (creador, 2026-12-15): el hada no aparece al nivel 1; se gana en la zona de luciérnagas.
     * Solo se guarda `false`. Falta = ya la tiene (guardados anteriores y partidas de prueba).
     */
    fairyUnlocked?: boolean;
    /** PN1-26c: bichos seguidos sin soltar el botín de zona, por «zona:objeto» (protección contra rachas). */
    dropStreaks?: Record<string, number>;
    /** MAPA-SITIOS-01: hitos descubiertos y cofres abiertos. Falta = ninguno. */
    sites?: SiteLogSave;
    /** TRAZOS-01: trazos ganados y pintados. Falta = ninguno. */
    strokes?: StrokeSave;
    /** HZ-REAC-01: partida de prueba con las reacciones entre elementos encendidas. Falta = apagadas. */
    testReactions?: boolean;
    /** CONJ-01: conjuntos de equipo y barra. Falta = ninguno. */
    loadouts?: (LoadoutSave | null)[];
    /** Conjuntos fijados en la barra de objetos. Falta = ninguno. */
    loadoutPins?: LoadoutPins;
}

/** HADA-02: aspecto del hada guía (id de `data/fairy.json` y color `#rrggbb`). */
export interface FairyLookSave {
    skin: string;
    color: string;
}

/** Valida el aspecto del hada de un guardado; lo que no vale se descarta (null = por defecto). */
export function normalizeFairyLookSave(x: unknown): FairyLookSave | null {
    if (!x || typeof x !== 'object') return null;
    const o = x as Record<string, unknown>;
    const skin = typeof o['skin'] === 'string' && /^[a-z0-9_-]{1,32}$/.test(o['skin']) ? o['skin'] : null;
    const color =
        typeof o['color'] === 'string' && /^#[0-9a-fA-F]{6}$/.test(o['color']) ? o['color'].toLowerCase() : null;
    return skin && color ? { skin, color } : null;
}

export type LegacySaveDataV1 = Omit<SaveData, 'version' | 'migration'> & { version: 1 };
export type LegacySaveDataV2 = Omit<SaveData, 'version' | 'migration'> & { version: 2 };

// ─── Estado de la mazmorra (DUN-02) ──────────────────────────────────────────

/**
 * Estado transitorio de un piso de mazmorra. Se guarda mientras el jugador
 * está dentro y se reinicia al salir a la superficie. Permite guardar y cargar
 * a mitad de piso conservando cofres, puertas, rompibles y emboscadas.
 */
export interface DungeonSaveState {
    /** Identificador de la mazmorra (hoy sólo `"crypt"`). */
    dungeon: string;
    /** Piso actual (0 = el primero). */
    floor: number;
    /** Cofres ya abiertos: `"floor:room"`. */
    opened: string[];
    /** Puertas ya abiertas: `"floor:doorId"`. */
    openedDoors: string[];
    /** Rompibles ya rotos: `"floor:breakableId"`. */
    broken: string[];
    /** Emboscadas ya activadas: `"floor:ambushId"`. */
    sprung: string[];
    /** Pisos cuyo guardián ha caído (índices 0‑based). (DUN-07) */
    defeatedGuardians: number[];
}

// ─── Lugar del guardado (añadido en `guardado-presets`) ─────────────────────

export const PLACE_SCENES = ['overworld', 'dungeon'] as const;
export type PlaceScene = (typeof PLACE_SCENES)[number];

/**
 * Dónde estaba el jugador al guardar. Al cargar se le pone exactamente ahí; si
 * el sitio ya no existe (piso quitado, casilla bloqueada, fuera del mundo), en
 * la Piedra Pintada conocida más cercana. Lógica en `src/world/placement.ts`.
 */
export interface SavePlace {
    scene: PlaceScene;
    /** Mazmorra (hoy sólo `crypt`); null en el mundo abierto. */
    dungeon: string | null;
    /** Piso de la mazmorra (0 = el primero); null en el mundo abierto. */
    floor: number | null;
    /** Posición en el plano XZ de la escena; null = en la Piedra Pintada `stone` (o la llegada del piso). */
    x: number | null;
    y: number | null;
    /** Piedra Pintada activa (punto de reaparición). */
    stone: string | null;
    /** Piedras Pintadas conocidas (si falta, las guardadas aparte por personaje). */
    knownStones?: string[];
    /** Hora del día 0..1 (0,5 = mediodía); null = la que haya. */
    timeOfDay: number | null;
    /** Segundos jugados con este personaje. */
    playSeconds?: number;
    /** Rótulo del sitio para la lista de ranuras («Llanos de Azuero», «Cripta · piso 2»). */
    name?: string;
    /** CLA-BARR1: true si el jugador estaba dentro de la barriada de Praderas del Norte. */
    barriada?: boolean;
    /** NAV-03: true si el jugador estaba en el mapa de Navidad. */
    navidad?: boolean;
    /** ED-MAPAS: id del mapa propio (`data/maps/propios/`) en el que estaba el jugador. */
    mapa?: string;
    /** JL-254: ID de la sala interior (hogar, taller, salon, casa, casaEspejo) si el jugador estaba dentro de una casa. */
    houseRoom?: string;
}

// ─── Mercaderes (añadido en el Slice 05) ────────────────────────────────────

/** Mercader del mundo: dónde está y qué vende. Datos en `data/rpg/merchants.json`. */
export interface MerchantDef {
    id: string;
    name: string;
    /** Oficio que se ve bajo el nombre ("Herrera", "Boticario"…). */
    title: string;
    greeting: string;
    /** Posición en el plano XZ de la zona continua. */
    position: { x: number; y: number };
    /** Paleta de `data/assets.json` → `npc` para su modelo. */
    look: string;
    /** Precio de compra = valor × multiplicador de rareza × buyMultiplier. */
    buyMultiplier: number;
    /** null = existencias ilimitadas. */
    stock: { itemId: string; quantity: number | null }[];
    /** Cuántos objetos vendidos guarda para recomprar. */
    buybackSize: number;
    /**
     * Margen de nivel para visibilidad en tienda (JEQ-04).
     * Un item es visible si su nivel <= nivel del personaje + maxLevelOffset.
     * Sin este campo, el margen por defecto es 5.
     */
    maxLevelOffset?: number;
    /** Solo visible en `npm run dev` o con la marca de pruebas. */
    devOnly?: boolean;
    /**
     * CLA-CRIPTA2 (creador 2026-11-25: «dentro de la mazmorra deberia haber un Npc para poder
     * comerciar»): vive en cada piso de la cripta, junto a la llegada; no sale en el mundo abierto.
     */
    crypt?: boolean;
    /** Si está, anula la fórmula de precio: cada unidad cuesta este valor fijo. */
    fixedPrice?: number;
}

export interface MerchantOffer {
    index: number;
    item: ItemInstance;
    /** Precio por unidad. */
    price: number;
    /** null = ilimitado. */
    quantity: number | null;
}

export interface MerchantView {
    id: string;
    name: string;
    title: string;
    greeting: string;
    stock: MerchantOffer[];
    /** Lo que el jugador le vendió en esta visita (se recompra al mismo precio). */
    buyback: MerchantOffer[];
}

/** Fábrica que expone la lógica y usa el menú de inicio. */
export interface GameSessionFactory {
    /**
     * Añadido por `slice03-interfaz` (B): la creación de personaje necesita la
     * lista de clases antes de que exista una sesión. Opcional en el tipo para no
     * romper a la rama A; `mountMenus` lo exige al arrancar.
     */
    readonly content?: ContentDb;
    newGame(classId: string, name: string, seed: number, sex?: CharacterSex, appearance?: Appearance): GameSessionApi;
    load(save: SaveData, seed: number): GameSessionApi;
}

// ─── Añadidos de la rama A (slice03-sistemas) ──────────────────────────────

export const ENEMY_FAMILIES = ['duendes', 'comejenes', 'gallotes'] as const;
export type EnemyFamily = (typeof ENEMY_FAMILIES)[number];

/** Datos RPG de un arquetipo enemigo de `data/enemies.json` (nombre, nivel, XP, botín). */
export interface EnemyInfoDef {
    /** Id del arquetipo de la simulación. */
    id: string;
    name: string;
    family?: EnemyFamily;
    level: number;
    xp: number;
    /** Id de `LootTableDef`, o null si no suelta nada. */
    lootTable: string | null;
    /** Elemento de su ataque (por defecto físico). */
    element: Element;
    /** Armadura, resistencias, etc. */
    stats: StatBlock;
}

/** Botín en el suelo, para quien lo dibuje o lo liste. */
export interface GroundLootView {
    id: number;
    x: number;
    y: number;
    /** Objeto, o null si son monedas. */
    item: ItemInstance | null;
    gold: number;
    rarity: Rarity;
}

// ─── Misiones y diálogos (añadido en el Slice 06) ──────────────────────────
//
// Datos en `data/rpg/npcs.json` y `data/rpg/quests.json` (PROPUESTA). Lógica en
// `src/rpg/quests.ts`. Un tipo de objetivo nuevo = subclase de `QuestObjective`
// y entrada en su registro; un PNJ, una misión o un diálogo nuevos son datos.

/**
 * Estado de una misión para el jugador:
 * locked (faltan requisitos), available (se puede aceptar), active (en curso),
 * ready (objetivos cumplidos, falta entregarla), completed.
 */
export const QUEST_STATES = ['locked', 'available', 'active', 'ready', 'completed'] as const;
export type QuestState = (typeof QUEST_STATES)[number];

export type QuestObjectiveDef =
    /** Matar `count` enemigos de cualquiera de esos arquetipos. `spawn` los pone en el mundo cuando el objetivo se abre (PN1-04) y al cargar, para que existan. */
    | {
          type: 'kill';
          archetypes: string[];
          count: number;
          text: string;
          /** `levelMax`: tope de nivel de los que aparecen (REB-14, `a1_despertar` y `a1_piedra`), que además nunca pasa del nivel del jugador; sin él, el de la zona. */
          /**
           * `groups` (DUENDES-01, creador 2026-12-20): los que faltan se reparten por igual entre esos
           * puntos, cada uno con su radio; `x`, `y` y `radius` quedan como el área de caza del mapa.
           */
          spawn?: {
              x: number;
              y: number;
              radius: number;
              levelMax?: number;
              groups?: Array<{ x: number; y: number; radius: number }>;
          };
      }
    /** Tener `count` en la mochila. `consume` = se entregan al terminar (si no, sólo se enseñan). */
    | { type: 'collect'; itemId: string; count: number; consume: boolean; text: string }
    /**
     * Sacar `count` capturas del agua; `itemIds` vacío = cualquier objeto pescado. `site` es el agua
     * de la que habla el texto: solo guía la flecha, no limita dónde cuenta la pesca.
     */
    | { type: 'fish'; itemIds: string[]; count: number; text: string; site?: { x: number; y: number } }
    /**
     * Hablar con un PNJ. PN1-04: con `itemId`, sólo cuenta si lo llevas encima («enséñale la anguila»).
     * MIS-RESPUESTAS-01: `reply` es lo que contesta ese PNJ mientras dura la misión.
     */
    | { type: 'talk'; npcId: string; text: string; itemId?: string; reply?: string }
    /** Llegar a menos de `radius` m de un punto. PN1-26: con `night`, sólo cuenta de noche. */
    | { type: 'reach'; x: number; y: number; radius: number; text: string; night?: boolean }
    /**
     * PN1-26 · Llegar a un piso de una mazmorra (`floor`, 0-indexado); sin `floor`, a su fondo.
     * El mundo lo cuenta al entrar en cada piso (`GameSession.dungeonFloor`).
     */
    | { type: 'dungeon'; dungeon: string; floor?: number; text: string }
    /**
     * REB-04 · Dejar algo a cambio: llegar a menos de `radius` m de un punto con
     * `count` de `itemId` en la mochila. Al llegar se quedan allí (se gastan).
     */
    | { type: 'leave'; itemId: string; count: number; x: number; y: number; radius: number; text: string }
    /**
     * REB-04 · Seguir un rastro: pasar por los puntos en orden (cada uno a menos
     * de `radius` m). El progreso es cuántos lleva.
     */
    | { type: 'route'; points: { x: number; y: number }[]; radius: number; text: string };

export interface QuestRewardDef {
    xp: number;
    gold: number;
    items: { itemId: string; quantity: number }[];
    /** Hechizo que se aprende (o sube de rango) al entregarla. */
    learnSpell: string | null;
}

export interface QuestDef {
    id: string;
    name: string;
    /** Resumen para el diario. */
    summary: string;
    /** Agrupa misiones en el diario ("Encargos del pueblo"…). */
    chain: string | null;
    /** PNJ que la ofrece y PNJ al que se entrega. */
    giver: string;
    turnIn: string;
    minLevel: number;
    /** Misiones que hay que haber completado antes (cadenas). */
    requires: string[];
    /** REB-04 · Sólo para estas clases (vacío = todas). */
    classes: string[];
    /** Lo que dice el PNJ al ofrecerla, mientras está en curso y al entregarla. */
    offerText: string;
    progressText: string;
    completeText: string;
    /** PN1-09: lo que dice quien la recibe cuando ya está cumplida, antes de entregarla. */
    readyText?: string;
    /** PN1-09: lo que dice quien la recibe mientras falta algo, si no es quien la dio. */
    waitText?: string;
    objectives: QuestObjectiveDef[];
    /** PN1-08: grafo de fases sobre `objectives` (sin él, una fase por objetivo, en orden). */
    phases?: QuestPhaseDef[];
    rewards: QuestRewardDef;
    /**
     * PN1-12 · Objetos de misión que da la propia misión: al aceptarla (sin `after`) o al
     * cumplirse el objetivo `after` (lo suelta un monstruo, lo da un PNJ, sale de una fase).
     * Al entregarla se quitan, salvo los que tienen `keep` (recuerdo de la misión o la zona).
     */
    grants?: QuestGrantDef[];
    /** PN1-13: zona en la que cuenta en «Misiones» (sin ella, la de quien la da). */
    zone?: string;
}

/** PN1-12: un objeto que da la misión mientras se hace. */
export interface QuestGrantDef {
    itemId: string;
    quantity: number;
    /** Índice del objetivo que lo da al cumplirse; sin él, se da al aceptar. */
    after?: number;
    /** Se queda en la mochila al entregar la misión. */
    keep: boolean;
}

/** Condición de una entrada o una opción de diálogo. Todas las de una lista deben cumplirse. */
export type DialogueCondition =
    | { type: 'quest'; questId: string; states: QuestState[] }
    | { type: 'level'; min: number; max: number }
    | { type: 'hasItem'; itemId: string; quantity: number }
    /** REB-04 · La clase del personaje es una de éstas (despertar por clase). */
    | { type: 'class'; classes: string[] }
    | { type: 'not'; condition: DialogueCondition }
    /** RUMBO-01 · Bandera de historia puesta (se guarda con las misiones). */
    | { type: 'flag'; flag: string };

/** Lo que hace una opción además de saltar de nodo. */
export type DialogueAction =
    | { type: 'acceptQuest'; questId: string }
    | { type: 'completeQuest'; questId: string }
    /** Abre la tienda del mercader (sólo PNJ mercaderes). */
    | { type: 'openShop' }
    /**
     * Reproduce un clip extra del GLB del PNJ (p. ej. `MascaraOn`/`MascaraOff` de
     * `diablica_espejo`). Sólo vale en PNJ con `model`; la vista lo ignora si el
     * modelo no tiene ese clip.
     */
    | { type: 'playClip'; clip: string }
    /**
     * Entra en la cripta en el piso indicado (0-indexado). null = piso 1.
     * La llave se verifica y consume en el momento de entrar (DUN-03).
     * PN1-26: `dungeon` = id de la mazmorra; sin él, la Cripta (como antes).
     */
    | { type: 'enterDungeon'; floor: number | null; dungeon?: string }
    /** CLA-CRIPTA2: sale de la cripta y vuelve al pueblo (el guía de la cripta). */
    | { type: 'leaveDungeon' }
    /** PN1-06: sube a la lancha atracada en este muelle (sólo el barquero). */
    | { type: 'boardBoat' }
    /** SACO-01: templo de práctica: entrar, salir o poner `bags` sacos (0 = ninguno). */
    | { type: 'practice'; order: PracticeOrder }
    /** RUMBO-01: pone una bandera de historia (p. ej. ya preguntó a Eligio por la marca). */
    | { type: 'setFlag'; flag: string };

export interface DialogueOptionDef {
    text: string;
    conditions: DialogueCondition[];
    actions: DialogueAction[];
    /** Nodo siguiente; null = termina la conversación. */
    next: string | null;
}

export interface DialogueNodeDef {
    text: string;
    options: DialogueOptionDef[];
}

export interface DialogueDef {
    /** Primer nodo cuyas condiciones se cumplen (permite saludos distintos según el estado). */
    entry: { node: string; conditions: DialogueCondition[] }[];
    nodes: Record<string, DialogueNodeDef>;
}

/** PNJ general. Si `merchantId` no es null, su nombre, sitio y aspecto salen del mercader. */
export interface NpcDef {
    id: string;
    name: string;
    title: string;
    position: { x: number; y: number };
    /** Paleta de `data/assets.json` → `npc`. */
    look: string;
    /**
     * Id de un GLB de `data/assets.json` (p. ej. `npc_diablica_espejo`): si está,
     * el PNJ se dibuja con ese modelo y sus clips en vez del humanoide procedural.
     */
    model?: string;
    merchantId: string | null;
    dialogue: DialogueDef;
    /** CLA-CRIPTA2: vive dentro de la cripta (ver `MerchantDef.crypt`). */
    crypt?: boolean;
    /** SACO-01: vive dentro del templo de práctica. */
    practice?: boolean;
    /** Vive en el mapa de Navidad: solo se le ve allí. */
    navidad?: boolean;
    /** ISLA-NAV-01: espera en el último piso de una mazmorra (`exitNpc`) y saca a su boca. */
    salida?: boolean;
    /** INTERIORES-01: vive dentro de un edificio, en `x, y` de su sala; `position` es entonces la puerta, por fuera. */
    interior?: { room: string; x: number; y: number };
}

export type NpcMarker = 'available' | 'ready';
/** PN1-05: además, `active` = «?» apagado (misión en curso que acabará con ese PNJ). */
export type NpcMarkerState = NpcMarker | 'active';

export interface QuestObjectiveView {
    text: string;
    current: number;
    required: number;
    done: boolean;
}

export interface QuestView {
    id: string;
    name: string;
    summary: string;
    chain: string | null;
    state: QuestState;
    giver: { id: string; name: string };
    turnIn: { id: string; name: string };
    objectives: QuestObjectiveView[];
    rewards: QuestRewardDef;
    tracked: boolean;
}

/**
 * PRIN-NIVEL (creador, 2026-12-20, pregunta 35): la principal que pide más nivel sigue en el diario con
 * su requisito y orienta hacia secundarias, para que nunca parezca que la historia terminó.
 */
export interface StoryGateView {
    questId: string;
    name: string;
    chain: string | null;
    minLevel: number;
    level: number;
    giver: { id: string; name: string };
    /** Secundarias abiertas para ti, de la más cercana al PNJ de la principal a la más lejana. */
    side: { id: string; name: string; state: QuestState; giver: { id: string; name: string } }[];
}

export type DialogueOptionKind = 'talk' | 'offer' | 'accept' | 'turnIn' | 'progress' | 'shop' | 'bye';

export interface DialogueView {
    npcId: string;
    name: string;
    title: string;
    text: string;
    /** Misión de la que se habla en este nodo (para mostrar objetivos y recompensas). */
    quest: QuestView | null;
    options: { index: number; text: string; kind: DialogueOptionKind }[];
}

export interface QuestSaveData {
    /** Misiones en curso con el progreso de cada objetivo (los de recoger se cuentan en la mochila). */
    active: { questId: string; progress: number[]; granted?: boolean[] }[];
    completed: string[];
    tracked: string | null;
    /** RUMBO-01: banderas de historia (los guardados de antes no las traen). */
    flags?: string[];
}

// ─── Energía y botín de fin de combate (añadido en `muerte-botin`) ──────────
//
// Datos en `data/rpg/energy.json` y `data/rpg/spoils.json` (PROPUESTA). Lógica
// en `src/rpg/energy.ts` y `src/rpg/spoils.ts`.

export interface EnergySaveData {
    value: number;
    /** Agotado (llegó a 0 y aún no recuperó `penalty.clearAt`). */
    exhausted: boolean;
}

export interface EnergyView {
    id: string;
    name: string;
    description: string;
    color: string;
    value: number;
    max: number;
    exhausted: boolean;
    /** Penalización vigente (null si no está agotado). */
    penalty: { name: string; description: string; clearAt: number } | null;
}

/** Botín de fin de combate pendiente de recoger (puede juntar varios combates). */
export interface SpoilsView {
    /** Crece con cada combate que se añade. */
    id: number;
    gold: number;
    /** XP ganada (ya sumada al personaje al abatir a cada enemigo). */
    xp: number;
    kills: number;
    /** Quiénes cayeron, por tipo y nivel (los guardados de antes no lo traen). */
    foes?: { archetype: string; level: number; count: number }[];
    seconds: number;
    /** Parte del jugador en el último combate (0..1). */
    share: number;
    items: ItemInstance[];
    /** Segundos que la ventana tarda en cerrarse sola (`data/rpg/spoils.json`). */
    autoCloseSeconds?: number;
    /** Quiénes participaron en el último combate y su parte. */
    participants: { id: string; name: string; share: number }[];
    /** Retos del combate y si se cumplieron. */
    challenges?: ChallengeResult[];
    /** Lo que dieron de más, ya contado en `xp` y en `items`. */
    bonusXp?: number;
    bonusItems?: number;
}
