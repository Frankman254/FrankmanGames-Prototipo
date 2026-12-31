// Cuentas de la hoja de personaje, sin DOM: qué cambia al gastar puntos y cuánto pega el jugador.
// No hay fórmulas propias. El coste sale de `statPointCost`, las cifras de un `StatSheet` rehecho
// con el desglose del personaje, y el daño de los efectos compilados y `previewHit` del combate.
import type { RpgContent } from '../../rpg/content';
import type { Element, GameSessionApi, PrimaryStat, StatDelta, StatId, StatLine } from '../../rpg/contracts';
import { DamageEffect, HealEffect, TrapEffect, type EffectContext, statusAtRank } from '../../rpg/effects';
import { compileSpell } from '../../rpg/spells';
import { statPointCost, type PointCosts } from '../../rpg/statCapital';
import { StatSheet, type Mod } from '../../rpg/stats';
import { previewHit, type AttackerProfile, type HitSpec } from '../../sim/damage';

/** Lo que hace un ataque o una cura del jugador, sin crítico ni resistencias del objetivo. */
export interface PowerLine {
    /** `weapon` para el ataque básico; si no, el id del hechizo. */
    id: string;
    name: string;
    kind: 'damage' | 'heal';
    elements: Element[];
    min: number;
    max: number;
    /** Lo mismo si sale crítico (solo daño). */
    critMin?: number;
    critMax?: number;
}

export interface PowerDelta {
    line: PowerLine;
    before: [number, number];
    after: [number, number];
}

export interface SpendPreview {
    stat: PrimaryStat;
    /** Unidades que se compran y puntos que cuestan de verdad. */
    units: number;
    spent: number;
    /** Coste de la siguiente unidad (por si no alcanza para ninguna). */
    nextCost: number;
    /** Estadísticas que cambian; la primera es siempre la propia característica. */
    changes: StatDelta[];
    /** Ataques y curas del jugador que suben, del más fuerte al más flojo. */
    powers: PowerDelta[];
    /** false: ningún ataque ni cura del jugador usa esta característica. */
    used: boolean;
}

/** El contenido completo de la partida; null en sesiones de prueba con contenido recortado. */
function rulesOf(s: GameSessionApi): RpgContent | null {
    const c = s.content as Partial<RpgContent>;
    return c.rules && c.characteristics ? (s.content as RpgContent) : null;
}

function costsOf(content: RpgContent | null): PointCosts {
    const out: Partial<Record<PrimaryStat, PointCosts[PrimaryStat]>> = {};
    if (content)
        for (const [stat, def] of Object.entries(content.characteristics)) out[stat as PrimaryStat] = def.pointCost;
    return out as PointCosts;
}

/** Unidades ya compradas de una característica: su línea «Puntos repartidos». */
export function boughtUnits(lines: readonly StatLine[], stat: PrimaryStat): number {
    return lines.find((l) => l.stat === stat)?.breakdown.find((b) => b.source === 'points')?.value ?? 0;
}

/** Cuántas unidades compra `budget`, subiendo de una en una como `Character.spendStatPoints`. */
export function unitsFor(
    stat: PrimaryStat,
    bought: number,
    budget: number,
    costs: PointCosts,
): { units: number; spent: number } {
    let left = Math.max(0, Math.floor(budget));
    let units = 0;
    for (
        let cost = statPointCost(stat, bought, costs);
        cost <= left;
        cost = statPointCost(stat, bought + units, costs)
    ) {
        left -= cost;
        units++;
    }
    return { units, spent: Math.max(0, Math.floor(budget)) - left };
}

/** Rehace la hoja a partir de su desglose; lo derivado lo recalcula `StatSheet` con sus reglas. */
export function sheetFrom(lines: readonly StatLine[], content: RpgContent | null): StatSheet {
    const sheet = new StatSheet(content?.rules.derived ?? []);
    const bySource = new Map<string, Mod[]>();
    for (const l of lines)
        for (const b of l.breakdown) {
            if (b.source.startsWith('derived:')) continue;
            const mods = bySource.get(b.source) ?? [];
            mods.push({ stat: l.stat, op: b.op, value: b.value });
            bySource.set(b.source, mods);
        }
    for (const [source, mods] of bySource) sheet.set(source, mods);
    return sheet;
}

/** Ejecuta los efectos reales de un hechizo y apunta sus golpes y curas en los dos extremos de la tirada. */
function spellPower(
    content: RpgContent,
    spellId: string,
    rank: number,
    level: number,
    attacker: AttackerProfile,
): PowerLine[] {
    const def = content.spells[spellId];
    if (!def) return [];
    const spell = compileSpell(content, def, rank, level);
    const hits: HitSpec[] = [];
    const contextAt = (end: 'min' | 'max'): EffectContext =>
        ({
            caster: { level, stats: attacker.stats },
            critChance: spell.critChance,
            critBonus: spell.critBonus,
            rng: { range: (min: number, max: number) => (end === 'min' ? min : max) },
            damage: (_target: unknown, hit: HitSpec) => void hits.push(hit),
        }) as unknown as EffectContext;
    let healMin = 0;
    let healMax = 0;
    const low = contextAt('min');
    const high = contextAt('max');
    // El golpe de una trampa es el del hechizo: también sale en su ficha.
    for (const e of spell.effects.flatMap((x) => (x instanceof TrapEffect ? x.children : [x]))) {
        if (e instanceof DamageEffect) e.apply(low, low.caster, spell.power);
        else if (e instanceof HealEffect) {
            healMin += e.amount(low, spell.power);
            healMax += e.amount(high, spell.power);
        }
    }
    const out: PowerLine[] = [];
    if (hits.length) out.push(damageLine(content, spellId, spell.name, hits, attacker));
    if (healMax > 0)
        out.push({ id: spellId, name: spell.name, kind: 'heal', elements: [], min: healMin, max: healMax });
    return out;
}

function damageLine(
    content: RpgContent,
    id: string,
    name: string,
    hits: readonly HitSpec[],
    attacker: AttackerProfile,
): PowerLine {
    const rules = { elementStat: content.rules.elementStat, resistCap: content.progression.resistCap };
    const line: PowerLine = { id, name, kind: 'damage', elements: [], min: 0, max: 0, critMin: 0, critMax: 0 };
    for (const hit of hits) {
        const p = previewHit(hit, attacker, null, rules);
        line.min += p.min;
        line.max += p.max;
        line.critMin! += p.critMin;
        line.critMax! += p.critMax;
        if (!line.elements.includes(hit.element)) line.elements.push(hit.element);
    }
    return line;
}

/** Quien golpea es el jugador de la sesión, con las características de `stats`. */
function playerAttacker(s: GameSessionApi, content: RpgContent, stats: AttackerProfile['stats']): AttackerProfile {
    const cls = content.classes[s.player().classId];
    return {
        stats,
        mainStat: cls?.mainStat ?? null,
        affinity: cls?.affinity ?? [],
        affinityBonus: cls?.affinityBonus ?? 0,
    };
}

/** Lo que cura cada pulso del estado que deja un hechizo, con la misma cuenta que el combate. */
function healPulse(
    content: RpgContent,
    spellId: string,
    rank: number,
    level: number,
    attacker: AttackerProfile,
): { min: number; max: number } | null {
    const def = content.spells[spellId];
    if (!def) return null;
    const power = 1 + ((rank - 1) * def.perRank.effectPercent) / 100;
    for (const e of def.effects) {
        const status = e.type === 'status' ? content.statuses[e.statusId] : undefined;
        if (e.type !== 'status' || !status) continue;
        const tick = statusAtRank(e, status, rank, power, false).status.tick;
        if (tick?.effect.type !== 'heal') continue;
        const effect = new HealEffect(tick.effect);
        const at = (end: 'min' | 'max'): number =>
            effect.amount(
                {
                    caster: { level, stats: attacker.stats },
                    rng: { range: (min: number, max: number) => (end === 'min' ? min : max) },
                } as unknown as EffectContext,
                1,
            );
        return { min: at('min'), max: at('max') };
    }
    return null;
}

/** Daño y cura finales de un hechizo con las características actuales, antes de las resistencias del objetivo. */
export function finalPower(
    s: GameSessionApi,
    spellId: string,
    rank: number,
): { final?: PowerLine; heal?: PowerLine; pulse?: { min: number; max: number } } {
    const content = rulesOf(s);
    if (!content) return {};
    const p = s.player();
    const attacker = playerAttacker(s, content, sheetFrom(p.stats, content));
    const lines = spellPower(content, spellId, rank, p.level, attacker);
    const final = lines.find((l) => l.kind === 'damage');
    const heal = lines.find((l) => l.kind === 'heal');
    const pulse = healPulse(content, spellId, rank, p.level, attacker);
    return { ...(final ? { final } : {}), ...(heal ? { heal } : {}), ...(pulse ? { pulse } : {}) };
}

/** Ataque básico (mano principal) y hechizos aprendidos del jugador con las cifras de `stats`. */
export function playerPowers(s: GameSessionApi, stats: { get(stat: StatId): number }): PowerLine[] {
    const content = rulesOf(s);
    if (!content) return [];
    const p = s.player();
    const attacker = playerAttacker(s, content, stats);
    const eq = s.equipment();
    const held = [eq.weapon, eq.offhand]
        .map((it) => (it ? content.items[it.itemId] : undefined))
        .find((def) => def?.weapon);
    const weapon = held?.weapon ?? content.rules.unarmed;
    // El mismo golpe que arma `Casting.basicAttack` con la mano principal.
    const basic: HitSpec = {
        min: weapon.min,
        max: weapon.max,
        extraPower: held ? Math.max(0, stats.get('weaponPower')) : 0,
        element: weapon.element,
        scaling: content.rules.basicScaling,
        critChance: 0,
        critBonus: 0,
    };
    const spells = s
        .spellbook()
        .known.flatMap(({ spellId, rank }) => spellPower(content, spellId, rank, p.level, attacker))
        .sort((a, b) => b.min + b.max - (a.min + a.max));
    return [damageLine(content, 'weapon', held?.name ?? 'Sin arma', [basic], attacker), ...spells];
}

/** Antes → después de gastar hasta `budget` puntos en `stat` (Infinity = todos los libres). */
export function previewSpend(s: GameSessionApi, stat: PrimaryStat, budget: number): SpendPreview {
    const content = rulesOf(s);
    const p = s.player();
    const costs = costsOf(content);
    const bought = boughtUnits(p.stats, stat);
    const { units, spent } = unitsFor(stat, bought, Math.min(budget, p.unspentStatPoints), costs);
    const before = sheetFrom(p.stats, content);
    const after = before.clone();
    // Una fuente aparte suma lo mismo que ampliar «points»: las dos son planas.
    if (units) after.set('preview', [{ stat, op: 'flat', value: units }]);
    const ids: StatId[] = [stat, ...(content?.rules.derived ?? []).filter((r) => r.from === stat).map((r) => r.to)];
    const changes = [...new Set(ids)]
        .map((id) => ({ stat: id, before: before.get(id), after: after.get(id) }))
        .filter((d) => d.stat === stat || d.before !== d.after);
    const now = playerPowers(s, before);
    const then = playerPowers(s, after);
    const usesStat = (l: PowerLine): boolean =>
        l.kind === 'heal' ? stat === 'intellect' : l.elements.some((e) => content?.rules.elementStat[e] === stat);
    const powers = now
        .map((line) => {
            // Por id: el orden (del más fuerte al más flojo) puede cambiar al subir.
            const up = then.find((t) => t.id === line.id && t.kind === line.kind) ?? line;
            return {
                line,
                before: [line.min, line.max] as [number, number],
                after: [up.min, up.max] as [number, number],
            };
        })
        .filter((d) => d.before[0] !== d.after[0] || d.before[1] !== d.after[1]);
    return { stat, units, spent, nextCost: s.statPointCost(stat), changes, powers, used: now.some(usesStat) };
}
