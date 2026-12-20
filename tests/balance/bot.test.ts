import { describe, expect, it } from 'vitest';
import { PlayerBot } from '../../scripts/balance/bot';
import { buildData, FIELD_CENTER, openField, rawData } from '../../scripts/balance/data';
import { equipUpgrades, isMelee, sellJunk, spendPoints } from '../../scripts/balance/gear';
import { makeSession, runScenario, SCENARIOS } from '../../scripts/balance/scenarios';
import { rewardXp } from '../../src/rpg/progression';
import { World } from '../../src/sim/world';

const data = buildData(rawData());
const scenario = (id: string) => SCENARIOS.find((s) => s.id === id)!;

/** XP de la manada de 3 lobos: las muertes llegan agrupadas 3+2+1 (los dos últimos caen cuando quedan activos dentro de 24 m). */
function expectedPackXp(classId: string): number {
    const p = data.rpg.progression;
    const xp = data.rpg.enemies.melee!.xp;
    const learner = makeSession(data, classId, 'inicial', 1).character;
    let total = 0;
    for (const count of [3, 2, 1]) {
        const gained = rewardXp(xp, learner.level, count, p.rewardProximity, count, p.groupXpCurve);
        total += gained;
        learner.gainXp(gained);
    }
    return total;
}

describe('bot de equilibrio', () => {
    it('juega igual con la misma semilla', () => {
        const spec = {
            scenario: scenario('lobos3'),
            classId: 'ember_vanguard',
            skill: 'medio' as const,
            prep: 'inicial' as const,
            seed: 4,
        };
        const a = runScenario(data, spec);
        const b = runScenario(data, spec);
        expect(a.seconds).toBe(b.seconds);
        expect(a.tally.dealt).toBe(b.tally.dealt);
        expect(a.tally.casts).toEqual(b.tally.casts);
    });

    it('limpia un grupo pequeño con las dos clases usando la barra', () => {
        for (const classId of Object.keys(data.rpg.classes)) {
            const r = runScenario(data, {
                scenario: scenario('lobos3'),
                classId,
                skill: 'medio',
                prep: 'inicial',
                seed: 1,
            });
            expect(r.win, classId).toBe(true);
            const spells = Object.keys(r.tally.casts).filter((k) => k !== 'basic');
            expect(spells.length, classId).toBeGreaterThanOrEqual(3);
            expect(r.tally.xp).toBe(expectedPackXp(classId)); // T12: cercanía de nivel + tamaño de grupo
        }
    });

    it('esquivar más recibe menos golpes', () => {
        let bad = 0;
        let good = 0;
        for (const seed of [1, 2, 3]) {
            for (const classId of Object.keys(data.rpg.classes)) {
                bad += runScenario(data, {
                    scenario: scenario('lobos8'),
                    classId,
                    skill: 'malo',
                    prep: 'inicial',
                    seed,
                }).tally.hitsTaken;
                good += runScenario(data, {
                    scenario: scenario('lobos8'),
                    classId,
                    skill: 'bueno',
                    prep: 'inicial',
                    seed,
                }).tally.hitsTaken;
            }
        }
        expect(good).toBeLessThan(bad * 0.5);
    });

    it('bebe una poción con poca vida', () => {
        const d = openField(data);
        const s = makeSession(d, 'ember_vanguard', 'inicial', 2);
        const w = new World(d, { encounter: false, character: s.character, seed: 2 });
        s.attach(w);
        w.spawnEnemy('melee', { x: FIELD_CENTER.x + 6, y: FIELD_CENTER.y });
        const bot = new PlayerBot(w, s, { dodge: 0, seed: 1 });
        s.character.health = 10;
        bot.think();
        expect(bot.counters.potions).toBe(1);
        expect(s.character.health).toBeGreaterThan(10);
    });

    it('REB-05: olvida el aviso de un enemigo que se fue a media carga y vuelve a atacar', () => {
        const d = openField(data);
        const s = makeSession(d, 'ember_vanguard', 'inicial', 3);
        const w = new World(d, { encounter: false, character: s.character, seed: 3 });
        s.attach(w);
        w.player.pos = { ...FIELD_CENTER };
        w.player.prevPos = { ...FIELD_CENTER };
        const ido = w.spawnEnemy('melee', { x: FIELD_CENTER.x - 30, y: FIELD_CENTER.y });
        const presa = w.spawnEnemy('melee', { x: FIELD_CENTER.x + 12, y: FIELD_CENTER.y });
        const bot = new PlayerBot(w, s, { dodge: 1, seed: 3 });
        // Un aviso esquivable lejos del jugador, de un enemigo que luego desaparece (página descargada).
        const threats = (bot as unknown as { threats: Map<number, unknown> }).threats;
        threats.set(ido.id, {
            enemyId: ido.id,
            shape: { def: { type: 'circle', radius: 2 }, origin: { ...ido.pos }, dir: 0 },
            endsAt: w.time + 0.5,
            dodge: true,
            reactAt: w.time - 1,
        });
        w.enemies.remove(ido.id);
        bot.target = presa.id;
        bot.think();
        expect(threats.size).toBe(0);
        expect(w.player.attackTarget === presa.id || w.player.casting !== null).toBe(true);
    });

    it('no encadena en el mismo tick un hechizo libre y uno normal aunque ambos estén listos', () => {
        const d = openField(data);
        const s = makeSession(d, 'storm_weaver', 'inicial', 7);
        const w = new World(d, { encounter: false, character: s.character, seed: 7 });
        s.attach(w);
        w.player.pos = { ...FIELD_CENTER };
        w.player.prevPos = { ...FIELD_CENTER };
        w.player.resource = 1e6;
        const e = w.spawnEnemy('melee', { x: FIELD_CENTER.x + 3, y: FIELD_CENTER.y });
        e.state = 'stagger';
        e.stateTime = -1e9;

        expect(w.checkCast(w.spell('spark'), e.id, e.pos)).toBeNull();
        expect(w.checkCast(w.spell('storm_focus'), null, w.player.pos)).toBeNull();

        const bot = new PlayerBot(w, s, { dodge: 0, seed: 7 });
        bot.think();
        const casts = w
            .drainEvents()
            .filter((ev) => ev.type === 'cast')
            .map((ev) => ev.type === 'cast' && ev.ability);

        expect(casts).toEqual(['storm_focus']);
    });
});

describe('reglas fuera de combate', () => {
    it('equipa lo que mejora y no cambia de tipo de arma', () => {
        const w = makeSession(data, 'storm_weaver', 'inicial', 3);
        w.character.gainXp(10_000);
        w.character.give('storm_orb', 1);
        w.character.give('woodcutter_axe', 1);
        equipUpgrades(w);
        expect(w.character.weapon()?.id).toBe('storm_orb');
        const v = makeSession(data, 'ember_vanguard', 'inicial', 3);
        v.character.give('storm_orb', 1);
        v.character.gainXp(10_000);
        equipUpgrades(v);
        expect(v.character.weapon()?.weapon?.range).toBeLessThanOrEqual(3);
        expect(isMelee(v.character)).toBe(true);
        expect(isMelee(w.character)).toBe(false);
    });

    it('gasta los puntos: dos a la principal por cada uno a vitalidad', () => {
        const s = makeSession(data, 'ember_vanguard', 'inicial', 5);
        s.character.gainXp(10_000);
        const pts = s.character.unspentStatPoints;
        spendPoints(s);
        expect(s.character.unspentStatPoints).toBe(0);
        const main = s.character.allocated.strength ?? 0;
        const vit = s.character.allocated.vitality ?? 0;
        expect(main + vit).toBe(pts);
        expect(Math.abs(main - 2 * vit)).toBeLessThanOrEqual(2);
    });

    it('vende materiales y equipo sobrante, no las pociones ni lo de nivel mayor', () => {
        const s = makeSession(data, 'storm_weaver', 'inicial', 6);
        const ch = s.character;
        ch.give('fang', 5);
        ch.give('padded_vest', 1);
        const potions = ch.inventory.count('minor_health_potion');
        const sold = sellJunk(s, 'smith');
        expect(sold.gold).toBeGreaterThan(0);
        expect(ch.inventory.count('fang')).toBe(0);
        expect(ch.inventory.count('padded_vest')).toBe(0);
        expect(ch.inventory.count('minor_health_potion')).toBe(potions);
        expect(ch.inventory.count('storm_orb')).toBe(1); // nivel 4: se guarda
    });
});
