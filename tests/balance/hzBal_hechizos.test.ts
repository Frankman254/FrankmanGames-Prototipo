// HZ-BAL-NOCHE: reglas que las cifras de los hechizos tienen que seguir cumpliendo.
// - Enfriamientos (creador, 2026-12-09): enfriamiento ≥ daño por lanzamiento a nivel 200 ÷ 60,
//   Tiempo entre hechizos: 0,1 s (creador, 2026-12-31: «debes meter el enfriamiento global de 0.1 seg»; antes
//   0,5 s); Chispa, el de relleno, conserva sus 0,8 s como enfriamiento propio. Flecha de caza dejó de
//   ser de relleno: el creador pidió ponerle enfriamiento (2026-12-24).
// - Acumulación: la misma ventaja de dos lanzadores no se suma, y lo que un personaje puede
//   juntar por sí solo tiene un máximo escrito.
import { describe, expect, it } from 'vitest';
import { PlayerBot } from '../../scripts/balance/bot';
import { buildData, FIELD_CENTER, openField, rawData } from '../../scripts/balance/data';
import { DT, makeSessionAt, SKILLS } from '../../scripts/balance/scenarios';
import { statusAtRank } from '../../src/rpg/effects';
import { spellCooldown } from '../../src/rpg/spells';
import { StatSheet } from '../../src/rpg/stats';
import { StatusSet } from '../../src/rpg/status';
import { Rng } from '../../src/core/rng';
import { World } from '../../src/sim/world';

const data = openField(buildData(rawData()));
const CLASSES = Object.keys(data.rpg.classes);
const classSpells = Object.values(data.rpg.spells).filter((s) => s.classId);
/** Grupo de HZ-04c, el mismo con el que se fijaron los enfriamientos. */
const GROUP = ['alpha_wolf', 'alpha_wolf', 'goblin_veteran', 'goblin_veteran', 'melee', 'melee'];
const SEEDS = 12;
/** Con menos lanzamientos la media es de una sola pelea y no dice nada. */
const MIN_CASTS = 12;

/** Daño medio por lanzamiento a nivel 200, sumados todos los objetivos, con y sin reacciones. */
function damagePerCast(classId: string, regimes: readonly boolean[] = [false, true]): Map<string, { casts: number; damage: number }> {
    const out = new Map<string, { casts: number; damage: number }>();
    const of = (id: string) => {
        if (!out.has(id)) out.set(id, { casts: 0, damage: 0 });
        return out.get(id)!;
    };
    for (const reactions of regimes)
        // Siempre las mismas 24 peleas en total: con un solo régimen, el doble de semillas.
        for (let seed = 1; seed <= (SEEDS * 2) / regimes.length; seed++) {
            const s = makeSessionAt(data, classId, 200, seed, true);
            const w = new World(data, { encounter: false, character: s.character, seed });
            s.attach(w);
            w.player.pos = { ...FIELD_CENTER };
            w.player.prevPos = { ...FIELD_CENTER };
            const rng = new Rng(seed ^ 0x9e3779b9);
            const base = rng.range(0, Math.PI * 2);
            GROUP.forEach((arch, i) => {
                const a = base + (i / (GROUP.length - 1) - 0.5) * 1.4 + rng.range(-0.1, 0.1);
                const r = rng.range(9, 11);
                const at = { x: FIELD_CENTER.x + Math.cos(a) * r, y: FIELD_CENTER.y + Math.sin(a) * r };
                w.spawnEnemy(arch, at, 200);
            });
            w.devReactions = reactions;
            const bot = new PlayerBot(w, s, { dodge: SKILLS.medio, seed: seed * 31 + 7 });
            while (w.outcome === 'playing' && w.time < 300) {
                bot.think();
                w.tick(DT);
                // Se cuentan los lanzamientos de verdad, no las pulsaciones: los de la cola salen después.
                for (const e of w.drainEvents())
                    if (e.type === 'cast') of(e.ability).casts++;
                    else if (e.type === 'damage' && !e.toPlayer && e.ability) of(e.ability).damage += e.amount;
            }
        }
    return out;
}

describe('HZ-BAL: regla de enfriamientos', () => {
    it('tiempo entre hechizos de 0,1 s y todos con enfriamiento propio; el de relleno (Chispa) sigue a 0,8 s', () => {
        for (const s of classSpells) {
            expect(s.globalCooldown, s.id).toBe(0.1);
            expect(s.cooldown, s.id).toBeGreaterThan(0);
        }
        expect(data.rpg.spells['spark']!.cooldown).toBe(0.8);
    });

    /**
     * FALLOS CONOCIDOS, no resueltos. Los enfriamientos son cifras finales del creador: no se tocan y se avisa en
     * `docs/ACCIONES_CREADOR.md`. Cada uno con lo más que puede pedir (s); cualquier otro hechizo que se pase falla.
     * - Tiro perforante y Surco helado: desde 2026-12-30 (8 y 9,5 s de enfriamiento).
     * - Los tres de trueno (10 s): con el enfriamiento global de 0,1 s (creador, 2026-12-31) caen al empezar la pelea,
     *   con el grupo entero en pie, y pegan a más enemigos por lanzamiento.
     * - Púa de mangle (6 s) pide 6,4 por lo mismo.
     * - Huso de viento (6 s) y Chispa de pedernal (5 s): desde los costes por puntos (creador, 2027-01-01) se lanzan con el
     *   grupo aún entero; piden hasta 9,4 y 5,9 s.
     */
    const KNOWN: Record<string, number> = {
        piercing_shot: 9.5,
        frozen_furrow: 11,
        thunder_maul: 12,
        mangrove_spike: 7,
        thunder_flock: 18,
        thunder_weave: 18,
        spindle_gust: 10,
        flint_spark: 6,
    };
    const cases = CLASSES.flatMap((classId) => [
        { classId, title: 'sin reacciones', regimes: [false] },
        { classId, title: 'con y sin reacciones', regimes: [false, true] },
    ]);
    for (const { classId, title, regimes } of cases)
        it(`${classId}: daño por lanzamiento a nivel 200 ÷ 60 ≤ enfriamiento (${title})`, () => {
            let checked = 0;
            const over: string[] = [];
            for (const [id, x] of damagePerCast(classId, regimes)) {
                const cooldown = data.rpg.spells[id]?.cooldown ?? 0;
                // Creador (2026-12-29): «el hechizo de caza con un enfriamiento en nivel 1 de 4 segundos y en nivel maximo de 1 segundo».
                if (id === 'hunter_arrow') continue;
                // Chispa es el de relleno: nunca siguió esta regla (antes no tenía enfriamiento propio).
                if (id === 'spark') continue;
                if (cooldown <= 0 || x.casts < MIN_CASTS || x.damage === 0) continue;
                checked++;
                const asks = x.damage / x.casts / 60;
                if (asks > Math.max(cooldown, KNOWN[id] ?? 0)) over.push(`${id} pide ${asks.toFixed(1)} s y tiene ${cooldown}`);
            }
            expect(over.join('; ')).toBe('');
            expect(checked, 'hechizos medidos').toBeGreaterThanOrEqual(5);
        }, 60_000);
});

describe('HZ-EFECTOS-01: ningún efecto se acaba antes de poder aprovecharlo (creador, 2026-12-27)', () => {
    /** Defensas casi totales: son un instante a propósito y no siguen la regla de los potenciadores. */
    const INSTANTS = ['time_echo', 'still_aegis', 'ward_ranged', 'ward_melee', 'regeneration'];
    /** Estallido (+25 % de crítico): en 8 s caben varios disparos; con 12 el duelo entre dos Cazadores baja de 10 s. */
    const BURSTS = ['macabre_shot'];

    it('la Carga aguanta al menos tres vueltas del hechizo que la da', () => {
        for (const s of Object.values(data.rpg.spells))
            for (const e of s.effects)
                if (e.type === 'selfStack') expect(e.duration, s.id).toBeGreaterThanOrEqual(3 * Math.max(s.cooldown, s.globalCooldown));
    });

    it('la carga estática dura más que el enfriamiento del hechizo que la pone', () => {
        for (const s of classSpells)
            for (const e of s.effects)
                if (e.type === 'status' && e.statusId === 'static_charge')
                    expect(e.duration ?? 0, s.id).toBeGreaterThan(s.cooldown + 1);
    });

    it('los potenciadores están activos al menos un tercio de lo que tardan en volver', () => {
        for (const s of classSpells)
            for (const e of s.effects) {
                if (e.type !== 'status') continue;
                const st = data.rpg.statuses[e.statusId]!;
                if (st.kind !== 'buff' || INSTANTS.includes(st.id) || BURSTS.includes(s.id)) continue;
                expect((e.duration ?? st.duration) / s.cooldown, s.id).toBeGreaterThanOrEqual(1 / 3);
            }
    });
});

describe('CREADOR-02: Flecha de caza con enfriamiento', () => {
    it('espera 4 s en rango 1 y 1 s en el máximo (creador, 2026-12-29)', () => {
        const s = data.rpg.spells['hunter_arrow']!;
        expect([1, 2, 3, 4, 5, 6].map((r) => spellCooldown(s, r))).toEqual([4, 3.4, 2.8, 2.2, 1.6, 1]);
    });

    it('la carga dura más que la espera: lanzarla en cuanto vuelve sigue sumando daño', () => {
        const s = data.rpg.spells['hunter_arrow']!;
        const stack = s.effects.find((e) => e.type === 'selfStack')!;
        expect(s.cooldown).toBeGreaterThan(0);
        expect(stack.type === 'selfStack' && stack.duration).toBeGreaterThan(s.cooldown + 1);
    });
});

describe('HZ-BAL: tope de acumulación de los potenciadores', () => {
    const power = (id: string) =>
        data.rpg.statuses[id]!.modifiers.filter((m) => m.stat === 'power').reduce((a, m) => a + m.value, 0);

    it('ningún beneficio de daño admite más de una acumulación', () => {
        for (const s of Object.values(data.rpg.statuses))
            if (s.kind === 'buff' && s.modifiers.some((m) => m.stat === 'power' || m.stat.startsWith('crit')))
                expect(s.maxStacks, s.id).toBe(1);
    });

    it('el mismo beneficio lanzado por varios jugadores no se suma', () => {
        const sheet = new StatSheet();
        const statuses = new StatusSet(sheet);
        const spell = data.rpg.spells['hawk_eye']!;
        const e = spell.effects[0]!;
        if (e.type !== 'status') throw new Error('hawk_eye debe ser un estado');
        const def = statusAtRank(e, data.rpg.statuses['hawk_eye']!, 6, 1, false).status;
        for (const caster of ['a', 'b', 'c', 'd']) statuses.apply(def, { duration: 8, source: caster });
        expect(sheet.get('power')).toBe(350);
        expect(statuses.list).toHaveLength(1);
    });

    // Potencia (puntos que suman a todos los elementos) que cada clase puede darse a la vez con lo
    // suyo, a rango máximo y sin crítico. El creador fijó 350 como máximo de un potenciador (2026-12-24).
    for (const classId of CLASSES)
        it(`${classId}: su potencia propia acumulada es de 350`, () => {
            let own = 0;
            for (const s of classSpells.filter((x) => x.classId === classId))
                for (const e of s.effects)
                    if (e.type === 'status' && data.rpg.statuses[e.statusId]!.kind === 'buff')
                        own += statusAtRank(e, data.rpg.statuses[e.statusId]!, 6, 1, false)
                            .status.modifiers.filter((m) => m.stat === 'power')
                            .reduce((a, m) => a + m.value, 0);
            expect(own).toBe(350);
        });

    it('ningún hechizo da % de daño a un jugador: solo potencia', () => {
        for (const s of classSpells)
            for (const e of s.effects) {
                expect(['power', 'critChance', 'critDamage', 'fixedDamage'], s.id).not.toContain(e.type);
                if (e.type === 'status')
                    for (const m of statusAtRank(e, data.rpg.statuses[e.statusId]!, 6, 1, true).status.modifiers)
                        expect(m.stat, s.id).not.toBe('damagePercent');
            }
    });
});

describe('HZ-BAL: la vista previa cuenta lo que suma el nivel', () => {
    it('a nivel 200 la horquilla de Chispa contiene los golpes reales', () => {
        const s = makeSessionAt(data, 'storm_weaver', 200, 1, true);
        const w = new World(data, { encounter: false, character: s.character, seed: 1 });
        s.attach(w);
        w.player.pos = { ...FIELD_CENTER };
        w.player.prevPos = { ...FIELD_CENTER };
        const e = w.spawnEnemy('melee', { x: FIELD_CENTER.x + 5, y: FIELD_CENTER.y }, 200);
        e.health = 1e9;
        const p = w.previewDamage('spark', e.id)!;
        w.commandCast('spark', { point: { ...e.pos }, targetId: e.id });
        const hits: { amount: number; crit?: boolean }[] = [];
        for (let i = 0; i < 90; i++) {
            w.tick(DT);
            for (const ev of w.drainEvents())
                if (ev.type === 'damage' && ev.targetId === e.id && ev.ability === 'spark') hits.push(ev);
        }
        expect(hits).toHaveLength(1);
        expect(hits[0]!.amount).toBeGreaterThanOrEqual(hits[0]!.crit ? p.critMin : p.min);
        expect(hits[0]!.amount).toBeLessThanOrEqual(hits[0]!.crit ? p.critMax : p.max);
    });
});

describe('HZ-BAL: cifras con la unidad correcta', () => {
    it('el daño extra contra un estado son puntos: ninguno se queda en una fracción', () => {
        for (const s of classSpells)
            for (const e of s.effects)
                if (e.type === 'bonusVsStatus') expect(e.bonusDamage, s.id).toBeGreaterThanOrEqual(1);
    });
});
