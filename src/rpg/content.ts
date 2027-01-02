// Carga y validación del contenido RPG (`data/rpg/*.json`). Como
// `src/data/schema.ts`: cada campo se comprueba con su ruta, y después se
// cruzan las referencias (hechizo → estado, objeto → set, tabla → objeto…).
// Todo número es PROPUESTA y vive en los JSON.
import { MAKEOVER_PARTS, type MakeoverPart } from './makeover';
import { Reader } from '../data/validate';
import { MAX_BAGS } from '../world/practica';
import type { FishRules, ShoalRules } from '../sim/shoals';
import { DEFAULT_POINT_COSTS, type PointCost } from './statCapital';
import type { GatherNodeDef, ProfessionsDef, RecipeDef } from './professions';
import {
    ELEMENTS,
    ENEMY_FAMILIES,
    EQUIP_SLOTS,
    HINDER_FAMILIES,
    ITEM_CATEGORIES,
    ITEM_KINDS,
    PRIMARY_STATS,
    RARITIES,
    QUEST_STATES,
    type AreaDef,
    type ClassDef,
    type DialogueAction,
    type DialogueCondition,
    type DialogueDef,
    type ContentDb,
    type EffectDef,
    RankValues,
    type Element,
    type EnemyFamily,
    type EnemyInfoDef,
    type ItemDef,
    type ItemSetDef,
    type LootTableDef,
    type MerchantDef,
    type NpcDef,
    type PetDef,
    type QuestDef,
    type QuestObjectiveDef,
    type QuestState,
    type PrimaryStat,
    type Rarity,
    type SpellDef,
    type StatBlock,
    type StatId,
    type StatusDef,
    type HinderFamily,
} from './contracts';
import type { EnergyDef } from './energy';
import { parseSpectralDef, type SpectralDef } from './spectral';
import { phaseErrors, type QuestExitDef, type QuestPhaseDef } from './questGraph';
import type { SpoilsRules } from './spoils';
import { inferKind, kindFitsSlot, slotForKind } from './items';
import type { DerivedRule, Mod } from './stats';
import type { SpellRankConfig } from './spellRank';

/** Ataque de un arma (o sin arma). */
export interface WeaponDef {
    min: number;
    max: number;
    element: Element;
    speed: number;
    range: number;
}

/** Reglas generales que no caben en `ContentDb.progression`. */
export interface RpgRules {
    defaultClass: string;
    derived: DerivedRule[];
    /** Estadística primaria que potencia cada elemento. */
    elementStat: Record<Element, PrimaryStat>;
    /** Ataque básico sin arma equipada. */
    unarmed: WeaponDef;
    /** El básico escala con la estadística principal (× scaling). */
    basicScaling: number;
    /** Fracción del valor que se recupera al vender. */
    sellRatio: number;
    /** Multiplicador de valor por rareza. */
    rarityValue: Record<Rarity, number>;
    rarityColor: Record<Rarity, string>;
    /** Dispersión del botín alrededor del enemigo (m). */
    lootScatter: number;
    /** Distancia a la que el clic recoge un objeto del suelo. */
    pickupReach: number;
    /** Segundos que dura el botín en el suelo. */
    lootLifetime: number;
    /**
     * `equipo-objetos`: dos armas. El básico alterna mano derecha e izquierda;
     * el golpe de la izquierda hace `offhandDamage` × su daño, y cada golpe
     * llega `attackSpeed` × más rápido. Por defecto 0,75 y 1,2.
     */
    dualWield: { offhandDamage: number; attackSpeed: number };
}

/** Pesca (Slice 05): reglas y estanques. */
export interface FishingSpotDef {
    id: string;
    name: string;
    x: number;
    y: number;
    radius: number;
    /**
     * Círculos de agua extra que se solapan con el principal: el estanque es la unión de todos y
     * deja de ser redondo (creador, 2026-11-25: «zonas de agua (no nesesariamente circulares)»).
     */
    lobes?: ReadonlyArray<{ x: number; y: number; radius: number }>;
    lootTable: string;
    /** Tabla de noche (peces que sólo pican de noche), o null = la misma de día. */
    nightLootTable: string | null;
}

export interface FishingDef {
    rules: {
        /** Distancia máxima (m) del jugador a la orilla para lanzar. */
        castRange: number;
        biteSeconds: { min: number; max: number };
        /** Ventana para reaccionar cuando pica. */
        reactSeconds: number;
        /** Probabilidad de un amago (el corcho tiembla sin picar) antes de la picada. */
        nibbleChance: number;
        /** Bancos de peces visibles donde se pesca. Sin ellos, vale cualquier punto del agua. */
        shoals: ShoalRules | null;
    };
    spots: Record<string, FishingSpotDef>;
}

/** Combate táctico (`data/rpg/tactics.json`): trampas, controles en tiempo real y placaje. */
export interface TacticsRules {
    traps: { armSeconds: number; maxActive: number; minSpacing: number };
    hinder: { window: number; factors: number[]; slowResistCap: number; cooldownSlowCap: number };
    lock: { adjacentReach: number; body: { statusId: string | null }; free: { statusId: string | null } };
}

export const DEFAULT_TACTICS: TacticsRules = {
    traps: { armSeconds: 0.4, maxActive: 3, minSpacing: 2.5 },
    hinder: { window: 10, factors: [1, 0.5, 0.25, 0], slowResistCap: 60, cooldownSlowCap: 0.6 },
    lock: { adjacentReach: 1.2, body: { statusId: null }, free: { statusId: null } },
};

function parseTactics(raw: unknown): TacticsRules {
    const r = new Reader('rpg/tactics.json');
    const o = r.obj(raw);
    const tr = r.child('traps');
    const t = tr.obj(o['traps']);
    const hr = r.child('hinder');
    const h = hr.obj(o['hinder']);
    const factors = hr.arr(h, 'factors').map((v, i) => {
        if (typeof v !== 'number' || v < 0 || v > 1) hr.fail(`factors[${i}]`, 'se esperaba un número entre 0 y 1');
        return v as number;
    });
    if (factors.length === 0) hr.fail('factors', 'hace falta al menos un factor');
    const lr = r.child('lock');
    const l = lr.obj(o['lock']);
    const mode = (k: 'body' | 'free'): { statusId: string | null } => {
        const mr = lr.child(k);
        const m = mr.obj(l[k]);
        return { statusId: m['statusId'] === null || m['statusId'] === undefined ? null : mr.str(m, 'statusId') };
    };
    return {
        traps: {
            armSeconds: tr.num(t, 'armSeconds', { min: 0, max: 5 }),
            maxActive: tr.num(t, 'maxActive', { int: true, min: 1, max: 20 }),
            minSpacing: tr.num(t, 'minSpacing', { min: 0, max: 20 }),
        },
        hinder: {
            window: hr.num(h, 'window', { min: 0, max: 120 }),
            factors,
            slowResistCap: hr.num(h, 'slowResistCap', { min: 0, max: 100 }),
            cooldownSlowCap: hr.num(h, 'cooldownSlowCap', { min: 0, max: 0.95 }),
        },
        lock: { adjacentReach: lr.num(l, 'adjacentReach', { min: 0, max: 5 }), body: mode('body'), free: mode('free') },
    };
}

/** Una fila de `data/rpg/characteristics.json`. */
export interface CharacteristicDef {
    label: string;
    color: string;
    pointCost: PointCost;
    /** Elementos cuya estadística primaria es ésta (coherencia con `rules.elementStat`). */
    elements: Element[];
    /** Descripción jugable de qué hace; la UI y el compendio la muestran. */
    effects: string[];
    /** Hechizos que escalan con esta primaria; DERIVADOS de spells.json, no escritos aquí. */
    associatedSpells: string[];
}

export interface RpgContent extends ContentDb {
    enemies: Record<string, EnemyInfoDef>;
    /**
     * Catálogo maestro de características (`data/rpg/characteristics.json`):
     * coste de inversión, elemento que escala cada primaria, qué hace y qué
     * hechizos la usan. Los costes los lee `statCapital`; las asociaciones y la
     * coherencia con `rules.elementStat` las valida el parser.
     */
    characteristics: Record<PrimaryStat, CharacteristicDef>;
    /** Slice 05: mercaderes del pueblo (vacío si no hay `merchants.json`). */
    merchants: Record<string, MerchantDef>;
    /** Slice 05: pesca (sin estanques si no hay `fishing.json`). */
    fishing: FishingDef;
    /** Oficios, recursos del mapa, talleres y recetas (vacío si no hay `professions.json`). */
    professions: ProfessionsDef;
    /** Slice 06: PNJ con diálogo (vacío si no hay `npcs.json`). Los mercaderes sin entrada aquí abren la tienda directamente. */
    npcs: Record<string, NpcDef>;
    /** Slice 06: misiones (vacío si no hay `quests.json`). */
    quests: Record<string, QuestDef>;
    rules: RpgRules;
    /** `muerte-botin`: energía («Pulso»); valores por defecto si no hay `energy.json`. */
    energy: EnergyDef;
    spectral: SpectralDef;
    /** `muerte-botin`: fin de combate y reparto del botín; botín al suelo si no hay `spoils.json`. */
    spoils: SpoilsRules;
    /** Combate táctico: trampas, controles y placaje (valores por defecto sin `tactics.json`). */
    tactics: TacticsRules;
}

export interface RpgRawFiles {
    spectral: unknown;
    classes: unknown;
    spells: unknown;
    /** Catálogo maestro de características (V3). Sin él, semántica por defecto (fixtures). */
    characteristics?: unknown;
    statuses: unknown;
    items: unknown;
    sets: unknown;
    pets: unknown;
    loot: unknown;
    enemies: unknown;
    progression: unknown;
    /** Opcional: sin él no hay mercaderes. */
    merchants?: unknown;
    /** Opcional: sin él no hay pesca. */
    fishing?: unknown;
    professions?: unknown;
    /** Opcional (Slice 06): sin él no hay PNJ con diálogo. */
    npcs?: unknown;
    /** Opcional (Slice 06): sin él no hay misiones. */
    quests?: unknown;
    /** Opcional (`muerte-botin`): sin él, energía por defecto. */
    energy?: unknown;
    /** Opcional (`muerte-botin`): sin él, el botín cae al suelo. */
    spoils?: unknown;
    /** Opcional (combate táctico): sin él, reglas por defecto y sin estados de placaje. */
    tactics?: unknown;
}

type Obj = Record<string, unknown>;

const STAT_IDS: readonly string[] = [
    ...PRIMARY_STATS,
    'maxHealth',
    'maxResource',
    'healthRegen',
    'resourceRegen',
    'power',
    'damagePercent',
    'weaponPower',
    'experienceGain',
    'critChance',
    'critBonus',
    'moveSpeed',
    'cooldownReduction',
    'pickupRadius',
    'slowResist',
    'carryCapacity',
    'tackle',
    'escape',
    'healingPower',
    'flatHealing',
    'discovery',
    'castStability',
    'elementalDamage',
    'ward',
    ...ELEMENTS.map((e) => `damage.${e}`),
    ...ELEMENTS.map((e) => `resist.${e}`),
];

/** Entradas de un objeto `{ id: {...} }` sin las claves de comentario (`_…`). */
function entries(r: Reader, o: Obj, key: string): [string, Obj, Reader][] {
    const c = r.child(key);
    const m = c.obj(o[key]);
    return Object.entries(m)
        .filter(([id]) => !id.startsWith('_'))
        .map(([id, v]) => {
            const cr = c.child(id);
            return [id, cr.obj(v), cr];
        });
}

function optStr(r: Reader, o: Obj, key: string, def: string): string {
    return o[key] === undefined ? def : r.str(o, key);
}

function strList(r: Reader, o: Obj, key: string): string[] {
    return r.arr(o, key).map((v, i) => {
        if (typeof v !== 'string' || v.length === 0) r.fail(`${key}[${i}]`, 'se esperaba un texto');
        return v;
    });
}

function stat(r: Reader, o: Obj, key = 'stat'): StatId {
    return r.str(o, key, STAT_IDS) as StatId;
}

function statBlock(r: Reader, o: Obj, key: string): StatBlock {
    if (o[key] === undefined) return {};
    const c = r.child(key);
    const b = c.obj(o[key]);
    const out: StatBlock = {};
    for (const k of Object.keys(b)) {
        if (k.startsWith('_')) continue;
        if (!STAT_IDS.includes(k)) c.fail(k, `estadística desconocida`);
        out[k as StatId] = c.num(b, k);
    }
    return out;
}

function mods(r: Reader, o: Obj, key: string): Mod[] {
    if (o[key] === undefined) return [];
    return r.arr(o, key).map((v, i) => {
        const c = r.child(`${key}[${i}]`);
        const m = c.obj(v);
        return {
            stat: stat(c, m),
            op: c.str(m, 'op', ['flat', 'percent']) as 'flat' | 'percent',
            value: c.num(m, 'value'),
        };
    });
}

function element(r: Reader, o: Obj, key = 'element'): Element {
    return r.str(o, key, ELEMENTS) as Element;
}

function weapon(r: Reader, raw: unknown): WeaponDef {
    const o = r.obj(raw);
    const min = r.num(o, 'min', { min: 0 });
    return {
        min,
        max: r.num(o, 'max', { min }),
        element: element(r, o),
        speed: r.num(o, 'speed', { min: 0.1, max: 10 }),
        range: r.num(o, 'range', { min: 0.3, max: 30 }),
    };
}

/** Efectos que puede llevar una trampa (todos caen sobre quien la pisa). */
const TRAP_EFFECTS: readonly EffectDef['type'][] = ['damage', 'status', 'knockback', 'pull'];

function rankValues(r: Reader, o: Obj): RankValues {
    const values = r.arr(o, 'values').map((v, i) => r.child(`values[${i}]`).num({ v }, 'v'));
    if (values.length === 0) r.fail('values', 'hace falta una cifra por rango');
    if (o['crit'] === undefined) return { values };
    const crit = Array.isArray(o['crit'])
        ? r.arr(o, 'crit').map((v, i) => r.child(`crit[${i}]`).num({ v }, 'v'))
        : r.num(o, 'crit');
    return { values, crit };
}

function perRankDistance(r: Reader, o: Obj): { perRank?: number } {
    return o['perRank'] === undefined ? {} : { perRank: r.num(o, 'perRank', { min: 0, max: 5 }) };
}

export function parseEffect(r: Reader, raw: unknown): EffectDef {
    const o = r.obj(raw);
    const type = r.str(o, 'type', [
        'damage',
        'heal',
        'status',
        'shield',
        'knockback',
        'dash',
        'teleport',
        'restoreResource',
        'summon',
        'zone',
        'blink',
        'swap',
        'pull',
        'recoil',
        'wall',
        'trap',
        'reveal',
        'chain',
        'bonusVsStatus',
        'selfStack',
        'power',
        'critChance',
        'critDamage',
        'fixedDamage',
        'pushDamage',
        'dispel',
        'shareDamage',
    ]);
    switch (type) {
        case 'damage': {
            const min = r.num(o, 'min', { min: 0 });
            const e: Extract<EffectDef, { type: 'damage' }> = {
                type,
                min,
                max: r.num(o, 'max', { min }),
                element: element(r, o),
                scaling: r.num(o, 'scaling', { min: 0, def: 0 }),
            };
            if (o['perLevel'] !== undefined) e.perLevel = r.num(o, 'perLevel', { min: 0, max: 100 });
            if (o['lifesteal'] !== undefined) e.lifesteal = r.num(o, 'lifesteal', { min: 0, max: 1 });
            return e;
        }
        case 'heal': {
            const min = r.num(o, 'min', { min: 0 });
            const e: Extract<EffectDef, { type: 'heal' }> = {
                type,
                min,
                max: r.num(o, 'max', { min }),
                scaling: r.num(o, 'scaling', { min: 0, def: 0 }),
            };
            if (o['perLevel'] !== undefined) e.perLevel = r.num(o, 'perLevel', { min: 0, max: 100 });
            return e;
        }
        case 'status': {
            const e: EffectDef = { type, statusId: r.str(o, 'statusId') };
            if (o['duration'] !== undefined) e.duration = r.num(o, 'duration', { min: 0.1 });
            if (o['chance'] !== undefined) e.chance = r.num(o, 'chance', { min: 0, max: 1 });
            if (o['rankModifiers'] !== undefined)
                e.rankModifiers = r.arr(o, 'rankModifiers').map((v, i) => {
                    const c = r.child(`rankModifiers[${i}]`);
                    const m = c.obj(v);
                    return {
                        stat: stat(c, m),
                        op: c.str(m, 'op', ['flat', 'percent']) as 'flat' | 'percent',
                        ...rankValues(c, m),
                    };
                });
            if (o['rankCounter'] !== undefined) {
                const c = r.child('rankCounter');
                e.rankCounter = rankValues(c, c.obj(o['rankCounter']));
            }
            return e;
        }
        case 'shield': {
            const e: EffectDef = {
                type,
                amount: r.num(o, 'amount', { min: 1 }),
                duration: r.num(o, 'duration', { min: 0.1 }),
            };
            if (o['perLevel'] !== undefined) e.perLevel = r.num(o, 'perLevel', { min: 0, max: 100 });
            return e;
        }
        case 'knockback':
            return {
                type,
                distance: r.num(o, 'distance', { min: 0.1, max: 20 }),
                ...perRankDistance(r, o),
                ...(o['fromCenter'] === true ? { fromCenter: true } : {}),
            };
        case 'dash':
            return { type, distance: r.num(o, 'distance', { min: 0.1, max: 30 }), ...perRankDistance(r, o) };
        case 'teleport':
            return { type, maxDistance: r.num(o, 'maxDistance', { min: 0.5, max: 40 }) };
        case 'restoreResource': {
            const amount = r.num(o, 'amount', { min: 1 });
            if (o['percent'] === undefined) return { type, amount };
            return { type, amount, percent: r.num(o, 'percent', { min: 0, max: 100 }) };
        }
        case 'blink':
            return { type, maxDistance: r.num(o, 'maxDistance', { min: 0.5, max: 40 }) };
        case 'swap':
            return { type };
        case 'pull':
            return {
                type,
                distance: r.num(o, 'distance', { min: 0.1, max: 30 }),
                ...perRankDistance(r, o),
                ...(o['toCenter'] === true ? { toCenter: true } : {}),
            };
        case 'recoil':
            return { type, distance: r.num(o, 'distance', { min: 0.1, max: 20 }), ...perRankDistance(r, o) };
        case 'wall':
            return {
                type,
                length: r.num(o, 'length', { min: 0.5, max: 20 }),
                thickness: r.num(o, 'thickness', { min: 0.2, max: 5 }),
                duration: r.num(o, 'duration', { min: 0.5, max: 60 }),
            };
        case 'trap': {
            const e: EffectDef = {
                type,
                radius: r.num(o, 'radius', { min: 0.2, max: 5 }),
                duration: r.num(o, 'duration', { min: 1, max: 600 }),
                effects: effectList(r, o, 'effects'),
            };
            if (o['maxActive'] !== undefined) e.maxActive = r.num(o, 'maxActive', { int: true, min: 1, max: 20 });
            if (o['minSpacing'] !== undefined) e.minSpacing = r.num(o, 'minSpacing', { min: 0, max: 20 });
            // Lo que hace una trampa cae sobre quien la pisa.
            const bad = e.effects.findIndex((x) => !TRAP_EFFECTS.includes(x.type));
            if (bad >= 0) r.fail(`effects[${bad}]`, `una trampa sólo admite ${TRAP_EFFECTS.join(', ')}`);
            if (e.effects.length === 0) r.fail('effects', 'una trampa sin efectos no hace nada');
            return e;
        }
        case 'reveal':
            return {
                type,
                radius: r.num(o, 'radius', { min: 0.5, max: 40 }),
                duration: r.num(o, 'duration', { min: 0.1, max: 60 }),
            };
        case 'chain': {
            const e: EffectDef = {
                type,
                jumps: r.num(o, 'jumps', { int: true, min: 1, max: 10 }),
                radius: r.num(o, 'radius', { min: 0.5, max: 20 }),
            };
            if (o['onlyStatus'] !== undefined) e.onlyStatus = r.str(o, 'onlyStatus');
            if (o['falloffPercent'] !== undefined) e.falloffPercent = r.num(o, 'falloffPercent', { min: 0, max: 100 });
            if (o['damagePerJump'] !== undefined) e.damagePerJump = r.num(o, 'damagePerJump', { min: 0 });
            return e;
        }
        case 'bonusVsStatus': {
            const e: EffectDef = {
                type,
                statusId: r.str(o, 'statusId'),
                bonusDamage: r.num(o, 'bonusDamage', { min: 0 }),
            };
            if (o['consume'] !== undefined) e.consume = flag(r, o, 'consume');
            return e;
        }
        case 'selfStack':
            return {
                type,
                percent: r.num(o, 'percent', { min: 0.1, max: 500 }),
                max: r.num(o, 'max', { int: true, min: 1, max: 50 }),
                duration: r.num(o, 'duration', { min: 1, max: 600 }),
            };
        case 'power':
            return {
                type,
                value: r.num(o, 'value', { min: 0.1, max: 500 }),
                duration: r.num(o, 'duration', { min: 0.1, max: 600 }),
            };
        case 'critChance':
            return {
                type,
                value: r.num(o, 'value', { min: 0.1, max: 100 }),
                duration: r.num(o, 'duration', { min: 0.1, max: 600 }),
            };
        case 'critDamage':
            return {
                type,
                value: r.num(o, 'value', { min: 0.1, max: 500 }),
                duration: r.num(o, 'duration', { min: 0.1, max: 600 }),
            };
        case 'fixedDamage': {
            const e: EffectDef = {
                type,
                value: r.num(o, 'value', { min: 0, max: 10000 }),
                duration: r.num(o, 'duration', { min: 0.1, max: 600 }),
            };
            if (o['perLevel'] !== undefined) e.perLevel = r.num(o, 'perLevel', { min: 0, max: 100 });
            return e;
        }
        case 'pushDamage': {
            const e: EffectDef = {
                type,
                value: r.num(o, 'value', { min: 0.1, max: 1000 }),
                duration: r.num(o, 'duration', { min: 0.1, max: 600 }),
            };
            if (o['perLevel'] !== undefined) e.perLevel = r.num(o, 'perLevel', { min: 0, max: 100 });
            return e;
        }
        case 'dispel': {
            const e: EffectDef = { type };
            if (o['kind'] !== undefined) e.kind = r.str(o, 'kind', ['buff', 'debuff']) as 'buff' | 'debuff';
            if (o['statusId'] !== undefined) e.statusId = r.str(o, 'statusId');
            return e;
        }
        case 'shareDamage':
            return {
                type,
                percent: r.num(o, 'percent', { min: 0.01, max: 1 }),
                duration: r.num(o, 'duration', { min: 0.1, max: 600 }),
            };
        case 'summon':
            return {
                type,
                archetype: r.str(o, 'archetype'),
                count: r.num(o, 'count', { int: true, min: 1, max: 5 }),
                duration: r.num(o, 'duration', { min: 1 }),
            };
        default: {
            const every = r.num(o, 'every', { min: 0.1 });
            const effects = r.arr(o, 'effects').map((v, i) => parseEffect(r.child(`effects[${i}]`), v));
            if (effects.some((e) => e.type === 'zone')) r.fail('effects', 'una zona no puede contener otra zona');
            return {
                type: 'zone',
                radius: r.num(o, 'radius', { min: 0.2, max: 20 }),
                duration: r.num(o, 'duration', { min: every }),
                every,
                effects,
                ...(o['veil'] === undefined ? {} : { veil: r.str(o, 'veil') }),
            };
        }
    }
}

function effectList(r: Reader, o: Obj, key: string): EffectDef[] {
    return r.arr(o, key).map((v, i) => parseEffect(r.child(`${key}[${i}]`), v));
}

function area(r: Reader, raw: unknown): AreaDef {
    const o = r.obj(raw);
    const type = r.str(o, 'type', ['self', 'single', 'circle', 'cone', 'line', 'cross', 'square', 'star']);
    if (type === 'cross')
        return { type, arm: r.num(o, 'arm', { min: 0.2, max: 30 }), width: r.num(o, 'width', { min: 0.1, max: 10 }) };
    if (type === 'star')
        return {
            type,
            arm: r.num(o, 'arm', { min: 0.2, max: 30 }),
            width: r.num(o, 'width', { min: 0.1, max: 10, def: 1 }),
            // La estrella cae en el cursor salvo `atTarget: false` (así la apuntan el alcance, la
            // línea de visión, la vista previa y el efecto). Con `=== true` el daño salía en el lanzador.
            atTarget: o['atTarget'] !== false,
        };
    if (type === 'square')
        return { type, size: r.num(o, 'size', { min: 0.2, max: 30 }), atTarget: o['atTarget'] === true };
    if (type === 'self' || type === 'single') return { type };
    if (type === 'circle')
        return { type, radius: r.num(o, 'radius', { min: 0.2, max: 30 }), atTarget: o['atTarget'] === true };
    if (type === 'cone')
        return {
            type,
            length: r.num(o, 'length', { min: 0.2, max: 30 }),
            angleDeg: r.num(o, 'angleDeg', { min: 1, max: 360 }),
        };
    return {
        type: 'line',
        length: r.num(o, 'length', { min: 0.2, max: 40 }),
        width: r.num(o, 'width', { min: 0.1, max: 10 }),
    };
}

function parseClass(id: string, o: Obj, r: Reader): ClassDef {
    const rc = r.child('resource');
    const res = rc.obj(o['resource']);
    const c: ClassDef = {
        id,
        name: r.str(o, 'name'),
        description: r.str(o, 'description'),
        role: r.str(o, 'role'),
        icon: r.str(o, 'icon'),
        resource: {
            id: rc.str(res, 'id'),
            name: rc.str(res, 'name'),
            color: rc.str(res, 'color'),
            max: rc.num(res, 'max', { min: 1 }),
            regenPerSecond: rc.num(res, 'regenPerSecond', { min: 0 }),
        },
        baseStats: statBlock(r, o, 'baseStats'),
        statsPerLevel: statBlock(r, o, 'statsPerLevel'),
        affinity: r.arr(o, 'affinity').map((v, i) => {
            if (!(ELEMENTS as readonly unknown[]).includes(v))
                r.fail(`affinity[${i}]`, `debe ser uno de ${ELEMENTS.join(', ')}`);
            return v as Element;
        }),
        affinityBonus: r.num(o, 'affinityBonus', { min: 0, max: 200 }),
        startingSpells: strList(r, o, 'startingSpells'),
        startingItems: r.arr(o, 'startingItems').map((v, i) => {
            const c2 = r.child(`startingItems[${i}]`);
            const si = c2.obj(v);
            return { itemId: c2.str(si, 'itemId'), quantity: c2.num(si, 'quantity', { int: true, min: 1, def: 1 }) };
        }),
        startingHotbar: r.arr(o, 'startingHotbar').map((v, i) => {
            if (v !== null && (typeof v !== 'string' || v.length === 0))
                r.fail(`startingHotbar[${i}]`, 'se esperaba un id de hechizo o null');
            return v as string | null;
        }),
    };
    if (o['mainStat'] !== undefined) c.mainStat = r.str(o, 'mainStat', PRIMARY_STATS) as PrimaryStat;
    return c;
}

function parseSpell(id: string, o: Obj, r: Reader): SpellDef {
    const pr = r.child('perRank');
    const per = pr.obj(o['perRank']);
    const a = area(r.child('area'), o['area']);
    const range = r.num(o, 'range', { min: 0, max: 60 });
    if ((a.type === 'single' || (a.type === 'circle' && a.atTarget)) && range <= 0)
        r.fail('range', 'un hechizo con objetivo necesita range > 0');
    const classId = o['classId'];
    if (classId !== null && typeof classId !== 'string') r.fail('classId', 'se esperaba un id de clase o null');
    const effects = effectList(r, o, 'effects');
    if (effects.length === 0) r.fail('effects', 'un hechizo necesita al menos un efecto');
    return {
        id,
        name: r.str(o, 'name'),
        description: r.str(o, 'description'),
        icon: r.str(o, 'icon'),
        element: element(r, o),
        classId,
        unlockLevel: r.num(o, 'unlockLevel', { int: true, min: 1, max: 200, def: 1 }),
        resourceCost: r.num(o, 'resourceCost', { min: 0 }),
        cooldown: r.num(o, 'cooldown', { min: 0 }),
        globalCooldown: r.num(o, 'globalCooldown', { min: 0, max: 5 }),
        castTime: r.num(o, 'castTime', { min: 0, max: 5 }),
        range,
        area: a,
        projectileSpeed:
            o['projectileSpeed'] === null || o['projectileSpeed'] === undefined
                ? null
                : r.num(o, 'projectileSpeed', { min: 1, max: 200 }),
        effects,
        maxRank: r.num(o, 'maxRank', { int: true, min: 1, max: 10 }),
        perRank: {
            effectPercent: pr.num(per, 'effectPercent', { min: 0, max: 200 }),
            ...(per['areaPercent'] !== undefined
                ? { areaPercent: pr.num(per, 'areaPercent', { min: 0, max: 100, def: 0 }) }
                : {}),
            ...(per['cooldownPercent'] !== undefined
                ? { cooldownPercent: pr.num(per, 'cooldownPercent', { min: 0, max: 18, def: 0 }) }
                : {}),
        },
        critChance: r.num(o, 'critChance', { min: 0, max: 1, def: 0 }),
        critBonus: r.num(o, 'critBonus', { min: 0, max: 10, def: 0 }),
        tags: o['tags'] === undefined ? [] : strList(r, o, 'tags'),
        friendlyFire: flag(r, o, 'friendlyFire'),
        ...(flag(r, o, 'allyTargetable') ? { allyTargetable: true } : {}),
        castWhileMoving: flag(r, o, 'castWhileMoving'),
        ...(flag(r, o, 'offGlobalCooldown') ? { offGlobalCooldown: true } : {}),
        ...(flag(r, o, 'devOnly') ? { devOnly: true } : {}),
    };
}

function flag(r: Reader, o: Obj, key: string): boolean {
    const v = o[key];
    if (v !== undefined && typeof v !== 'boolean') r.fail(key, 'se esperaba true o false');
    return v === true;
}

function parseStatus(id: string, o: Obj, r: Reader): StatusDef {
    const s: StatusDef = {
        id,
        name: r.str(o, 'name'),
        description: r.str(o, 'description'),
        icon: r.str(o, 'icon'),
        kind: r.str(o, 'kind', ['buff', 'debuff']) as 'buff' | 'debuff',
        duration: r.num(o, 'duration', { min: 0.1 }),
        maxStacks: r.num(o, 'maxStacks', { int: true, min: 1, max: 20 }),
        modifiers: mods(r, o, 'modifiers'),
    };
    if (o['tick'] !== undefined) {
        const tr = r.child('tick');
        const t = tr.obj(o['tick']);
        const effect = parseEffect(tr.child('effect'), t['effect']);
        if (effect.type !== 'damage' && effect.type !== 'heal' && effect.type !== 'restoreResource')
            tr.fail('effect', 'un estado sólo puede repetir daño, curación o recurso');
        s.tick = { every: tr.num(t, 'every', { min: 0.1 }), effect };
    }
    if (o['control'] !== undefined)
        s.control = r.str(o, 'control', ['stun', 'root', 'silence']) as 'stun' | 'root' | 'silence';
    if (flag(r, o, 'immune')) s.immune = true;
    if (o['vs'] !== undefined) s.vs = r.str(o, 'vs', ['ranged', 'melee']) as 'ranged' | 'melee';
    if (flag(r, o, 'reflect')) s.reflect = true;
    if (flag(r, o, 'rewind')) s.rewind = true;
    if (o['counter'] !== undefined) {
        const cr = r.child('counter');
        s.counter = { percent: cr.num(cr.obj(o['counter']), 'percent', { min: 1, max: 500 }) };
    }
    if ((s.immune || s.reflect || s.counter || s.rewind) && s.kind !== 'buff')
        r.fail('kind', 'inmunidad, reenvío, contra y retroceso son mejoras (buff)');
    if (o['hinder'] !== undefined) {
        const hr = r.child('hinder');
        const h = hr.obj(o['hinder']);
        const family = hr.str(h, 'family', HINDER_FAMILIES) as HinderFamily;
        s.hinder = { family };
        if (h['cooldownSlow'] !== undefined) s.hinder.cooldownSlow = hr.num(h, 'cooldownSlow', { min: 0, max: 0.95 });
        if (h['castDelay'] !== undefined) s.hinder.castDelay = hr.num(h, 'castDelay', { min: 0, max: 5 });
        if (h['failChance'] !== undefined) s.hinder.failChance = hr.num(h, 'failChance', { min: 0, max: 1 });
        if (s.kind !== 'debuff') r.fail('kind', 'un control (hinder) es un perjuicio (debuff)');
    }
    if (o['conceal'] !== undefined) {
        const cr = r.child('conceal');
        const c = cr.obj(o['conceal']);
        s.conceal = {
            seenWithin: cr.num(c, 'seenWithin', { min: 0, max: 20 }),
            revealSeconds: cr.num(c, 'revealSeconds', { min: 0, max: 20 }),
        };
    }
    return s;
}

function parseItem(id: string, o: Obj, r: Reader): ItemDef {
    const category = r.str(o, 'category', ITEM_CATEGORIES) as ItemDef['category'];
    const slotRaw = o['slot'];
    const slot =
        slotRaw === null || slotRaw === undefined
            ? null
            : (r.str(o, 'slot', [...EQUIP_SLOTS, 'ring', 'huaca']) as ItemDef['slot']);
    const equippable = category === 'weapon' || category === 'armor' || category === 'jewel';
    if (equippable && slot === null) r.fail('slot', 'un objeto equipable necesita hueco');
    if (!equippable && slot !== null) r.fail('slot', 'sólo armas, armaduras y joyas tienen hueco');
    if (category === 'weapon' && slot !== 'weapon')
        r.fail('slot', 'un arma va en el hueco weapon (las de una mano valen también para la izquierda)');
    const maxStack = r.num(o, 'maxStack', { int: true, min: 1, max: 999 });
    const rolls = r.arr(o, 'rolls').map((v, i) => {
        const c = r.child(`rolls[${i}]`);
        const ro = c.obj(v);
        const min = c.num(ro, 'min');
        return {
            stat: stat(c, ro),
            op: c.str(ro, 'op', ['flat', 'percent']) as 'flat' | 'percent',
            min,
            max: c.num(ro, 'max', { min }),
        };
    });
    if (rolls.length > 0 && maxStack > 1)
        r.fail('maxStack', 'un objeto con tiradas no se apila (cada copia es distinta)');
    const it: ItemDef = {
        id,
        name: r.str(o, 'name'),
        description: r.str(o, 'description'),
        icon: r.str(o, 'icon'),
        category,
        slot,
        rarity: r.str(o, 'rarity', RARITIES) as Rarity,
        level: r.num(o, 'level', { int: true, min: 1, max: 200 }),
        value: r.num(o, 'value', { min: 0 }),
        maxStack,
        weight: r.num(o, 'weight', { min: 0.01, def: 1 }),
        implicit: mods(r, o, 'implicit'),
        rolls,
        dropWeight: r.num(o, 'dropWeight', { min: 0 }),
    };
    if (o['weapon'] !== undefined) it.weapon = weapon(r.child('weapon'), o['weapon']);
    if (category === 'weapon' && !it.weapon) r.fail('weapon', 'un arma necesita daño');
    if (o['use'] !== undefined) {
        const ur = r.child('use');
        const u = ur.obj(o['use']);
        const kind = ur.str(u, 'kind', ['effects', 'learnSpell', 'summonPet', 'recall', 'dungeonReturn', 'unlockFairy', 'makeover']);
        if (kind === 'effects')
            it.use = { kind, effects: effectList(ur, u, 'effects'), cooldown: ur.num(u, 'cooldown', { min: 0 }) };
        else if (kind === 'learnSpell') it.use = { kind, spellId: ur.str(u, 'spellId') };
        else if (kind === 'recall') it.use = { kind, cooldown: ur.num(u, 'cooldown', { min: 0 }) };
        else if (kind === 'dungeonReturn') it.use = { kind, cooldown: ur.num(u, 'cooldown', { min: 0 }) };
        else if (kind === 'unlockFairy') it.use = { kind };
        else if (kind === 'makeover') it.use = { kind, part: ur.str(u, 'part', MAKEOVER_PARTS) as MakeoverPart };
        else it.use = { kind: 'summonPet', petId: ur.str(u, 'petId') };
    }
    const needsUse: Partial<Record<ItemDef['category'], string>> = {
        consumable: 'effects',
        scroll: 'learnSpell',
        petCharm: 'summonPet',
    };
    const want = needsUse[category];
    const special = ['recall', 'dungeonReturn', 'unlockFairy', 'makeover'].includes(it.use?.kind ?? '');
    if (want && it.use?.kind !== want && !(category === 'consumable' && special))
        r.fail('use', `un objeto ${category} necesita use.kind = ${want}`);
    if (o['setId'] !== undefined) it.setId = r.str(o, 'setId');
    if (o['mount'] !== undefined) {
        const mr = r.child('mount');
        const mo = mr.obj(o['mount']);
        it.mount = {
            color: mr.str(mo, 'color'),
            accent: mr.str(mo, 'accent'),
            scale: mr.num(mo, 'scale', { min: 0.3, max: 3 }),
            rideHeight: mr.num(mo, 'rideHeight', { min: 0, max: 5 }),
        };
        if (mo['seatDrop'] !== undefined) it.mount.seatDrop = mr.num(mo, 'seatDrop', { min: 0.1, max: 1 });
        if (mo['model'] !== undefined) it.mount.model = mr.str(mo, 'model');
        if (mo['variant'] !== undefined) it.mount.variant = mr.str(mo, 'variant');
        if (Array.isArray(mo['variants']))
            it.mount.variants = (mo['variants'] as unknown[]).filter((v): v is string => typeof v === 'string');
        if (it.mount.variants && it.mount.variant && !it.mount.variants.includes(it.mount.variant))
            mr.fail('variant', 'la variante por defecto debe estar entre las elegibles');
        if (mo['flying'] === true) it.mount.flying = true;
    }
    if (slot === 'mount' && !it.mount) r.fail('mount', 'una montura necesita su aspecto');
    // `equipo-objetos`: tipo concreto (deducido si falta) y manos de las armas.
    if (o['kind'] !== undefined) {
        const kind = r.str(o, 'kind', ITEM_KINDS) as NonNullable<ItemDef['kind']>;
        if (!kindFitsSlot(kind, category, slot))
            r.fail(
                'kind',
                `«${kind}» no encaja con category ${category} y slot ${String(slot)} (va en ${String(slotForKind(kind))})`,
            );
        it.kind = kind;
    } else {
        it.kind = inferKind(it);
    }
    if (o['hands'] !== undefined) {
        if (!it.weapon) r.fail('hands', 'sólo las armas ocupan manos');
        it.hands = r.num(o, 'hands', { int: true, min: 1, max: 2 }) as 1 | 2;
    }
    return it;
}

function parseSet(id: string, o: Obj, r: Reader): ItemSetDef {
    return {
        id,
        name: r.str(o, 'name'),
        bonuses: r.arr(o, 'bonuses').map((v, i) => {
            const c = r.child(`bonuses[${i}]`);
            const b = c.obj(v);
            return { pieces: c.num(b, 'pieces', { int: true, min: 2, max: 9 }), modifiers: mods(c, b, 'modifiers') };
        }),
    };
}

function parsePet(id: string, o: Obj, r: Reader): PetDef {
    const behavior = r.str(o, 'behavior', ['fighter', 'collector', 'guardian']) as PetDef['behavior'];
    const p: PetDef = {
        id,
        name: r.str(o, 'name'),
        description: r.str(o, 'description'),
        icon: r.str(o, 'icon'),
        behavior,
        speed: r.num(o, 'speed', { min: 0.5, max: 30 }),
        followDistance: r.num(o, 'followDistance', { min: 0.5, max: 10 }),
        ownerBonus: mods(r, o, 'ownerBonus'),
        maxHealth: r.num(o, 'maxHealth', { min: 1, def: 50 }),
        reach: r.num(o, 'reach', { min: 1, max: 30, def: 8 }),
    };
    if (o['attack'] !== undefined) {
        const ar = r.child('attack');
        const a = ar.obj(o['attack']);
        const min = ar.num(a, 'min', { min: 0 });
        const oh = a['onHit'] === undefined ? null : ar.child('onHit');
        const oo = oh ? oh.obj(a['onHit']) : null;
        p.attack = {
            ...(oh && oo
                ? {
                      onHit: {
                          statusId: oh.str(oo, 'statusId'),
                          chance: oh.num(oo, 'chance', { min: 0, max: 1 }),
                          cooldown: oh.num(oo, 'cooldown', { min: 0 }),
                          ...(oo['duration'] !== undefined ? { duration: oh.num(oo, 'duration', { min: 0.1 }) } : {}),
                      },
                  }
                : {}),
            min,
            max: ar.num(a, 'max', { min }),
            element: element(ar, a),
            range: ar.num(a, 'range', { min: 0.3 }),
            cooldown: ar.num(a, 'cooldown', { min: 0.1 }),
        };
    }
    if (o['aura'] !== undefined) {
        const ar = r.child('aura');
        const a = ar.obj(o['aura']);
        p.aura = { every: ar.num(a, 'every', { min: 0.2 }), effect: parseEffect(ar.child('effect'), a['effect']) };
    }
    if (o['skins'] !== undefined) {
        const sr = r.child('skins');
        const so = sr.obj(o['skins']);
        const or = sr.child('options');
        const raw = so['options'];
        if (!Array.isArray(raw) || raw.length === 0) sr.fail('options', 'se esperaba una lista de aspectos');
        const options = (raw as unknown[]).map((v, i) => {
            const c = or.child(String(i));
            const x = c.obj(v);
            return { id: c.str(x, 'id'), name: c.str(x, 'name') };
        });
        if (new Set(options.map((s) => s.id)).size !== options.length) sr.fail('options', 'ids de aspecto repetidos');
        const def = sr.str(so, 'default');
        if (!options.some((s) => s.id === def)) sr.fail('default', `«${def}» no está entre los aspectos`);
        p.skins = { default: def, options };
    }
    if (behavior === 'fighter' && !p.attack) r.fail('attack', 'una mascota luchadora necesita ataque');
    if (behavior === 'guardian' && !p.aura) r.fail('aura', 'una mascota guardiana necesita aura');
    return p;
}

function parseLoot(id: string, o: Obj, r: Reader): LootTableDef {
    const gr = r.child('gold');
    const g = gr.obj(o['gold']);
    const gmin = gr.num(g, 'min', { int: true, min: 0 });
    return {
        id,
        gold: {
            min: gmin,
            max: gr.num(g, 'max', { int: true, min: gmin }),
            chance: gr.num(g, 'chance', { min: 0, max: 1 }),
        },
        rolls: r.num(o, 'rolls', { int: true, min: 0, max: 20 }),
        chance: r.num(o, 'chance', { min: 0, max: 1 }),
        entries: r.arr(o, 'entries').map((v, i) => {
            const c = r.child(`entries[${i}]`);
            const e = c.obj(v);
            const out: LootTableDef['entries'][number] = {
                itemId: c.str(e, 'itemId'),
                weight: c.num(e, 'weight', { min: 0 }),
            };
            if (e['min'] !== undefined) out.min = c.num(e, 'min', { int: true, min: 1 });
            if (e['max'] !== undefined) out.max = c.num(e, 'max', { int: true, min: out.min ?? 1 });
            return out;
        }),
    };
}

type EnemyTargeting = 'weakest';
type EnemyInfoWithTargeting = EnemyInfoDef & { targeting?: EnemyTargeting };

const INHERITED_ENEMY_INFO = [
    { id: 'comejen_raso', source: 'night_sato', name: 'Comején Raso', family: 'comejenes' },
    { id: 'comejen_soldado', source: 'cripta_bruto', name: 'Comején Soldado', family: 'comejenes' },
    { id: 'comejen_nido', source: 'crypt_warden', name: 'Nido de Comején', family: 'comejenes' },
    { id: 'comejenal_mayor', source: 'crypt_warden', name: 'Comejenal Mayor', family: 'comejenes' },
    { id: 'duende_tirapiedras', source: 'ranged', name: 'Duende Tirapiedras', family: 'duendes' },
    { id: 'duende_escondedor', source: 'melee', name: 'Duende Escondedor', family: 'duendes' },
    { id: 'duende_ladron', source: 'melee', name: 'Duende Ladrón', family: 'duendes' },
] as const;

function inheritNewArchetypeInfo(enemies: Record<string, EnemyInfoWithTargeting>): void {
    for (const entry of INHERITED_ENEMY_INFO) {
        if (enemies[entry.id]) continue;
        const source = enemies[entry.source];
        if (!source) throw new Error(`ficha RPG de origen desconocida: ${entry.source}`);
        enemies[entry.id] = { ...source, id: entry.id, name: entry.name, family: entry.family };
    }
}

function parseEnemyInfo(id: string, o: Obj, r: Reader): EnemyInfoWithTargeting {
    const lt = o['lootTable'];
    if (lt !== null && (typeof lt !== 'string' || lt.length === 0))
        r.fail('lootTable', 'se esperaba un id de tabla o null');
    const family = o['family'] === undefined ? undefined : (r.str(o, 'family', ENEMY_FAMILIES) as EnemyFamily);
    const targeting = o['targeting'] === undefined ? undefined : (r.str(o, 'targeting', ['weakest']) as EnemyTargeting);
    return {
        id,
        name: r.str(o, 'name'),
        level: r.num(o, 'level', { int: true, min: 1, max: 200 }),
        xp: r.num(o, 'xp', { min: 0 }),
        lootTable: lt,
        element: o['element'] === undefined ? 'earth' : element(r, o),
        stats: statBlock(r, o, 'stats'),
        ...(family !== undefined ? { family } : {}),
        ...(targeting !== undefined ? { targeting } : {}),
    };
}

function parseMerchant(id: string, o: Obj, r: Reader): MerchantDef {
    const pr = r.child('position');
    const po = pr.obj(o['position']);
    const devOnly = flag(r, o, 'devOnly');
    const crypt = flag(r, o, 'crypt');
    const fixedPrice = o['fixedPrice'] === undefined ? undefined : r.num(o, 'fixedPrice', { min: 0 });
    const maxLevelOffset =
        o['maxLevelOffset'] === undefined ? undefined : r.num(o, 'maxLevelOffset', { int: true, min: 0 });
    return {
        id,
        name: r.str(o, 'name'),
        title: r.str(o, 'title'),
        greeting: r.str(o, 'greeting'),
        position: { x: pr.num(po, 'x'), y: pr.num(po, 'y') },
        look: optStr(r, o, 'look', 'default'),
        buyMultiplier: r.num(o, 'buyMultiplier', { min: 0.1, max: 20 }),
        buybackSize: r.num(o, 'buybackSize', { int: true, min: 0, max: 40 }),
        stock: r.arr(o, 'stock').map((v, i) => {
            const c = r.child(`stock[${i}]`);
            const e = c.obj(v);
            const q = e['quantity'];
            if (q !== null && (typeof q !== 'number' || !Number.isInteger(q) || q < 1))
                c.fail('quantity', 'se esperaba un entero ≥ 1 o null (ilimitado)');
            return { itemId: c.str(e, 'itemId'), quantity: q as number | null };
        }),
        ...(devOnly ? { devOnly: true } : {}),
        ...(crypt ? { crypt: true } : {}),
        ...(fixedPrice !== undefined ? { fixedPrice } : {}),
        ...(maxLevelOffset !== undefined ? { maxLevelOffset } : {}),
    };
}

function parseFishing(raw: unknown): FishingDef {
    const r = new Reader('rpg/fishing.json');
    const o = r.obj(raw);
    const rr = r.child('rules');
    const ro = rr.obj(o['rules']);
    const br = rr.child('biteSeconds');
    const bo = br.obj(ro['biteSeconds']);
    const bmin = br.num(bo, 'min', { min: 0.2 });
    const spots: Record<string, FishingSpotDef> = {};
    for (const [id, so, sr] of entries(r, o, 'spots')) {
        spots[id] = {
            id,
            name: sr.str(so, 'name'),
            x: sr.num(so, 'x'),
            y: sr.num(so, 'y'),
            radius: sr.num(so, 'radius', { min: 1 }),
            // PN1-20: lóbulos del estanque, los mismos que en terrain.json.
            ...(so['lobes'] === undefined
                ? {}
                : {
                      lobes: sr.arr(so, 'lobes').map((v, i) => {
                          const lr = sr.child(`lobes[${i}]`);
                          const lo = lr.obj(v);
                          return { x: lr.num(lo, 'x'), y: lr.num(lo, 'y'), radius: lr.num(lo, 'radius', { min: 0.5 }) };
                      }),
                  }),
            lootTable: sr.str(so, 'lootTable'),
            nightLootTable: so['nightLootTable'] === undefined ? null : sr.str(so, 'nightLootTable'),
        };
    }
    return {
        rules: {
            castRange: rr.num(ro, 'castRange', { min: 0.5, max: 30 }),
            biteSeconds: { min: bmin, max: br.num(bo, 'max', { min: bmin }) },
            reactSeconds: rr.num(ro, 'reactSeconds', { min: 0.2, max: 10 }),
            nibbleChance: rr.num(ro, 'nibbleChance', { min: 0, max: 1 }),
            shoals: parseShoals(rr, ro),
        },
        spots,
    };
}

const EMPTY_PROFESSIONS: ProfessionsDef = {
    rules: {
        maxLevel: 1,
        xp: { base: 1, exponent: 1 },
        gatherRange: 2,
        stationRange: 5,
        fishingXp: 0,
        noXpGap: 60,
        minigame: { rounds: 3, needleSpeed: 1, bandHalfWidth: 0.1, maxRollShift: 0 },
    },
    professions: {},
    nodes: {},
    groves: [],
    stations: {},
    recipes: {},
};

function parseProfessions(raw: unknown): ProfessionsDef {
    const r = new Reader('rpg/professions.json');
    const o = r.obj(raw);
    const rr = r.child('rules');
    const ro = rr.obj(o['rules']);
    const xr = rr.child('xp');
    const xo = xr.obj(ro['xp']);
    const mr = rr.child('minigame');
    const mo = mr.obj(ro['minigame']);
    const professions: ProfessionsDef['professions'] = {};
    for (const [id, po, pr] of entries(r, o, 'professions')) {
        professions[id] = {
            id,
            name: pr.str(po, 'name'),
            icon: pr.str(po, 'icon'),
            verb: pr.str(po, 'verb'),
            description: pr.str(po, 'description'),
        };
    }
    const nodes: ProfessionsDef['nodes'] = {};
    for (const [id, no, nr] of entries(r, o, 'nodes')) {
        const min = nr.num(no, 'min', { int: true, min: 1 });
        const shape = nr.str(no, 'shape');
        if (shape !== 'tree' && shape !== 'rock' && shape !== 'plant')
            r.fail(`nodes.${id}.shape`, `forma desconocida "${shape}"`);
        nodes[id] = {
            id,
            name: nr.str(no, 'name'),
            profession: nr.str(no, 'profession'),
            level: nr.num(no, 'level', { int: true, min: 1 }),
            xp: nr.num(no, 'xp', { min: 0 }),
            itemId: nr.str(no, 'itemId'),
            min,
            max: nr.num(no, 'max', { int: true, min }),
            gatherSeconds: nr.num(no, 'gatherSeconds', { min: 0.1, max: 120 }),
            respawnSeconds: nr.num(no, 'respawnSeconds', { min: 0, max: 86400 }),
            shape: shape as GatherNodeDef['shape'],
            color: nr.str(no, 'color'),
        };
    }
    const groves = (Array.isArray(o['groves']) ? (o['groves'] as unknown[]) : []).map((g, i) => {
        const gr = r.child(`groves[${i}]`);
        const go = gr.obj(g);
        return {
            node: gr.str(go, 'node'),
            x: gr.num(go, 'x'),
            y: gr.num(go, 'y'),
            radius: gr.num(go, 'radius', { min: 0 }),
            count: gr.num(go, 'count', { int: true, min: 0, max: 200 }),
        };
    });
    const stations: ProfessionsDef['stations'] = {};
    for (const [id, so, sr] of entries(r, o, 'stations')) {
        const shape = sr.str(so, 'shape');
        if (shape !== 'anvil' && shape !== 'loom' && shape !== 'still')
            r.fail(`stations.${id}.shape`, `forma desconocida "${shape}"`);
        stations[id] = {
            id,
            name: sr.str(so, 'name'),
            profession: sr.str(so, 'profession'),
            x: sr.num(so, 'x'),
            y: sr.num(so, 'y'),
            shape: shape as 'anvil' | 'loom',
            ...(so['of'] === undefined ? {} : { of: sr.str(so, 'of') }),
        };
    }
    const recipes: ProfessionsDef['recipes'] = {};
    for (const [id, ro2, rc] of entries(r, o, 'recipes')) {
        const ir = rc.child('inputs');
        const inputs: RecipeDef['inputs'] = Object.keys(ir.obj(ro2['inputs'])).map((itemId) => ({
            itemId,
            quantity: ir.num(ir.obj(ro2['inputs']), itemId, { int: true, min: 1 }),
        }));
        recipes[id] = {
            id,
            profession: rc.str(ro2, 'profession'),
            level: rc.num(ro2, 'level', { int: true, min: 1 }),
            station: rc.str(ro2, 'station'),
            xp: rc.num(ro2, 'xp', { min: 0 }),
            output: rc.str(ro2, 'output'),
            inputs,
        };
    }
    return {
        rules: {
            maxLevel: rr.num(ro, 'maxLevel', { int: true, min: 1, max: 1000 }),
            xp: { base: xr.num(xo, 'base', { min: 1 }), exponent: xr.num(xo, 'exponent', { min: 0 }) },
            gatherRange: rr.num(ro, 'gatherRange', { min: 0.5, max: 30 }),
            stationRange: rr.num(ro, 'stationRange', { min: 0.5, max: 30 }),
            fishingXp: rr.num(ro, 'fishingXp', { min: 0 }),
            noXpGap: ro['noXpGap'] === undefined ? 60 : rr.num(ro, 'noXpGap', { int: true, min: 1 }),
            minigame: {
                rounds: mr.num(mo, 'rounds', { int: true, min: 1, max: 12 }),
                needleSpeed: mr.num(mo, 'needleSpeed', { min: 0.05, max: 10 }),
                bandHalfWidth: mr.num(mo, 'bandHalfWidth', { min: 0.01, max: 0.5 }),
                maxRollShift: mr.num(mo, 'maxRollShift', { min: 0, max: 1 }),
            },
        },
        professions,
        nodes,
        groves,
        stations,
        recipes,
    };
}

function checkPetEffects(c: RpgContent): void {
    for (const p of Object.values(c.pets)) {
        const id = p.attack?.onHit?.statusId;
        if (id && !c.statuses[id])
            new Reader('rpg/pets.json').fail(`pets.${p.id}.attack.onHit.statusId`, `estado desconocido "${id}"`);
    }
}

function checkProfessions(c: RpgContent): void {
    const p = c.professions;
    const f = 'professions.json';
    const fail = (_file: string, path: string, msg: string): never => new Reader(`rpg/${f}`).fail(path, msg);
    for (const n of Object.values(p.nodes)) {
        if (!p.professions[n.profession]) fail(f, `nodes.${n.id}.profession`, `oficio desconocido "${n.profession}"`);
        if (!c.items[n.itemId]) fail(f, `nodes.${n.id}.itemId`, `objeto desconocido "${n.itemId}"`);
    }
    p.groves.forEach((g, i) => {
        if (!p.nodes[g.node]) fail(f, `groves[${i}].node`, `recurso desconocido "${g.node}"`);
    });
    for (const s of Object.values(p.stations)) {
        if (!p.professions[s.profession])
            fail(f, `stations.${s.id}.profession`, `oficio desconocido "${s.profession}"`);
        if (s.of !== undefined) {
            const o = p.stations[s.of];
            if (!o || o.of !== undefined) fail(f, `stations.${s.id}.of`, `taller original desconocido "${s.of}"`);
            else if (o.profession !== s.profession || o.shape !== s.shape)
                fail(f, `stations.${s.id}.of`, `"${s.of}" es de otro oficio o forma`);
        }
    }
    for (const r of Object.values(p.recipes)) {
        if (!p.professions[r.profession]) fail(f, `recipes.${r.id}.profession`, `oficio desconocido "${r.profession}"`);
        if (!p.stations[r.station]) fail(f, `recipes.${r.id}.station`, `taller desconocido "${r.station}"`);
        else if (p.stations[r.station]!.of !== undefined)
            fail(f, `recipes.${r.id}.station`, `"${r.station}" es una copia de otro taller: usa el original`);
        if (!c.items[r.output]) fail(f, `recipes.${r.id}.output`, `objeto desconocido "${r.output}"`);
        for (const i of r.inputs)
            if (!c.items[i.itemId]) fail(f, `recipes.${r.id}.inputs`, `objeto desconocido "${i.itemId}"`);
    }
}

function parseShoals(rr: Reader, ro: Record<string, unknown>): ShoalRules | null {
    if (ro['shoals'] === undefined) return null;
    const c = rr.child('shoals');
    const o = c.obj(ro['shoals']);
    return {
        perSpot: c.num(o, 'perSpot', { int: true, min: 1, max: 12 }),
        radius: c.num(o, 'radius', { min: 0.5, max: 10 }),
        charges: c.num(o, 'charges', { int: true, min: 1, max: 50 }),
        respawnSeconds: c.num(o, 'respawnSeconds', { min: 0, max: 3600 }),
        ...(o['fish'] === undefined ? {} : { fish: parseFishRules(c, o) }),
    };
}

/** PN1-20: peces con IA propia dentro de los bancos. */
function parseFishRules(rr: Reader, ro: Record<string, unknown>): FishRules {
    const c = rr.child('fish');
    const o = c.obj(ro['fish']);
    return {
        speed: c.num(o, 'speed', { min: 0.1, max: 10 }),
        returnSeconds: c.num(o, 'returnSeconds', { min: 0, max: 600 }),
        pressurePerCatch: c.num(o, 'pressurePerCatch', { min: 0, max: 10 }),
        pressureDecay: c.num(o, 'pressureDecay', { min: 0, max: 10 }),
        maxRespawnFactor: c.num(o, 'maxRespawnFactor', { min: 1, max: 20 }),
    };
}

// ─── Energía y botín de fin de combate (`muerte-botin`) ─────────────────────

const DEFAULT_ENERGY: EnergyDef = {
    id: 'pulse',
    name: 'Pulso',
    description: '',
    color: '#e0465a',
    max: 100,
    start: 100,
    deathCost: 0,
    reviveAt: 1,
    regenPerMinute: 0,
    rest: { radius: 0, perSecond: 0 },
    items: {},
    penalty: { mode: 'weakened', name: '', description: '', clearAt: 1, modifiers: [] },
};

const DEFAULT_SPOILS: SpoilsRules = {
    lootMode: 'ground',
    calmSeconds: 3,
    autoCloseSeconds: 12,
    weights: { damage: 1, healing: 0, time: 0 },
    minXpShare: 1,
};

function parseEnergy(raw: unknown): EnergyDef {
    const r = new Reader('rpg/energy.json');
    const o = r.obj(raw);
    const max = r.num(o, 'max', { min: 1, max: 100000 });
    const rr = r.child('rest');
    const ro = rr.obj(o['rest']);
    const ir = r.child('items');
    const io = ir.obj(o['items'] ?? {});
    const items: Record<string, number> = {};
    for (const k of Object.keys(io)) if (!k.startsWith('_')) items[k] = ir.num(io, k, { min: 0, max });
    const pr = r.child('penalty');
    const po = pr.obj(o['penalty']);
    return {
        id: r.str(o, 'id'),
        name: r.str(o, 'name'),
        description: optStr(r, o, 'description', ''),
        color: optStr(r, o, 'color', '#e0465a'),
        max,
        start: r.num(o, 'start', { min: 0, max }),
        deathCost: r.num(o, 'deathCost', { min: 0, max }),
        reviveAt: r.num(o, 'reviveAt', { min: 0, max }),
        regenPerMinute: r.num(o, 'regenPerMinute', { min: 0 }),
        rest: { radius: rr.num(ro, 'radius', { min: 0, max: 50 }), perSecond: rr.num(ro, 'perSecond', { min: 0 }) },
        items,
        penalty: {
            mode: pr.str(po, 'mode', ['weakened']) as 'weakened',
            name: pr.str(po, 'name'),
            description: optStr(pr, po, 'description', ''),
            clearAt: pr.num(po, 'clearAt', { min: 0.01, max }),
            modifiers: mods(pr, po, 'modifiers'),
        },
    };
}

function parseSpoils(raw: unknown): SpoilsRules {
    const r = new Reader('rpg/spoils.json');
    const o = r.obj(raw);
    const wr = r.child('weights');
    const wo = wr.obj(o['weights']);
    const weights = {
        damage: wr.num(wo, 'damage', { min: 0 }),
        healing: wr.num(wo, 'healing', { min: 0 }),
        time: wr.num(wo, 'time', { min: 0 }),
    };
    if (weights.damage + weights.healing + weights.time <= 0) r.fail('weights', 'algún peso debe ser > 0');
    return {
        lootMode: r.str(o, 'lootMode', ['window', 'ground']) as 'window' | 'ground',
        calmSeconds: r.num(o, 'calmSeconds', { min: 0.2, max: 60 }),
        autoCloseSeconds: r.num(o, 'autoCloseSeconds', { min: 1, max: 600 }),
        weights,
        minXpShare: r.num(o, 'minXpShare', { min: 0, max: 1 }),
    };
}

// ─── Misiones y diálogos (Slice 06) ─────────────────────────────────────────

function optList<T>(r: Reader, o: Obj, key: string, read: (rr: Reader, v: unknown) => T): T[] {
    if (o[key] === undefined) return [];
    return r.arr(o, key).map((v, i) => read(r.child(`${key}[${i}]`), v));
}

function parseCondition(r: Reader, raw: unknown): DialogueCondition {
    const o = r.obj(raw);
    const type = r.str(o, 'type', ['quest', 'level', 'hasItem', 'class', 'not', 'flag']);
    switch (type) {
        case 'quest': {
            const st = o['states'] === undefined ? [r.str(o, 'state', QUEST_STATES)] : strList(r, o, 'states');
            st.forEach((x, i) => {
                if (!(QUEST_STATES as readonly string[]).includes(x))
                    r.fail(`states[${i}]`, `debe ser uno de ${QUEST_STATES.join(', ')}`);
            });
            return { type, questId: r.str(o, 'questId'), states: st as QuestState[] };
        }
        case 'level': {
            const min = r.num(o, 'min', { int: true, min: 1, def: 1 });
            return { type, min, max: r.num(o, 'max', { int: true, min, def: 999 }) };
        }
        case 'hasItem':
            return { type, itemId: r.str(o, 'itemId'), quantity: r.num(o, 'quantity', { int: true, min: 1, def: 1 }) };
        case 'class': {
            const classes = strList(r, o, 'classes');
            if (classes.length === 0) r.fail('classes', 'hace falta al menos una clase');
            return { type, classes };
        }
        case 'flag':
            return { type, flag: r.str(o, 'flag') };
        default:
            return { type: 'not', condition: parseCondition(r.child('condition'), o['condition']) };
    }
}

function parseAction(r: Reader, raw: unknown): DialogueAction {
    const o = r.obj(raw);
    const type = r.str(o, 'type', ['acceptQuest', 'completeQuest', 'openShop', 'playClip', 'enterDungeon', 'leaveDungeon', 'boardBoat', 'setFlag', 'practice']);
    if (type === 'openShop' || type === 'leaveDungeon' || type === 'boardBoat') return { type };
    if (type === 'playClip') return { type, clip: r.str(o, 'clip') };
    if (type === 'practice') {
        const order = r.str(o, 'order', ['enter', 'leave', 'rehearse', 'bags']);
        if (order !== 'bags') return { type, order: order as 'enter' | 'leave' | 'rehearse' };
        const bags = r.num(o, 'bags');
        if (!Number.isInteger(bags) || bags < 0 || bags > MAX_BAGS) r.fail('bags', `se esperaba un entero de 0 a ${MAX_BAGS}`);
        return { type, order: { bags } };
    }
    if (type === 'setFlag') return { type, flag: r.str(o, 'flag') };
    if (type === 'enterDungeon') {
        const floor = o.floor === undefined || o.floor === null ? null : r.num(o, 'floor');
        // PN1-26: `dungeon` = id de la mazmorra; sin él, la Cripta.
        return o.dungeon === undefined ? { type, floor } : { type, floor, dungeon: r.str(o, 'dungeon') };
    }
    return { type: type as 'acceptQuest' | 'completeQuest', questId: r.str(o, 'questId') };
}

function parseDialogue(r: Reader, raw: unknown): DialogueDef {
    const o = r.obj(raw);
    const nodes: DialogueDef['nodes'] = {};
    for (const [id, no, nr] of entries(r, o, 'nodes')) {
        nodes[id] = {
            text: nr.str(no, 'text'),
            options: optList(nr, no, 'options', (or, v) => {
                const op = or.obj(v);
                const next = op['next'];
                if (next !== undefined && next !== null && (typeof next !== 'string' || next.length === 0))
                    or.fail('next', 'se esperaba un id de nodo o null');
                return {
                    text: or.str(op, 'text'),
                    conditions: optList(or, op, 'conditions', parseCondition),
                    actions: optList(or, op, 'actions', parseAction),
                    next: (next as string | undefined) ?? null,
                };
            }),
        };
    }
    const entry = r.arr(o, 'entry').map((v, i) => {
        const c = r.child(`entry[${i}]`);
        const e = c.obj(v);
        const node = c.str(e, 'node');
        if (!nodes[node]) c.fail('node', `nodo desconocido "${node}"`);
        return { node, conditions: optList(c, e, 'conditions', parseCondition) };
    });
    if (entry.length === 0) r.fail('entry', 'hace falta al menos una entrada');
    for (const [id, n] of Object.entries(nodes)) {
        if (n.options.length === 0)
            r.child(`nodes.${id}`).fail('options', 'el nodo debe tener al menos una opción de salida');
        n.options.forEach((op, i) => {
            if (op.next !== null && !nodes[op.next])
                r.fail(`nodes.${id}.options[${i}].next`, `nodo desconocido "${op.next}"`);
        });
    }
    return { entry, nodes };
}

function parseNpc(merchants: Record<string, MerchantDef>) {
    return (id: string, o: Obj, r: Reader): NpcDef => {
        const dialogueReader = r.child('dialogue');
        const dialogue = parseDialogue(dialogueReader, o['dialogue']);
        const checkLeaveDungeon = (crypt: boolean): void => {
            if (crypt) return;
            for (const [nodeId, node] of Object.entries(dialogue.nodes))
                node.options.forEach((option, optionIndex) =>
                    option.actions.forEach((action, actionIndex) => {
                        if (action.type === 'leaveDungeon')
                            dialogueReader
                                .child(`nodes.${nodeId}`)
                                .child(`options[${optionIndex}]`)
                                .child(`actions[${actionIndex}]`)
                                .fail('type', 'leaveDungeon sólo se permite en PNJ con crypt: true o salida: true');
                    }),
                );
        };
        if (o['merchant'] === true) {
            // Mercader con diálogo: nombre, sitio y aspecto salen de merchants.json.
            const m = merchants[id];
            if (!m) r.fail('merchant', `no hay mercader "${id}" en merchants.json`);
            checkLeaveDungeon(m.crypt === true);
            return {
                id,
                name: m.name,
                title: m.title,
                position: { ...m.position },
                look: m.look,
                ...(o['model'] === undefined ? {} : { model: r.str(o, 'model') }),
                merchantId: id,
                dialogue,
                ...(m.crypt ? { crypt: true } : {}),
            };
        }
        const model = o['model'] === undefined ? undefined : r.str(o, 'model');
        const crypt = flag(r, o, 'crypt');
        const salida = flag(r, o, 'salida');
        checkLeaveDungeon(crypt || salida);
        const practice = flag(r, o, 'practice');
        const navidad = flag(r, o, 'navidad');
        let interior: NpcDef['interior'];
        if (o['interior'] !== undefined) {
            const ir = r.child('interior');
            const io = ir.obj(o['interior']);
            interior = {
                room: ir.str(io, 'room', ['iglesia', 'salon']),
                x: ir.num(io, 'x', { min: 0 }),
                y: ir.num(io, 'y', { min: 0 }),
            };
        }
        return {
            id,
            name: r.str(o, 'name'),
            title: r.str(o, 'title'),
            position: r.vec(o, 'position'),
            look: optStr(r, o, 'look', 'default'),
            model,
            merchantId: null,
            dialogue,
            ...(crypt ? { crypt: true } : {}),
            ...(practice ? { practice: true } : {}),
            ...(navidad ? { navidad: true } : {}),
            ...(salida ? { salida: true } : {}),
            ...(interior ? { interior } : {}),
        };
    };
}

function parseObjective(r: Reader, raw: unknown): QuestObjectiveDef {
    const o = r.obj(raw);
    const type = r.str(o, 'type', ['kill', 'collect', 'fish', 'talk', 'reach', 'leave', 'route', 'dungeon']);
    const text = r.str(o, 'text');
    switch (type) {
        case 'kill': {
            const archetypes = strList(r, o, 'archetypes');
            if (archetypes.length === 0) r.fail('archetypes', 'hace falta al menos un arquetipo');
            const def: QuestObjectiveDef = {
                type,
                archetypes,
                count: r.num(o, 'count', { int: true, min: 1, max: 999 }),
                text,
            };
            if (o['spawn'] !== undefined) {
                const sr = r.child('spawn');
                const so = sr.obj(o['spawn']);
                def.spawn = {
                    x: sr.num(so, 'x'),
                    y: sr.num(so, 'y'),
                    radius: sr.num(so, 'radius', { min: 0, max: 40, def: 4 }),
                };
                if (so['levelMax'] !== undefined) def.spawn.levelMax = sr.num(so, 'levelMax', { int: true, min: 1, max: 200 });
                if (so['groups'] !== undefined) {
                    const groups = sr.arr(so, 'groups').map((v, gi) => {
                        const gr = sr.child(`groups[${gi}]`);
                        const go = gr.obj(v);
                        return {
                            x: gr.num(go, 'x'),
                            y: gr.num(go, 'y'),
                            radius: gr.num(go, 'radius', { min: 0, max: 40, def: def.spawn!.radius }),
                        };
                    });
                    if (groups.length === 0) sr.fail('groups', 'sin grupos');
                    def.spawn.groups = groups;
                }
            }
            return def;
        }
        case 'collect':
            return {
                type,
                itemId: r.str(o, 'itemId'),
                count: r.num(o, 'count', { int: true, min: 1, max: 999 }),
                consume: o['consume'] !== false,
                text,
            };
        case 'fish': {
            const def: QuestObjectiveDef = {
                type,
                itemIds: o['itemIds'] === undefined ? [] : strList(r, o, 'itemIds'),
                count: r.num(o, 'count', { int: true, min: 1, max: 999 }),
                text,
            };
            if (o['site'] !== undefined) {
                const sr = r.child('site');
                const so = sr.obj(o['site']);
                def.site = { x: sr.num(so, 'x'), y: sr.num(so, 'y') };
            }
            return def;
        }
        case 'talk': {
            // PN1-04: `itemId` = hay que llevarlo encima al hablar («enséñale la anguila»).
            const def: QuestObjectiveDef = { type, npcId: r.str(o, 'npcId'), text };
            if (o['itemId'] !== undefined) def.itemId = r.str(o, 'itemId');
            if (o['reply'] !== undefined) def.reply = r.str(o, 'reply');
            return def;
        }
        case 'leave':
            return {
                type,
                itemId: r.str(o, 'itemId'),
                count: r.num(o, 'count', { int: true, min: 1, max: 999 }),
                x: r.num(o, 'x'),
                y: r.num(o, 'y'),
                radius: r.num(o, 'radius', { min: 0.5, max: 60 }),
                text,
            };
        case 'route': {
            const points = r.arr(o, 'points').map((v, i) => {
                const pr = r.child(`points[${i}]`);
                const po = pr.obj(v);
                return { x: pr.num(po, 'x'), y: pr.num(po, 'y') };
            });
            if (points.length === 0) r.fail('points', 'hace falta al menos un punto');
            return { type, points, radius: r.num(o, 'radius', { min: 0.5, max: 60 }), text };
        }
        case 'dungeon': {
            // PN1-26: llegar a un piso de una mazmorra; sin `floor`, a su fondo.
            const def: QuestObjectiveDef = { type, dungeon: r.str(o, 'dungeon'), text };
            if (o['floor'] !== undefined) def.floor = r.num(o, 'floor', { int: true, min: 0, max: 999 });
            return def;
        }
        default: {
            const def: QuestObjectiveDef = {
                type: 'reach',
                x: r.num(o, 'x'),
                y: r.num(o, 'y'),
                radius: r.num(o, 'radius', { min: 0.5, max: 60 }),
                text,
            };
            // PN1-26: sólo cuenta de noche.
            if (o['night'] === true) def.night = true;
            else if (o['night'] !== undefined && o['night'] !== false) r.fail('night', 'tiene que ser true o false');
            return def;
        }
    }
}

/** PN1-08: `phases` de una misión (grafo de fases sobre sus objetivos). */
function parsePhases(r: Reader, o: Obj, count: number): QuestPhaseDef[] | undefined {
    if (o['phases'] === undefined) return undefined;
    const phases = r.arr(o, 'phases').map((v, k): QuestPhaseDef => {
        const pr = r.child(`phases[${k}]`);
        const po = pr.obj(v);
        return {
            id: pr.str(po, 'id'),
            objectives: pr.arr(po, 'objectives').map((x, j): number => {
                if (typeof x !== 'number' || !Number.isInteger(x)) pr.fail(`objectives[${j}]`, 'debe ser un índice entero');
                return x as number;
            }),
            mode: po['mode'] === undefined ? 'all' : (pr.str(po, 'mode', ['all', 'any']) as 'all' | 'any'),
            exits: optList(pr, po, 'exits', (er, ev) => {
                const eo = er.obj(ev);
                const exit: QuestExitDef = { to: er.str(eo, 'to') };
                if (eo['ifObjective'] !== undefined) exit.ifObjective = er.num(eo, 'ifObjective', { int: true, min: 0 });
                if (eo['if'] !== undefined) exit.if = er.arr(eo, 'if').map((c, i) => parseCondition(er.child(`if[${i}]`), c));
                return exit;
            }),
        };
    });
    const errors = phaseErrors(phases, count);
    if (errors.length > 0) r.fail('phases', errors.join('; '));
    return phases;
}

function parseQuest(id: string, o: Obj, r: Reader): QuestDef {
    const giver = r.str(o, 'giver');
    const rr = r.child('rewards');
    const ro = o['rewards'] === undefined ? {} : rr.obj(o['rewards']);
    const objectives = r.arr(o, 'objectives').map((v, i) => parseObjective(r.child(`objectives[${i}]`), v));
    if (objectives.length === 0) r.fail('objectives', 'hace falta al menos un objetivo');
    const phases = parsePhases(r, o, objectives.length);
    return {
        ...(phases ? { phases } : {}),
        id,
        name: r.str(o, 'name'),
        summary: r.str(o, 'summary'),
        chain: o['chain'] === undefined || o['chain'] === null ? null : r.str(o, 'chain'),
        giver,
        turnIn: optStr(r, o, 'turnIn', giver),
        minLevel: r.num(o, 'minLevel', { int: true, min: 1, def: 1 }),
        requires: o['requires'] === undefined ? [] : strList(r, o, 'requires'),
        classes: o['classes'] === undefined ? [] : strList(r, o, 'classes'),
        offerText: r.str(o, 'offerText'),
        progressText: r.str(o, 'progressText'),
        completeText: r.str(o, 'completeText'),
        ...(o['readyText'] === undefined ? {} : { readyText: r.str(o, 'readyText') }),
        ...(o['waitText'] === undefined ? {} : { waitText: r.str(o, 'waitText') }),
        ...(o['zone'] === undefined ? {} : { zone: r.str(o, 'zone') }),
        objectives,
        ...(o['grants'] === undefined
            ? {}
            : {
                  grants: r.arr(o, 'grants').map((v, i) => {
                      const g = r.child(`grants[${i}]`);
                      const go = g.obj(v);
                      const after = go['after'] === undefined ? undefined : g.num(go, 'after', { int: true, min: 0 });
                      if (after !== undefined && after >= objectives.length) g.fail('after', 'no hay ese objetivo');
                      return {
                          itemId: g.str(go, 'itemId'),
                          quantity: g.num(go, 'quantity', { int: true, min: 1, max: 999, def: 1 }),
                          ...(after === undefined ? {} : { after }),
                          keep: go['keep'] === true,
                      };
                  }),
              }),
        rewards: {
            xp: rr.num(ro, 'xp', { int: true, min: 0, def: 0 }),
            gold: rr.num(ro, 'gold', { int: true, min: 0, def: 0 }),
            items: optList(rr, ro, 'items', (c, v) => {
                const e = c.obj(v);
                return { itemId: c.str(e, 'itemId'), quantity: c.num(e, 'quantity', { int: true, min: 1, def: 1 }) };
            }),
            learnSpell: ro['learnSpell'] === undefined || ro['learnSpell'] === null ? null : rr.str(ro, 'learnSpell'),
        },
    };
}

function parseRarityMap<T>(
    r: Reader,
    o: Obj,
    key: string,
    read: (rr: Reader, oo: Obj, k: string) => T,
): Record<Rarity, T> {
    const c = r.child(key);
    const m = c.obj(o[key]);
    const out = {} as Record<Rarity, T>;
    for (const k of RARITIES) out[k] = read(c, m, k);
    return out;
}

function parseCharacteristic(o: Obj, r: Reader): CharacteristicDef {
    const pc = r.child('pointCost');
    const co = pc.obj(o['pointCost']);
    const kind = pc.str(co, 'type', ['fixed', 'tiered']);
    const pointCost: PointCost =
        kind === 'fixed'
            ? { type: 'fixed', cost: pc.num(co, 'cost', { int: true, min: 1, max: 20 }) }
            : {
                  type: 'tiered',
                  tierSize: pc.num(co, 'tierSize', { int: true, min: 1, max: 1000 }),
                  baseCost: pc.num(co, 'baseCost', { int: true, min: 1, max: 20 }),
                  increment: pc.num(co, 'increment', { int: true, min: 1, max: 20 }),
              };
    const elements: Element[] = [];
    for (const [i, v] of strList(r, o, 'elements').entries()) {
        if (!(ELEMENTS as readonly string[]).includes(v)) r.fail(`elements[${i}]`, `elemento desconocido "${v}"`);
        elements.push(v as Element);
    }
    return {
        label: r.str(o, 'label'),
        color: r.str(o, 'color'),
        pointCost,
        elements,
        effects: strList(r, o, 'effects'),
        associatedSpells: [],
    };
}

/** Catálogo sin archivo (fixtures de test): semántica vigente, sin etiquetas. */
function defaultCharacteristics(): Record<PrimaryStat, CharacteristicDef> {
    const out = {} as Record<PrimaryStat, CharacteristicDef>;
    for (const s of PRIMARY_STATS) {
        out[s] = {
            label: s,
            color: '#888888',
            pointCost: DEFAULT_POINT_COSTS[s]!,
            elements: [],
            effects: [],
            associatedSpells: [],
        };
    }
    out.strength.elements = ['earth'];
    out.intellect.elements = ['fire'];
    out.agility.elements = ['air'];
    out.flow.elements = ['water'];
    out.calm.elements = ['frost'];
    out.will.elements = ['lightning'];
    return out;
}

function parseCharacteristics(raw: unknown): Record<PrimaryStat, CharacteristicDef> {
    const r = new Reader('rpg/characteristics.json');
    const root = r.obj(raw);
    const out = {} as Record<PrimaryStat, CharacteristicDef>;
    const block = r.child('characteristics').obj(root['characteristics']);
    for (const s of PRIMARY_STATS) {
        if (block[s] === undefined) r.fail('characteristics', `falta la característica "${s}"`);
        out[s] = parseCharacteristic(r.child(s).obj(block[s]), r.child(s));
    }
    return out;
}

/**
 * Coherencia del catálogo contra las reglas y los hechizos (V4):
 * 1. Mapeo 1:1 exclusivo: cada primaria ofensiva controla exactamente 1 elemento y
 *    cada elemento pertenece a una primaria exclusiva.
 * 2. Vitalidad y Espíritu no controlan elementos (0 elementos).
 * 3. Vitalidad da vida y Espíritu da regeneración de recurso por reglas derivadas.
 * 4. Ninguna regla derivada produce probabilidad de crítico.
 * 5. Los hechizos asociados se DERIVAN aquí.
 */
function checkCharacteristics(c: RpgContent): void {
    const fail = (path: string, msg: string): never => new Reader('rpg/characteristics.json').fail(path, msg);
    const owner = new Map<Element, PrimaryStat>();
    for (const s of PRIMARY_STATS) {
        if (s === 'vitality' || s === 'spirit') {
            if (c.characteristics[s].elements.length !== 0) {
                fail(`characteristics.${s}`, `la característica "${s}" no es ofensiva y no puede controlar elementos`);
            }
        } else {
            if (c.characteristics[s].elements.length !== 1) {
                fail(
                    `characteristics.${s}`,
                    `la primaria ofensiva "${s}" debe controlar exactamente 1 elemento exclusivo (declarados: ${c.characteristics[s].elements.length})`,
                );
            }
        }
        for (const el of c.characteristics[s].elements) {
            if (owner.has(el)) fail('elements', `el elemento "${el}" tiene dos dueños (${owner.get(el)} y ${s})`);
            owner.set(el, s);
        }
    }
    for (const el of ELEMENTS) {
        const declared = c.rules.elementStat[el];
        if (owner.get(el) !== declared)
            fail(
                'elements',
                `"${el}" escala con "${declared}" según progression.json, y el catálogo dice "${owner.get(el) ?? '—'}"`,
            );
    }
    const hasDerived = (from: PrimaryStat, to: string, op: string): boolean =>
        c.rules.derived.some((d) => d.from === from && d.to === to && d.op === op && d.per > 0);
    if (!hasDerived('vitality', 'maxHealth', 'flat'))
        fail('characteristics.vitality', 'Vitalidad promete vida pero no hay regla derivada vitality→maxHealth');
    if (!hasDerived('spirit', 'resourceRegen', 'percent'))
        fail('characteristics.spirit', 'Espíritu promete regeneración pero no hay regla derivada spirit→resourceRegen');
    for (const d of c.rules.derived)
        if (d.to === 'critChance')
            fail(
                'progression.rules.derived',
                `ninguna regla derivada puede dar probabilidad de crítico (${d.from}→critChance): el crítico lo pone cada hechizo y el global sólo el equipo`,
            );
    for (const sp of Object.values(c.spells)) {
        const used = new Set<PrimaryStat>();
        for (const e of sp.effects) {
            if (e.type === 'damage' && (e.scaling ?? 0) > 0) used.add(c.rules.elementStat[e.element]);
            if (e.type === 'zone' || e.type === 'trap')
                for (const inner of e.effects)
                    if (inner.type === 'damage' && (inner.scaling ?? 0) > 0)
                        used.add(c.rules.elementStat[inner.element]);
        }
        for (const s of used) c.characteristics[s].associatedSpells.push(sp.id);
    }
    for (const s of PRIMARY_STATS) c.characteristics[s].associatedSpells.sort();
}

/**
 * Valida los nueve archivos y sus referencias cruzadas. `knownArchetypes`
 * son los arquetipos de `data/enemies.json` (cada uno necesita su ficha RPG).
 */
export function parseRpgContent(raw: RpgRawFiles, knownArchetypes: readonly string[]): RpgContent {
    const collect = <T>(
        file: string,
        key: string,
        src: unknown,
        parse: (id: string, o: Obj, r: Reader) => T,
    ): Record<string, T> => {
        const r = new Reader(`rpg/${file}`);
        const out: Record<string, T> = {};
        for (const [id, o, cr] of entries(r, r.obj(src), key)) out[id] = parse(id, o, cr);
        return out;
    };
    const classes = collect('classes.json', 'classes', raw.classes, parseClass);
    const spells = collect('spells.json', 'spells', raw.spells, parseSpell);
    const characteristics =
        raw.characteristics === undefined ? defaultCharacteristics() : parseCharacteristics(raw.characteristics);
    const statuses = collect('statuses.json', 'statuses', raw.statuses, parseStatus);
    const items = collect('items.json', 'items', raw.items, parseItem);
    const sets = collect('sets.json', 'sets', raw.sets, parseSet);
    const pets = collect('pets.json', 'pets', raw.pets, parsePet);
    const lootTables = collect('loot.json', 'tables', raw.loot, parseLoot);
    const enemies = collect('enemies.json', 'enemies', raw.enemies, parseEnemyInfo);
    inheritNewArchetypeInfo(enemies);
    const merchants =
        raw.merchants === undefined ? {} : collect('merchants.json', 'merchants', raw.merchants, parseMerchant);
    const fishing: FishingDef =
        raw.fishing === undefined
            ? {
                  rules: {
                      castRange: 6,
                      biteSeconds: { min: 3, max: 9 },
                      reactSeconds: 1,
                      nibbleChance: 0,
                      shoals: null,
                  },
                  spots: {},
              }
            : parseFishing(raw.fishing);
    const professions = raw.professions === undefined ? EMPTY_PROFESSIONS : parseProfessions(raw.professions);
    const npcs = raw.npcs === undefined ? {} : collect('npcs.json', 'npcs', raw.npcs, parseNpc(merchants));
    const quests = raw.quests === undefined ? {} : collect('quests.json', 'quests', raw.quests, parseQuest);

    const pr = new Reader('rpg/progression.json');
    const po = pr.obj(raw.progression);
    const xr = pr.child('xp');
    const xo = xr.obj(po['xp']);
    const qr = pr.child('rewardProximity');
    const qo = qr.obj(po['rewardProximity']);
    const gr = pr.child('groupXpCurve');
    const go = gr.obj(po['groupXpCurve']);
    const progression: ContentDb['progression'] = {
        maxLevel: pr.num(po, 'maxLevel', { int: true, min: 1, max: 1000 }),
        xp: { base: xr.num(xo, 'base', { min: 1 }), exponent: xr.num(xo, 'exponent', { min: 0, max: 4 }) },
        rewardProximity: {
            maxPenalty: qr.num(qo, 'maxPenalty', { min: 0, max: 0.99 }),
            maxBonus: qr.num(qo, 'maxBonus', { min: 0, max: 0.99 }),
            belowSensitivity: qr.num(qo, 'belowSensitivity', { min: 0.01, max: 20 }),
            aboveSensitivity: qr.num(qo, 'aboveSensitivity', { min: 0.01, max: 20 }),
        },
        groupXpCurve: {
            coefficient: gr.num(go, 'coefficient', { min: 0 }),
            exponent: gr.num(go, 'exponent', { min: 0 }),
        },
        statPointsPerLevel: pr.num(po, 'statPointsPerLevel', { int: true, min: 0, max: 20 }),
        healthPerLevel: pr.num(po, 'healthPerLevel', { min: 0, max: 100, def: 0 }),
        inventoryWeightPerLevel: pr.num(po, 'inventoryWeightPerLevel', { min: 0, max: 1000, def: 0 }),
        resistCap: pr.num(po, 'resistCap', { min: 0, max: 100 }),
        hotbarSize: pr.num(po, 'hotbarSize', { int: true, min: 1, max: 50 }),
        inventorySize: pr.num(po, 'inventorySize', { int: true, min: 4, max: 200 }),
        inventoryMaxWeight: pr.num(po, 'inventoryMaxWeight', { min: 1, def: 150 }),
        defaultItemWeight: pr.num(po, 'defaultItemWeight', { min: 0.01, def: 1 }),
        weightUnit: typeof po['weightUnit'] === 'string' && po['weightUnit'].trim() ? po['weightUnit'] : 'briznas',
        resourceMilestones:
            po['resourceMilestones'] === undefined
                ? []
                : pr.arr(po, 'resourceMilestones').map((v, i) => {
                      const mr = pr.child(`resourceMilestones[${i}]`);
                      const m = mr.obj(v);
                      return {
                          level: mr.num(m, 'level', { int: true, min: 2 }),
                          maxResource: mr.num(m, 'maxResource', { min: 0 }),
                          resourceRegen: mr.num(m, 'resourceRegen', { min: 0 }),
                      };
                  }),
        spellRankFactors: (() => {
            if (po['spellRankFactors'] === undefined) return undefined;
            const fr = pr.child('spellRankFactors');
            const fo = fr.obj(po['spellRankFactors']);
            const out: SpellRankConfig = {};
            for (const k of Object.keys(fo)) {
                const arr = fr.arr(fo, k);
                out[k] = arr.map((v, i) => {
                    const r = fr.child(`${k}[${i}]`);
                    return r.num({ val: v }, 'val', { min: 0, max: 1 });
                });
            }
            return out;
        })(),
    };
    const rr = pr.child('rules');
    const ro = rr.obj(po['rules']);
    const rules: RpgRules = {
        defaultClass: rr.str(ro, 'defaultClass'),
        derived: rr.arr(ro, 'derived').map((v, i) => {
            const c = rr.child(`derived[${i}]`);
            const d = c.obj(v);
            return {
                from: c.str(d, 'from', PRIMARY_STATS) as PrimaryStat,
                to: stat(c, d, 'to'),
                op: c.str(d, 'op', ['flat', 'percent']) as 'flat' | 'percent',
                per: c.num(d, 'per'),
            };
        }),
        elementStat: (() => {
            const er = rr.child('elementStat');
            const eo = er.obj(ro['elementStat']);
            const out = {} as Record<Element, PrimaryStat>;
            for (const el of ELEMENTS) out[el] = er.str(eo, el, PRIMARY_STATS) as PrimaryStat;
            return out;
        })(),
        unarmed: weapon(rr.child('unarmed'), ro['unarmed']),
        basicScaling: rr.num(ro, 'basicScaling', { min: 0 }),
        sellRatio: rr.num(ro, 'sellRatio', { min: 0, max: 1 }),
        rarityValue: parseRarityMap(rr, ro, 'rarityValue', (c, m, k) => c.num(m, k, { min: 0 })),
        rarityColor: parseRarityMap(rr, ro, 'rarityColor', (c, m, k) => c.str(m, k)),
        lootScatter: rr.num(ro, 'lootScatter', { min: 0, max: 5 }),
        pickupReach: rr.num(ro, 'pickupReach', { min: 0.3, max: 5 }),
        lootLifetime: rr.num(ro, 'lootLifetime', { min: 1 }),
        dualWield: (() => {
            if (ro['dualWield'] === undefined) return { offhandDamage: 0.75, attackSpeed: 1.2 };
            const dr = rr.child('dualWield');
            const d = dr.obj(ro['dualWield']);
            return {
                offhandDamage: dr.num(d, 'offhandDamage', { min: 0, max: 2 }),
                attackSpeed: dr.num(d, 'attackSpeed', { min: 0.5, max: 3 }),
            };
        })(),
    };
    for (const d of rules.derived)
        if ((PRIMARY_STATS as readonly string[]).includes(d.to))
            rr.fail('derived', `una regla derivada no puede dar una primaria (${d.to})`);

    const energy = raw.energy === undefined ? DEFAULT_ENERGY : parseEnergy(raw.energy);
    const spectral = parseSpectralDef(raw.spectral);
    const spoils = raw.spoils === undefined ? DEFAULT_SPOILS : parseSpoils(raw.spoils);
    const tactics = raw.tactics === undefined ? DEFAULT_TACTICS : parseTactics(raw.tactics);

    const c: RpgContent = {
        classes,
        spells,
        statuses,
        items,
        sets,
        pets,
        lootTables,
        progression,
        enemies,
        merchants,
        fishing,
        professions,
        npcs,
        quests,
        rules,
        characteristics,
        energy,
        spectral,
        spoils,
        tactics,
    };
    // MER-01: el Buhonero de pruebas solo debe vender objetos de nivel ≥ 101 con cantidad ilimitada.
    // Las monturas de desarrollo (EQ-13) son una excepción: se conservan con su cantidad original.
    // BAL-RECURSO (2026-12-09): los consumibles y materiales también (ver `isDevBasic`).
    for (const m of Object.values(c.merchants)) {
        if (m.devOnly !== true) continue;
        m.stock = m.stock
            .filter((e) => {
                const itemDef = c.items[e.itemId];
                if (!itemDef) return false;
                // Conservar monturas de desarrollo; filtrar el resto de nivel bajo.
                if (itemDef.slot === 'mount') return true;
                // Creador (2026-12-09): también vende consumibles, llaves y materiales de cualquier nivel.
                if (isDevBasic(itemDef)) return true;
                return itemDef.level >= 101;
            })
            .map((e) => {
                const itemDef = c.items[e.itemId];
                // Las monturas conservan su cantidad original; el resto es ilimitado.
                if (itemDef?.slot === 'mount') return e;
                return { itemId: e.itemId, quantity: null };
            });
    }
    checkReferences(c, knownArchetypes);
    checkProfessions(c);
    checkPetEffects(c);
    checkCharacteristics(c);
    return c;
}

/** Consumibles, llaves y materiales que el Buhonero de pruebas vende a cualquier nivel (BAL-RECURSO). */
export function isDevBasic(item: { category: string }): boolean {
    return item.category === 'consumable' || item.category === 'material';
}

function checkReferences(c: RpgContent, archetypes: readonly string[]): void {
    const fail = (file: string, path: string, msg: string): never => new Reader(`rpg/${file}`).fail(path, msg);
    const needItem = (file: string, path: string, id: string): void => {
        if (!c.items[id]) fail(file, path, `objeto desconocido "${id}"`);
    };
    const checkEffects = (file: string, path: string, list: EffectDef[]): void => {
        list.forEach((e, i) => {
            if (e.type === 'status' && !c.statuses[e.statusId])
                fail(file, `${path}[${i}].statusId`, `estado desconocido "${e.statusId}"`);
            if (e.type === 'zone' && e.veil !== undefined && !c.statuses[e.veil]?.conceal)
                fail(file, `${path}[${i}].veil`, `estado que oculte desconocido "${e.veil}"`);
            if (e.type === 'summon' && !c.pets[e.archetype])
                fail(file, `${path}[${i}].archetype`, `mascota desconocida "${e.archetype}"`);
            if (e.type === 'zone' || e.type === 'trap') checkEffects(file, `${path}[${i}].effects`, e.effects);
        });
    };
    for (const k of ['body', 'free'] as const) {
        const id = c.tactics.lock[k].statusId;
        if (id !== null && !c.statuses[id]) fail('tactics.json', `lock.${k}.statusId`, `estado desconocido "${id}"`);
    }
    if (!c.statuses['shield']) fail('statuses.json', 'statuses.shield', 'falta (los efectos de escudo lo usan)');
    if (!c.classes[c.rules.defaultClass])
        fail('progression.json', 'rules.defaultClass', `clase desconocida "${c.rules.defaultClass}"`);
    for (const cl of Object.values(c.classes)) {
        const p = `classes.${cl.id}`;
        if (cl.startingHotbar.length > c.progression.hotbarSize)
            fail('classes.json', `${p}.startingHotbar`, `más huecos que hotbarSize (${c.progression.hotbarSize})`);
        for (const s of cl.startingSpells) {
            const spell = c.spells[s];
            if (!spell) {
                fail('classes.json', `${p}.startingSpells`, `hechizo desconocido "${s}"`);
                continue;
            }
            if (spell.classId !== cl.id) fail('classes.json', `${p}.startingSpells`, `"${s}" no pertenece a la clase`);
            if ((spell.unlockLevel ?? 1) !== 1)
                fail('classes.json', `${p}.startingSpells`, `"${s}" no se desbloquea en nivel 1`);
        }
        for (const s of cl.startingHotbar)
            if (s !== null && !cl.startingSpells.includes(s))
                fail('classes.json', `${p}.startingHotbar`, `"${s}" no está en startingSpells`);
        for (const si of cl.startingItems) needItem('classes.json', `${p}.startingItems`, si.itemId);
    }
    for (const s of Object.values(c.spells)) {
        if (s.classId !== null && !c.classes[s.classId])
            fail('spells.json', `spells.${s.id}.classId`, `clase desconocida "${s.classId}"`);
        if ((s.unlockLevel ?? 1) > c.progression.maxLevel)
            fail('spells.json', `spells.${s.id}.unlockLevel`, `supera el nivel máximo`);
        if (s.classId !== null && (s.unlockLevel ?? 1) === 1 && !c.classes[s.classId]!.startingSpells.includes(s.id)) {
            fail('spells.json', `spells.${s.id}.unlockLevel`, `los hechizos de nivel 1 deben estar en startingSpells`);
        }
        // `devOnly`: prueba/QA. No puede salir de ninguna ruta normal de juego.
        if (s.devOnly) {
            if (s.classId !== null)
                fail(
                    'spells.json',
                    `spells.${s.id}.classId`,
                    'un hechizo de prueba (devOnly) no puede pertenecer a una clase',
                );
            if (s.unlockLevel !== undefined && s.unlockLevel !== 1)
                fail(
                    'spells.json',
                    `spells.${s.id}.unlockLevel`,
                    'un hechizo devOnly no se desbloquea por nivel de clase',
                );
            for (const [iid, it] of Object.entries(c.items))
                if (it.use?.kind === 'learnSpell' && it.use.spellId === s.id)
                    fail(
                        'items.json',
                        `items.${iid}.use.spellId`,
                        `"${s.id}" es de prueba (devOnly) y no puede enseñarse con un pergamino`,
                    );
            for (const [lid, t] of Object.entries(c.lootTables))
                t.entries.forEach((e, i) => {
                    const it = c.items[e.itemId];
                    if (it?.use?.kind === 'learnSpell' && it.use.spellId === s.id)
                        fail(
                            'loot.json',
                            `tables.${lid}.entries[${i}]`,
                            `"${s.id}" es de prueba (devOnly) y no puede botearse`,
                        );
                });
        }
        checkEffects('spells.json', `spells.${s.id}.effects`, s.effects);
    }
    for (const st of Object.values(c.statuses))
        if (st.tick) checkEffects('statuses.json', `statuses.${st.id}.tick`, [st.tick.effect]);
    for (const it of Object.values(c.items)) {
        const p = `items.${it.id}`;
        if (it.setId && !c.sets[it.setId]) fail('items.json', `${p}.setId`, `set desconocido "${it.setId}"`);
        if (it.use?.kind === 'learnSpell' && !c.spells[it.use.spellId])
            fail('items.json', `${p}.use.spellId`, `hechizo desconocido "${it.use.spellId}"`);
        if (it.use?.kind === 'summonPet' && !c.pets[it.use.petId])
            fail('items.json', `${p}.use.petId`, `mascota desconocida "${it.use.petId}"`);
        if (it.use?.kind === 'effects') checkEffects('items.json', `${p}.use.effects`, it.use.effects);
    }
    for (const set of Object.values(c.sets)) {
        const pieces = Object.values(c.items).filter((i) => i.setId === set.id).length;
        for (const b of set.bonuses)
            if (b.pieces > pieces)
                fail('sets.json', `sets.${set.id}`, `bono de ${b.pieces} piezas pero el set sólo tiene ${pieces}`);
    }
    for (const p of Object.values(c.pets)) if (p.aura) checkEffects('pets.json', `pets.${p.id}.aura`, [p.aura.effect]);
    for (const t of Object.values(c.lootTables))
        t.entries.forEach((e, i) => needItem('loot.json', `tables.${t.id}.entries[${i}]`, e.itemId));
    for (const e of Object.values(c.enemies)) {
        if (!archetypes.includes(e.id))
            fail('enemies.json', `enemies.${e.id}`, 'no existe ese arquetipo en data/enemies.json');
        if (e.lootTable !== null && !c.lootTables[e.lootTable])
            fail('enemies.json', `enemies.${e.id}.lootTable`, `tabla desconocida "${e.lootTable}"`);
    }
    for (const s of Object.values(c.fishing.spots)) {
        if (!c.lootTables[s.lootTable])
            fail('fishing.json', `spots.${s.id}.lootTable`, `tabla desconocida "${s.lootTable}"`);
        if (s.nightLootTable !== null && !c.lootTables[s.nightLootTable])
            fail('fishing.json', `spots.${s.id}.nightLootTable`, `tabla desconocida "${s.nightLootTable}"`);
    }
    for (const m of Object.values(c.merchants))
        m.stock.forEach((e, i) => needItem('merchants.json', `merchants.${m.id}.stock[${i}]`, e.itemId));
    for (const a of archetypes)
        if (!c.enemies[a]) fail('enemies.json', 'enemies', `falta la ficha RPG del arquetipo "${a}"`);
    for (const id of Object.keys(c.energy.items)) needItem('energy.json', `items.${id}`, id);
    checkQuestReferences(c, archetypes, fail, needItem);
}

function checkQuestReferences(
    c: RpgContent,
    archetypes: readonly string[],
    fail: (file: string, path: string, msg: string) => never,
    needItem: (file: string, path: string, id: string) => void,
): void {
    const needQuest = (file: string, path: string, id: string): void => {
        if (!c.quests[id]) fail(file, path, `misión desconocida "${id}"`);
    };
    const checkCondition = (file: string, path: string, k: DialogueCondition): void => {
        if (k.type === 'quest') needQuest(file, `${path}.questId`, k.questId);
        if (k.type === 'hasItem') needItem(file, `${path}.itemId`, k.itemId);
        if (k.type === 'class')
            k.classes.forEach((id, i) => {
                if (!c.classes[id]) fail(file, `${path}.classes[${i}]`, `clase desconocida "${id}"`);
            });
        if (k.type === 'not') checkCondition(file, `${path}.condition`, k.condition);
    };
    for (const n of Object.values(c.npcs)) {
        const p = `npcs.${n.id}.dialogue`;
        n.dialogue.entry.forEach((e, i) =>
            e.conditions.forEach((k, j) => checkCondition('npcs.json', `${p}.entry[${i}].conditions[${j}]`, k)),
        );
        for (const [nid, node] of Object.entries(n.dialogue.nodes)) {
            node.options.forEach((op, i) => {
                const op_ = `${p}.nodes.${nid}.options[${i}]`;
                op.conditions.forEach((k, j) => checkCondition('npcs.json', `${op_}.conditions[${j}]`, k));
                op.actions.forEach((a, j) => {
                    if (a.type === 'openShop' && n.merchantId === null)
                        fail('npcs.json', `${op_}.actions[${j}]`, 'openShop sólo vale en un mercader');
                    if (a.type === 'playClip' && !n.model)
                        fail('npcs.json', `${op_}.actions[${j}]`, 'playClip sólo vale en un PNJ con «model»');
                    if (a.type === 'acceptQuest' || a.type === 'completeQuest')
                        needQuest('npcs.json', `${op_}.actions[${j}].questId`, a.questId);
                });
            });
        }
    }
    for (const q of Object.values(c.quests)) {
        const p = `quests.${q.id}`;
        if (!c.npcs[q.giver]) fail('quests.json', `${p}.giver`, `PNJ desconocido "${q.giver}"`);
        if (!c.npcs[q.turnIn]) fail('quests.json', `${p}.turnIn`, `PNJ desconocido "${q.turnIn}"`);
        q.requires.forEach((r, i) => needQuest('quests.json', `${p}.requires[${i}]`, r));
        q.classes.forEach((id, i) => {
            if (!c.classes[id]) fail('quests.json', `${p}.classes[${i}]`, `clase desconocida "${id}"`);
        });
        q.objectives.forEach((o, i) => {
            const op = `${p}.objectives[${i}]`;
            if (o.type === 'kill')
                for (const a of o.archetypes)
                    if (!archetypes.includes(a))
                        fail('quests.json', `${op}.archetypes`, `arquetipo desconocido "${a}"`);
            if (o.type === 'collect' || o.type === 'leave') needItem('quests.json', `${op}.itemId`, o.itemId);
            if (o.type === 'fish') o.itemIds.forEach((id) => needItem('quests.json', `${op}.itemIds`, id));
            if (o.type === 'talk' && !c.npcs[o.npcId])
                fail('quests.json', `${op}.npcId`, `PNJ desconocido "${o.npcId}"`);
            if (o.type === 'talk' && o.itemId !== undefined) needItem('quests.json', `${op}.itemId`, o.itemId);
        });
        q.rewards.items.forEach((it, i) => needItem('quests.json', `${p}.rewards.items[${i}]`, it.itemId));
        q.grants?.forEach((g, i) => needItem('quests.json', `${p}.grants[${i}].itemId`, g.itemId));
        if (q.rewards.learnSpell !== null && !c.spells[q.rewards.learnSpell])
            fail('quests.json', `${p}.rewards.learnSpell`, `hechizo desconocido "${q.rewards.learnSpell}"`);
    }
    // Las cadenas no pueden dar la vuelta (A requiere B que requiere A).
    const seen = new Map<string, 'open' | 'done'>();
    const visit = (id: string): void => {
        if (seen.get(id) === 'done') return;
        if (seen.get(id) === 'open')
            fail('quests.json', `quests.${id}.requires`, 'la cadena de requisitos forma un ciclo');
        seen.set(id, 'open');
        for (const r of c.quests[id]!.requires) visit(r);
        seen.set(id, 'done');
    };
    for (const id of Object.keys(c.quests)) visit(id);
}
