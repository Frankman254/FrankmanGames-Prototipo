// Tubería de daño (PROPUESTA; estructura inspirada en referentes, números
// propios). El azar sólo varía cuánto se hace (DEC-2026-005): no hay tirada de
// acierto, así que un golpe que conecta siempre hace al menos 1.
//   1. base   = tirada uniforme [min, max] + scaling · (estadística del
//      elemento + potencia). Fuego → Intelecto, agua → Caudal, etc.; la potencia
//      son puntos que suman a todos los elementos (creador, 2026-12-24).
//   2. × (1 + (damagePercent + afinidad de clase) / 100). `damagePercent` solo lo
//      llevan los monstruos, para crecer con el nivel.
//   3. + damage.<elemento> plano
//   4. crítico: × (1 + critBonus) con probabilidad critChance
//   5. objetivo: × (1 − min(resist.<elemento>, tope) / 100). Combate v2: no hay
//      armadura; la defensa es sólo la resistencia de cada elemento (tope en
//      datos, 50 %) y no se erosiona.
//   6. − `ward` (resistencia fija, creador 2026-12-30), como mucho la mitad del golpe
//   7. redondeo hacia abajo en cada paso; mínimo 1
import type { Element, PrimaryStat, StatId } from '../rpg/contracts';
import type { Rng } from '../core/rng';

export interface StatSource {
    get(stat: StatId): number;
}

/** Quien golpea: sus estadísticas y lo que aporta su clase. */
export interface AttackerProfile {
    stats: StatSource;
    mainStat: PrimaryStat | null;
    affinity: readonly Element[];
    affinityBonus: number;
}

/** Lo que tira un efecto de daño (ya escalado por rango). */
export interface HitSpec {
    min: number;
    max: number;
    element: Element;
    scaling: number;
    /** Crítico propio del hechizo o ataque, que se suma al del atacante. */
    critChance: number;
    critBonus: number;
    /**
     * Decisión de crítico ya tomada por el lanzador (crítico compartido por
     * lanzamiento): si viene definida, todas las líneas del mismo impacto critican
     * o fallan juntas y NO se tira otra vez. `undefined` = tirar por esta línea
     * (ataque básico, contra, estados, zonas: un golpe, una tirada).
     */
    critRoll?: boolean;
    /** Potencia que vale solo para este golpe (Dominio de arma en el ataque básico); se suma a la del atacante. */
    extraPower?: number;
    /** Parte del daño hecho que cura a quien pega (0,5 = la mitad). */
    lifesteal?: number;
}

export interface DamageRules {
    /** Estadística que potencia cada elemento. */
    elementStat: Record<Element, PrimaryStat>;
    /** % máximo de resistencia. */
    resistCap: number;
}

export interface DamageRoll {
    amount: number;
    crit: boolean;
}

/** La resistencia fija nunca quita más de esta parte del golpe (PROPUESTA): los golpes pequeños siguen doliendo. */
const WARD_MAX_SHARE = 0.5;

const NO_STATS: StatSource = { get: () => 0 };

export function resolveHit(
    rng: Rng,
    hit: HitSpec,
    attacker: AttackerProfile | null,
    defender: StatSource | null,
    rules: DamageRules,
): DamageRoll {
    const a = attacker?.stats ?? NO_STATS;
    const d = defender ?? NO_STATS;
    let v = baseAmount(rng.range(hit.min, hit.max), hit, attacker, rules);
    const chance = clampCritChance(hit.critChance + a.get('critChance'));
    // Crítico compartido por lanzamiento: si el lanzador ya decidió (`critRoll`),
    // todas las líneas del mismo impacto siguen esa decisión sin tirar otra vez.
    const crit = hit.critRoll ?? (chance > 0 && rng.next() < chance);
    if (crit) v = Math.floor(v * critMultiplier(hit, a));
    return { amount: afterResist(v, hit.element, d, rules), crit };
}

/** Probabilidad efectiva de crítico, recortada a [0,1] (regla única para resolve y preview). */
export function clampCritChance(total: number): number {
    return Math.max(0, Math.min(1, total));
}

/** Pasos 1–3: tirada + escalado, % del atacante y daño plano del elemento. */
function baseAmount(roll: number, hit: HitSpec, attacker: AttackerProfile | null, rules: DamageRules): number {
    const a = attacker?.stats ?? NO_STATS;
    const el = hit.element;
    const elementalStat = a.get(rules.elementStat[el]) + a.get('power') + (hit.extraPower ?? 0);
    let v = Math.floor(roll + hit.scaling * elementalStat);
    const affinity = attacker && attacker.affinity.includes(el) ? attacker.affinityBonus : 0;
    const pct = a.get('damagePercent') + affinity;
    v = Math.floor(v * Math.max(0, 1 + pct / 100));
    return Math.floor(v + a.get(`damage.${el}`) + a.get('elementalDamage'));
}

function critMultiplier(hit: HitSpec, a: StatSource): number {
    return 1 + hit.critBonus + a.get('critBonus');
}

/** Resistencia efectiva (%) de `d` a un elemento: con tope, y negativa si le resta. */
export function effectiveResist(d: StatSource, el: Element, rules: DamageRules): number {
    return Math.min(d.get(`resist.${el}`), rules.resistCap);
}

function afterResist(v: number, el: Element, d: StatSource, rules: DamageRules): number {
    const taken = Math.floor(v * (1 - effectiveResist(d, el, rules) / 100));
    return Math.max(1, taken - Math.min(d.get('ward'), Math.floor(taken * WARD_MAX_SHARE)));
}

/** Horquilla de daño esperada (sin azar): normal y con crítico. */
export interface DamagePreview {
    min: number;
    max: number;
    critMin: number;
    critMax: number;
    /** Probabilidad de crítico (0..1) del golpe con este atacante. */
    critChance: number;
}

/**
 * Lo que haría `resolveHit` en los extremos de la tirada, tras las
 * resistencias del objetivo (para la vista previa al apuntar).
 */
export function previewHit(
    hit: HitSpec,
    attacker: AttackerProfile | null,
    defender: StatSource | null,
    rules: DamageRules,
): DamagePreview {
    const a = attacker?.stats ?? NO_STATS;
    const d = defender ?? NO_STATS;
    const el = hit.element;
    const raw = (roll: number): number => baseAmount(roll, hit, attacker, rules);
    // La tirada uniforme de `Rng.range` nunca llega a `max`: el tope es max − ε.
    const lo = raw(hit.min);
    const hi = raw(hit.max > hit.min ? hit.max - 1e-9 : hit.max);
    const k = critMultiplier(hit, a);
    return {
        min: afterResist(lo, el, d, rules),
        max: afterResist(hi, el, d, rules),
        critMin: afterResist(Math.floor(lo * k), el, d, rules),
        critMax: afterResist(Math.floor(hi * k), el, d, rules),
        critChance: clampCritChance(hit.critChance + a.get('critChance')),
    };
}
