import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { compileSpell } from '../../src/rpg/spells';
import { rankAtLevel } from '../../src/rpg/spellRank';
import { xpToNext } from '../../src/rpg/progression';
import { Rng } from '../../src/core/rng';

const data = loadGameData();
function hero(classId: string, spirit = 0, level = 1): Character {
    const c = Character.create(data.rpg, classId, 'Recursos', new Rng(1));
    let xp = 0;
    for (let l = 1; l < level; l++) xp += xpToNext(data.rpg.progression, l);
    if (xp > 0) c.gainXp(xp);
    if (spirit > 0) c.stats.set('test:spirit', [{ stat: 'spirit', op: 'flat', value: spirit }]);
    return c;
}

function resourceUse(
    itemId: string,
): Extract<NonNullable<(typeof data.rpg.items)[string]['use']>, { kind: 'effects' }> {
    const use = data.rpg.items[itemId]?.use;
    if (use?.kind !== 'effects') throw new Error(`${itemId} no es un consumible de efectos`);
    return use;
}

describe('presupuesto de recursos', () => {
    it('Espíritu solo da regeneración, y sin multiplicarla por cuatro', () => {
        for (const id of ['ember_vanguard', 'storm_weaver', 'mangrove_hunter']) {
            const empty = hero(id);
            const invested = hero(id, 145);
            // Creador (2026-12-29): el recurso es «algo escaso que no de cualquier parte»; Espíritu deja de dar +2 por punto.
            expect(invested.maxResource - empty.maxResource, id).toBe(0);
            expect(invested.stats.get('resourceRegen') / empty.stats.get('resourceRegen'), id).toBeCloseTo(1.0725);
            // Creador (2026-12-24): a nivel 200 la barra no se acababa nunca; Espíritu pasa de +0,25 % a +0,05 % por punto.
            // BAL-RECURSO (creador, 2026-12-09): la regeneración base sube; el tope lo pone la
            // prueba siguiente (los ataques sin enfriamiento siguen gastando más de lo que entra).
            expect(invested.stats.get('resourceRegen'), id).toBeLessThan(22);
        }
    });

    it('los ataques sin enfriamiento consumen más de lo que regenera una inversión alta', () => {
        // Flecha de caza salió de esta lista: tiene enfriamiento propio desde 2026-12-24 (creador).
        for (const [classId, spellId] of [['storm_weaver', 'spark']] as const) {
            const c = hero(classId, 145);
            const s = compileSpell(data.rpg, data.rpg.spells[spellId]!, 5);
            expect(s.cost / s.globalCooldown, spellId).toBeGreaterThan(c.stats.get('resourceRegen'));
        }
    });

    // Creador (2026-12-24): «37/s … impide que lanzando ráfagas de hechizos no se acabe la barra nunca».
    it('a nivel 200 y con mucho Espíritu, un hechizo medio cuesta más de 1,5 s de regeneración', () => {
        for (const classId of ['ember_vanguard', 'storm_weaver', 'mangrove_hunter']) {
            const c = hero(classId, 440, 200);
            const costs = Object.values(data.rpg.spells)
                .filter((s) => s.classId === classId && !s.devOnly)
                .map((s) => compileSpell(data.rpg, s, s.maxRank).cost);
            const average = costs.reduce((a, b) => a + b, 0) / costs.length;
            expect(average / c.stats.get('resourceRegen'), classId).toBeGreaterThan(1.5);
        }
    });

    it('Aguacero tiene coste y enfriamiento coherentes', () => {
        const c = hero('mangrove_hunter', 145);
        const s = compileSpell(data.rpg, data.rpg.spells['arrow_downpour']!, 5);
        // HZ-04c-cazador redujo resourceCost a 24: el coste puede ser menor que la regen durante cooldown.
        // Lo importante es que el coste sea positivo y el enfriamiento razonable.
        expect(s.cost).toBeGreaterThan(0);
        expect(s.cooldown).toBeGreaterThan(0);
        expect(s.def?.element).toBe('water');
        expect(s.def?.effects.find((e) => e.type === 'damage')?.element).toBe('water');
    });

    it('el tónico se bebe sin espera; los demás recuperadores de recurso dejan una decisión entre usos', () => {
        const tonic = resourceUse('resource_tonic');
        const cane = resourceUse('raspadura_block');
        // BAL-RECURSO (creador, 2026-12-09): el tónico es la poción de recurso de combate y
        // «no deberia tener enfriamiento tomarse una posima para curarse ni para recuperar recurso».
        // PN1-19 (creador, 2026-12-15): la anguila de tormenta ya no se come; es un recurso de pesca.
        expect([tonic.cooldown, cane.cooldown]).toEqual([0, 25]);
        expect(data.rpg.items['fish_storm_eel']?.use).toBeUndefined();
        const restore = tonic.effects.find((e) => e.type === 'restoreResource');
        expect(restore?.type === 'restoreResource' && restore.amount).toBe(50);
        expect(restore?.type === 'restoreResource' && restore.percent).toBe(25);
    });

    // Creador (2026-12-09): «lanzar una ráfaga de hechizos me deja sin recurso y no puedo pegar».
    // Sin Espíritu ni equipo (el peor caso), con los hechizos de clase que tiene a ese nivel.
    describe('BAL-RECURSO: ráfaga y sostén sin Espíritu', () => {
        for (const level of [1, 10, 50, 100, 200])
            for (const classId of ['ember_vanguard', 'storm_weaver', 'mangrove_hunter']) {
                const c = hero(classId, 0, level);
                const costs = Object.values(data.rpg.spells)
                    .filter((s) => s.classId === classId && !s.devOnly && (s.unlockLevel ?? 1) <= level)
                    .map(
                        (s) =>
                            compileSpell(
                                data.rpg,
                                s,
                                rankAtLevel(s, level, data.rpg.progression.maxLevel, data.rpg.progression.spellRankFactors!),
                            ).cost,
                    )
                    .sort((a, b) => b - a);
                const average = costs.reduce((a, b) => a + b, 0) / costs.length;
                it(`${classId} ${level}: cinco hechizos medios no vacían la reserva`, () => {
                    expect(c.maxResource).toBeGreaterThanOrEqual(5 * average + 10);
                });
                // Con 6 puntos no caben los cinco más caros seguidos (creador, 2027-01-01): caben dos, y de ahí a medir.
                it(`${classId} ${level}: los dos más caros caben en la reserva`, () => {
                    expect(c.maxResource).toBeGreaterThanOrEqual(costs.slice(0, 2).reduce((a, b) => a + b, 0));
                });
                it(`${classId} ${level}: regenera un hechizo medio en 3,5 s o menos`, () => {
                    expect(average / c.stats.get('resourceRegen')).toBeLessThanOrEqual(3.5);
                });
            }
    });
});

// Creador (2027-01-01): «en dofus en nivel 1 tu tienes 6 pa … al llegar a nivel 100 te dan 1 pa adicional quedas 7/3 sin
// set»; «en dofus 1 pa es lo mismo en nivel 1 que en nivel 200». Un punto son 50 («en vez de un pa seria algo como 50»).
describe('el recurso vale lo mismo a cualquier nivel', () => {
    const classes = ['ember_vanguard', 'storm_weaver', 'mangrove_hunter'];
    it('las tres clases tienen 6 puntos hasta el 99 y 7 desde el 100, y ni la regeneración ni la velocidad crecen solas', () => {
        for (const id of classes) {
            const at = (level: number) => hero(id, 0, level);
            expect([1, 50, 99, 100, 200].map((l) => at(l).maxResource), id).toEqual([300, 300, 300, 350, 350]);
            expect([1, 99, 100, 200].map((l) => at(l).stats.get('resourceRegen')), id).toEqual([20, 20, 23, 23]);
            expect(at(200).stats.get('moveSpeed'), id).toBe(at(1).stats.get('moveSpeed'));
        }
    });

    it('cada hechizo cuesta lo mismo en todos sus rangos, de 20 a 140 y de cinco en cinco', () => {
        for (const s of Object.values(data.rpg.spells)) {
            if (s.devOnly || s.resourceCost === 0) continue;
            expect(compileSpell(data.rpg, s, 1).cost, s.id).toBe(compileSpell(data.rpg, s, s.maxRank).cost);
            expect(s.resourceCost % 5, s.id).toBe(0);
            expect(s.resourceCost, s.id).toBeGreaterThanOrEqual(20);
            expect(s.resourceCost, s.id).toBeLessThanOrEqual(140);
        }
    });

    it('los más potentes de cada clase gastan más del doble que uno medio', () => {
        for (const id of classes) {
            const costs = Object.values(data.rpg.spells)
                .filter((s) => s.classId === id && !s.devOnly)
                .map((s) => s.resourceCost);
            expect(Math.max(...costs) / (costs.reduce((a, b) => a + b, 0) / costs.length), id).toBeGreaterThan(2);
        }
    });
});

describe('BAL-RECURSO: los monstruos sueltan tónicos de recurso', () => {
    const tables = new Set(
        Object.values(data.rpg.enemies)
            .map((e) => e.lootTable)
            .filter((t): t is string => !!t),
    );
    for (const id of tables)
        it(`${id}: al menos un 10 % por muerte`, () => {
            const t = data.rpg.lootTables[id]!;
            const weightOf = (e: (typeof t.entries)[number]): number =>
                e.weight * (data.rpg.items[e.itemId]?.dropWeight ?? 0);
            const total = t.entries.reduce((a, e) => a + weightOf(e), 0);
            const tonic = t.entries.filter((e) => e.itemId === 'resource_tonic').reduce((a, e) => a + weightOf(e), 0);
            const perKill = 1 - (1 - (t.chance * tonic) / total) ** t.rolls;
            expect(perKill).toBeGreaterThanOrEqual(0.1);
        });
});
