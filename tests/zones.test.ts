import { describe, expect, it } from 'vitest';
import zonesJson from '../data/zones.json';
import terrainJson from '../data/terrain.json';
import { loadGameData } from '../src/data';
import { parseZones } from '../src/data/zonesSchema';
import type { SessionEvent } from '../src/rpg/contracts';
import { rewardXp } from '../src/rpg/progression';
import { World } from '../src/sim/world';
import {
    combatSpaceOpen,
    levelCurve,
    levelDiffMultiplier,
    levelStatBlock,
    rewardScale,
    scaleArchetype,
    ZoneMap,
} from '../src/sim/zones';
import { withOverworldGameData } from './fixtures/overworld';

const DT = 1 / 60;
const data = loadGameData();

function arena(): World {
    const w = new World(data, { encounter: false });
    w.player.pos = { x: 10, y: 30 };
    w.player.prevPos = { x: 10, y: 30 };
    return w;
}

type Raw = { zones: Array<Record<string, unknown>>; scaling: { flatPerLevel: Record<string, number> } };
const raw = (): Raw => structuredClone(zonesJson) as unknown as Raw;

describe('zonas: datos', () => {
    it('se cargan con su franja, tabla de monstruos y una zona segura para el pueblo', () => {
        const z = data.zones;
        expect(z.zones.length).toBeGreaterThanOrEqual(5);
        const banded = z.zones.filter((x) => !x.safe);
        expect(banded.length).toBeGreaterThanOrEqual(4);
        for (const x of banded) {
            expect(x.levelMin).toBeLessThanOrEqual(x.levelMax);
            expect(x.spawns.length).toBeGreaterThan(0);
            for (const s of x.spawns) expect(data.enemies.archetypes[s.archetype], s.archetype).toBeDefined();
        }
        // Una franja élite de nivel 20 o más.
        expect(Math.max(...banded.map((x) => x.levelMin))).toBeGreaterThanOrEqual(20);
    });

    it('rechaza arquetipos desconocidos, franjas al revés, zonas seguras con monstruos y estadísticas raras', () => {
        const arch = data.enemies.archetypes;
        let bad = raw();
        (bad.zones[1]!['spawns'] as Array<Record<string, unknown>>)[0]!['archetype'] = 'dragon';
        expect(() => parseZones(bad, arch)).toThrow(/dragon/);
        bad = raw();
        bad.zones[1]!['levelMin'] = 9;
        bad.zones[1]!['levelMax'] = 3;
        expect(() => parseZones(bad, arch)).toThrow(/levelMax/);
        bad = raw();
        bad.zones[0]!['spawns'] = [{ archetype: 'melee', weight: 1 }];
        expect(() => parseZones(bad, arch)).toThrow(/segura/);
        bad = raw();
        bad.scaling.flatPerLevel['luck'] = 1;
        expect(() => parseZones(bad, arch)).toThrow(/luck/);
        bad = raw();
        bad.zones[2]!['id'] = bad.zones[1]!['id'];
        expect(() => parseZones(bad, arch)).toThrow(/repetido/);
    });

    it('el mapa encaja con el mundo: pueblo seguro, inicio y misiones en la primera franja, todo cubierto', () => {
        const map = new ZoneMap(data.zones);
        const W = terrainJson.width;
        const D = terrainJson.depth;
        const world = terrainJson.world;
        for (const z of data.zones.zones.filter((zone) => !zone.extends)) {
            for (const a of z.areas) {
                if (a.type === 'rect')
                    expect(a.x0 >= world.x0 && a.y0 >= world.z0 && a.x1 <= world.x1 && a.y1 <= world.z1, z.id).toBe(
                        true,
                    );
                else expect(a.x >= world.x0 && a.x <= world.x1 && a.y >= world.z0 && a.y <= world.z1, z.id).toBe(true);
            }
        }
        // Creador (2026-11-25): «berto debe estar en la propia puerta de la mazmorra», fuera del pueblo.
        for (const n of [...Object.values(data.rpg.npcs), ...Object.values(data.rpg.merchants)]) {
            // CLA-CRIPTA2: «dentro de la mazmorra deberia haber un Npc…»: los `crypt` no salen fuera.
            if (n.id === 'crypt_warden' || n.crypt) continue;
            expect(map.zoneAt(n.position)?.safe, n.id).toBe(true);
        }
        const first = map.zoneAt(terrainJson.playerStart)!;
        expect(first.levelMin).toBe(1);
        // El encuentro de la arena (con su desplazamiento) cae en la primera franja.
        for (const s of data.encounter.spawns) {
            expect(
                map.zoneAt({ x: s.x + terrainJson.encounterOffset.x, y: s.y + terrainJson.encounterOffset.y })?.id,
            ).toBe(first.id);
        }
        // Los encargos del pueblo cazan en la primera franja. Iguanera caza en la isla y, desde REB-04,
        // las cadenas de Pedasol y las Sabanas en sus zonas (tests/reb04_misiones.test.ts).
        for (const q of Object.values(data.rpg.quests ?? {}).filter((x) => x.chain === 'Encargos del pueblo')) {
            for (const o of q.objectives)
                if (o.type === 'kill' && o.spawn) expect(map.zoneAt(o.spawn)?.id, q.id).toBe(first.id);
        }
        for (let x = 1; x < W; x += 8)
            for (let y = 1; y < D; y += 8) expect(map.zoneAt({ x, y }), `${x},${y}`).not.toBeNull();
    });
});

describe('zonas: escalado por nivel', () => {
    const s = data.zones.scaling;
    const melee = data.enemies.archetypes['melee']!;

    it('a su nivel base un monstruo queda igual; por encima, más vida, más daño, más estadísticas y recompensa', () => {
        expect(scaleArchetype(melee, 1, 1, s)).toBe(melee);
        expect(levelStatBlock(1, 1, s)).toEqual({});
        const hi = scaleArchetype(melee, 12, 1, s);
        expect(hi.maxHealth).toBe(Math.round(melee.maxHealth * levelCurve(s.maxHealth, 12)));
        expect(hi.attack.damageMin).toBeCloseTo(melee.attack.damageMin * levelCurve(s.damage, 12));
        expect(hi.spells[0]!.damageMax).toBeCloseTo(melee.spells[0]!.damageMax * levelCurve(s.damage, 12));
        expect(hi.spells.map((x) => x.name)).toEqual(melee.spells.map((x) => x.name));
        expect(hi.staggerDamage).toBeGreaterThan(melee.staggerDamage);
        const st = levelStatBlock(12, 1, s);
        expect(st.power).toBeCloseTo(11 * s.flatPerLevel['power']!);
        expect((st as Record<string, number>)['armor']).toBeUndefined(); // combate v2: la clave antigua se ignora
        expect(st['resist.fire']).toBeCloseTo(11 * s.flatPerLevel['resist.*']!);
        const r = rewardScale(12, 1, s);
        expect(r.xp).toBeCloseTo(levelCurve(s.xp, 12));
        expect(r.xp).toBeGreaterThan(1);
        expect(r.gold).toBeGreaterThan(1);
        expect(r.extraRolls).toBe(Math.floor(11 / s.extraLootRollEvery));
        // Por debajo del base, más débil (el lobo alfa a nivel 2).
        const alpha = data.enemies.archetypes['alpha_wolf']!;
        expect(scaleArchetype(alpha, 2, 4, s).maxHealth).toBeLessThan(alpha.maxHealth);
    });

    it('la diferencia de nivel sube o baja el daño con topes', () => {
        const d = data.zones.levelDifference;
        expect(levelDiffMultiplier(5, 5, d)).toBe(1);
        expect(levelDiffMultiplier(7, 5, d)).toBe(1);
        expect(levelDiffMultiplier(99, 1, d)).toBe(1);
        expect(levelDiffMultiplier(1, 99, d)).toBeCloseTo(1 - d.maxPenalty);
    });

    it('el enemigo del mundo lleva el nivel: vida escalada, estadísticas y XP al morir', () => {
        const w = arena();
        const e = w.spawnEnemy('melee', { x: 70, y: 70 }, 10);
        const a = w.enemyActor(e);
        expect(e.level).toBe(10);
        expect(a.level).toBe(10);
        expect(e.health).toBe(e.def.maxHealth);
        expect(a.maxHealth).toBe(e.def.maxHealth);
        expect(e.def.maxHealth).toBeGreaterThan(melee.maxHealth * 1.5);
        expect(a.stats.get('power')).toBeCloseTo(9 * s.flatPerLevel['power']!);
        const xpBase = data.rpg.enemies['melee']!.xp;
        a.takeDamage(1e6);
        w.tick(DT);
        const xp = w.drainEvents().find((ev) => ev.type === 'xp');
        const scaled = Math.round(xpBase * rewardScale(10, 1, s).xp);
        expect(xp).toEqual({ type: 'xp', amount: rewardXp(scaled, 1, 10, data.rpg.progression.rewardProximity) });
    });

    it('flatPerLevel.armor no cambia las estadísticas de un enemigo escalado', () => {
        const enemyAtArmor = (armor: number) => {
            const game = loadGameData();
            const zonesRaw = raw();
            zonesRaw.scaling.flatPerLevel['armor'] = armor;
            game.zones = parseZones(zonesRaw, game.enemies.archetypes);
            const world = new World(game, { encounter: false });
            const enemy = world.spawnEnemy('melee', { x: 70, y: 70 }, 10);
            const actor = world.enemyActor(enemy);
            return {
                flatPerLevel: game.zones.scaling.flatPerLevel,
                definition: enemy.def,
                stats: actor.stats.lines(),
                health: actor.health,
                xp: actor.xp,
                goldScale: actor.goldScale,
                extraLootRolls: actor.extraLootRolls,
            };
        };

        const currentArmor = raw().scaling.flatPerLevel['armor']!;
        const current = enemyAtArmor(currentArmor);
        const muchMoreArmor = enemyAtArmor(currentArmor + 100);

        expect(currentArmor).toBe(0.15);
        expect(current.flatPerLevel).not.toHaveProperty('armor');
        expect(muchMoreArmor).toEqual(current);
    });

    it('el esbirro conserva la diferencia de nivel con su invocador', () => {
        const w = arena();
        const sh = w.spawnEnemy('summoner', { x: 16, y: 30 }, 13);
        for (let i = 0; i < 1200 && w.enemies.list.length === 1; i++) w.tick(DT);
        const imp = w.enemies.list.find((e) => e.def.id === 'minion');
        expect(imp).toBeDefined();
        expect(imp!.level).toBe(data.rpg.enemies['minion']!.level + sh.level - data.rpg.enemies['summoner']!.level);
    });
});

describe('zonas: hechizos que se desbloquean por nivel', () => {
    /** Lobo con sólo `Desgarro` (nivel 8) listo, junto al jugador: ¿qué avisa primero? */
    function firstTelegraph(level: number): string {
        const w = arena();
        const e = w.spawnEnemy('melee', { x: 11.2, y: 30 }, level);
        const k = e.def.spells.findIndex((sp) => sp.name === 'Desgarro');
        expect(k).toBeGreaterThanOrEqual(0);
        expect(e.def.spells[k]!.minLevel).toBe(8);
        e.spellCooldowns = e.spellCooldowns.map((_, i) => (i === k ? 0 : 99));
        for (let i = 0; i < 600; i++) {
            w.tick(DT);
            if (e.state === 'telegraph') return e.current.name || 'básico';
        }
        return 'nada';
    }

    it('por debajo de minLevel no lo usa; a partir de él sí', () => {
        expect(firstTelegraph(1)).toBe('básico');
        expect(firstTelegraph(7)).toBe('básico');
        expect(firstTelegraph(8)).toBe('Desgarro');
    });

    it('un monstruo de nivel alto tiene más habilidades disponibles', () => {
        for (const a of Object.values(data.enemies.archetypes)) {
            const at = (lv: number): number => a.spells.filter((sp) => sp.minLevel <= lv).length;
            expect(at(30), a.id).toBeGreaterThanOrEqual(at(1));
        }
        const melee = data.enemies.archetypes['melee']!;
        expect(melee.spells.filter((sp) => sp.minLevel <= 20).length).toBeGreaterThan(
            melee.spells.filter((sp) => sp.minLevel <= 1).length,
        );
    });
});

describe('zonas: diferencia de nivel', () => {
    /** Jugador de nivel 1 quieto junto a un lobo de ceniza de nivel 26 (franja élite). */
    function elite(): { w: World; hp: number } {
        const w = arena();
        const e = w.spawnEnemy('ash_alpha', { x: 11.4, y: 30 }, 26);
        // Sólo el ataque básico: el golpe más flojo que tiene.
        e.spellCooldowns = e.spellCooldowns.map(() => 999);
        return { w, hp: w.player.health };
    }

    it('un monstruo de nivel alto es letal, pero no borra de un golpe a un jugador sano', () => {
        for (let seed = 0; seed < 5; seed++) {
            const { w, hp } = elite();
            expect(w.character.level).toBe(1);
            let hits = 0;
            for (let i = 0; i < 600 && w.player.alive; i++) {
                w.tick(DT);
                for (const ev of w.drainEvents()) {
                    if (ev.type !== 'damage' || !ev.toPlayer) continue;
                    hits++;
                    expect(ev.amount).toBeLessThan(hp);
                }
            }
            expect(hits).toBeGreaterThanOrEqual(2);
            expect(hits).toBeLessThanOrEqual(5);
            expect(w.player.alive).toBe(false);
            void seed;
        }
    });

    it('el aviso se mantiene: salir del área a tiempo lo esquiva', () => {
        const { w, hp } = elite();
        const e = w.enemies.list[0]!;
        for (let i = 0; i < 600 && e.state !== 'telegraph'; i++) w.tick(DT);
        expect(e.state).toBe('telegraph');
        expect(e.current.telegraphSeconds).toBeGreaterThanOrEqual(0.5);
        // Salir del aviso nada más verlo (como haría un hechizo de desplazamiento; ya no hay evasión genérica).
        w.player.pos = { x: 2, y: 30 };
        w.player.prevPos = { x: 2, y: 30 };
        for (let i = 0; i < 600 && e.state === 'telegraph'; i++) w.tick(DT);
        expect(w.player.alive).toBe(true);
        expect(w.player.health).toBe(hp);
    });

    it('el jugador de nivel bajo hace menos daño a un monstruo muy por encima', () => {
        const hitOn = (level: number): number => {
            const w = arena();
            const e = w.spawnEnemy('melee', { x: 11.3, y: 30 }, level);
            const a = w.enemyActor(e);
            // Sin armadura ni resistencias por nivel, para medir sólo la diferencia de nivel.
            a.stats.set('level', []);
            e.state = 'idle';
            let total = 0;
            for (let k = 0; k < 40; k++) {
                a.health = e.def.maxHealth;
                w.commandAttack(e.id);
                for (let i = 0; i < 90; i++) {
                    w.tick(DT);
                    for (const ev of w.drainEvents()) if (ev.type === 'damage' && !ev.toPlayer) total += ev.amount;
                }
            }
            return total;
        };
        expect(hitOn(20)).toBeLessThan(hitOn(1) * 0.8);
    });
});

describe('zonas: mundo poblado', () => {
    const big = withOverworldGameData();

    it('rechaza un ancla si el centro cabe pero un obstáculo corta su disco de maniobra', () => {
        const anchor = { x: 10, y: 10 };
        const open = (p: { x: number; y: number }): boolean => p.x < 12.5;
        expect(open(anchor)).toBe(true);
        expect(combatSpaceOpen(anchor, 4, open)).toBe(false);
        expect(combatSpaceOpen(anchor, 1, open)).toBe(true);
    });

    it('puebla cada zona con su densidad y su franja, sin monstruos en el pueblo ni encima del jugador', () => {
        const w = new World(big, { zones: true, seed: 7 });
        const pop = w.population!;
        expect(pop).not.toBeNull();
        const counts = pop.zones.map((z) => `${z.def.id}:${pop.aliveIn(z)}/${z.target}`).join(', ');
        expect(w.enemies.list.length, counts).toBe(pop.totalTarget);
        expect(pop.totalTarget).toBeGreaterThan(20);
        for (const z of pop.zones)
            for (const group of z.groups) {
                expect(group.levelTotal).toBe(group.members.reduce((total, id) => total + w.enemies.get(id)!.level, 0));
                expect(
                    combatSpaceOpen(
                        group.anchor,
                        z.def.group.radius + big.zones.combatClearance,
                        (p) => w.grid.walkable(p),
                        (p) => w.zoneMap.zoneAt(p) === z.def,
                    ),
                    `${z.def.id} en ${group.anchor.x},${group.anchor.y}`,
                ).toBe(true);
            }
        for (const e of w.enemies.list) {
            const z = w.zoneMap.get(e.zoneId!)!;
            expect(w.grid.walkable(e.pos), `${z.id}: enemigo ${e.def.id} fuera de lo caminable`).toBe(true);
            expect(w.zoneMap.zoneAt(e.pos)).toBe(z);
            const bonus = Math.max(0, ...z.spawns.filter((s) => s.archetype === e.def.id).map((s) => s.levelBonus));
            expect(e.level).toBeGreaterThanOrEqual(z.levelMin);
            expect(e.level).toBeLessThanOrEqual(z.levelMax + bonus);
            expect(Math.hypot(e.pos.x - w.player.pos.x, e.pos.y - w.player.pos.y)).toBeGreaterThanOrEqual(
                big.zones.minSpawnDistance,
            );
        }
    });

    it('repone el grupo tras respawnSeconds cuando cae su último miembro, quita los cadáveres y no da victoria', () => {
        const w = new World(big, { zones: true, seed: 11 });
        const target = w.population!.totalTarget;
        const zs = w.population!.zones[0]!;
        const group = zs.groups[0]!;
        const members = group.members.map((id) => w.enemies.get(id)!);
        const zone = zs.def;
        for (const m of members) w.enemyActor(m).takeDamage(1e9);
        w.tick(DT);
        expect(w.enemies.aliveCount()).toBe(target - members.length);
        for (let t = 0; t < Math.max(...members.map((m) => m.def.corpseSeconds)) + 1; t += DT) w.tick(DT);
        for (const m of members) expect(w.enemies.get(m.id)).toBeUndefined();
        // Que nadie lo ataque mientras: el jugador queda invulnerable.
        for (let t = 0; t < zone.respawnSeconds + 1; t += DT) {
            w.player.invulnerable = 1;
            w.tick(DT);
        }
        // El grupo vuelve con otra tirada de tamaño (entre group.min y lo que falta), no necesariamente igual.
        expect(w.enemies.aliveCount()).toBeGreaterThan(target - members.length);
        expect(w.enemies.aliveCount()).toBeLessThanOrEqual(target);
        expect(w.outcome).toBe('playing');
    });

    it('avisa al entrar en una zona (suceso del mundo y aviso de la sesión con nombre y franja)', () => {
        const w = new World(big, { zones: true, seed: 3 });
        const seen: SessionEvent[] = [];
        w.character.on((e) => seen.push(e));
        w.tick(DT);
        expect(w.currentZone?.id).toBe('azuero');
        // Al pueblo, a otra zona y con un instante de margen en el borde.
        w.player.pos = { x: 127, y: 131 };
        for (let i = 0; i < 30; i++) w.tick(DT);
        expect(w.currentZone?.id).toBe('azuero');
        for (let i = 0; i < 30; i++) w.tick(DT);
        expect(w.currentZone?.id).toBe('raspadura');
        w.player.pos = { x: 30, y: 60 };
        for (let i = 0; i < 60; i++) w.tick(DT);
        const z = seen.filter((e) => e.type === 'zoneEnter');
        expect(z.map((e) => (e.type === 'zoneEnter' ? e.zoneId : ''))).toEqual(['azuero', 'raspadura', 'sabanas']);
        expect(z[2]).toMatchObject({ name: 'Sabanas de Los Santos', levelMin: 1, levelMax: 10, safe: false });
    });
});
