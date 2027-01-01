// MAPA-SITIOS-01: hitos, cofres con guardia y cofres escondidos de las zonas de Herrera.
import { describe, expect, it, vi } from 'vitest';
import type { GameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { SiteLog } from '../../src/rpg/siteLog';
import { Rng } from '../../src/core/rng';
import { Pathfinder } from '../../src/sim/pathfinder';
import { World } from '../../src/sim/world';
import { ZoneMap } from '../../src/sim/zones';
import { gameData, overworld, withOverworldGameData } from '../fixtures/overworld';

const sites = gameData().sites!;
const zones = new ZoneMap(gameData().zones);
const MIN = 60_000;

function setup(siteId: string, chestIndex = 0, at?: { x: number; y: number }) {
    const site = sites.sites.find((s) => s.id === siteId)!;
    const chest = site.chests[chestIndex]!;
    const start = at ?? { x: chest.x, y: chest.y };
    overworld().stream.ensure(chest.x - 100, chest.y - 100, chest.x + 100, chest.y + 100);
    const base = withOverworldGameData();
    const data: GameData = { ...base, zone: { ...base.zone, playerStart: start } };
    const ch = Character.create(data.rpg, Object.keys(data.rpg.classes)[0]!, 'Prueba', new Rng(4));
    const w = new World(data, { seed: 9, zones: true, character: ch });
    let now = 1_000 * MIN;
    w.wallClock = () => now;
    // Sólo interesan los guardias: la población de la zona no estorba.
    const messages: string[] = [];
    ch.on((e) => {
        if (e.type === 'message') messages.push(e.text);
    });
    const run = (seconds: number): void => {
        for (let t = 0; t < seconds; t += 0.05) {
            w.player.health = w.player.maxHealth;
            w.tick(0.05);
        }
    };
    const kill = (): void => {
        for (const id of [...w.sites!.guardsOf(chest.id)]) w.removeEnemy(id);
    };
    return { w, ch, site, chest, messages, run, kill, wait: (min: number) => (now += min * MIN) };
}

describe('MAPA-SITIOS-01 · dónde están', () => {
    it('cada zona con sitio tiene un hito, un cofre con guardia y uno escondido', () => {
        expect(sites.sites.map((s) => s.zone).sort()).toEqual([
            'canajagua',
            'cane_pese',
            'macanas',
            'ocua',
            'parrita',
            'sabanas_gallotes',
            'sarigua',
        ]);
        for (const s of sites.sites) {
            expect(
                s.chests.filter((c) => c.guards.length > 0),
                s.id,
            ).toHaveLength(1);
            expect(
                s.chests.filter((c) => c.secret),
                s.id,
            ).toHaveLength(1);
            expect(zones.zoneAt(s)?.id, s.id).toBe(s.zone);
            for (const c of s.chests) expect(zones.zoneAt(c)?.id, c.id).toBe(c.zone ?? s.zone);
        }
    });

    it('al hito y a los dos cofres se llega a pie desde el camino', { timeout: 60_000 }, () => {
        const ow = overworld();
        for (const s of sites.sites) {
            ow.stream.ensure(s.x - 130, s.y - 130, s.x + 130, s.y + 130);
            const finder = new Pathfinder(ow.grid);
            const road = ow.def.paths.find((p) => {
                const end = p.points[p.points.length - 1]!;
                return Math.hypot(end.x - s.x, end.y - s.y) < 14;
            });
            expect(road, `camino a ${s.id}`).toBeDefined();
            const from = road!.points[road!.points.length - 1]!;
            for (let i = 1; i < road!.points.length; i++) {
                const path = finder.findPath(road!.points[i - 1]!, road!.points[i]!);
                const last = path[path.length - 1];
                expect(
                    last && Math.hypot(last.x - road!.points[i]!.x, last.y - road!.points[i]!.y),
                    `${s.id} tramo ${i}`,
                ).toBeLessThan(2);
            }
            for (const c of s.chests) {
                const path = finder.findPath(from, c);
                const last = path[path.length - 1];
                expect(last && Math.hypot(last.x - c.x, last.y - c.y), c.id).toBeLessThan(sites.rules.openRange);
            }
        }
    });

    it('la guardia queda lejos de los caminos: pasar por el camino no la despierta', () => {
        for (const s of sites.sites)
            for (const c of s.chests.filter((q) => q.guards.length > 0))
                for (const p of overworld().def.paths)
                    for (let i = 1; i < p.points.length; i++) {
                        const a = p.points[i - 1]!;
                        const b = p.points[i]!;
                        const len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
                        const t = Math.max(
                            0,
                            Math.min(1, ((c.x - a.x) * (b.x - a.x) + (c.y - a.y) * (b.y - a.y)) / len2),
                        );
                        const d = Math.hypot(a.x + t * (b.x - a.x) - c.x, a.y + t * (b.y - a.y) - c.y);
                        const sight = Math.max(...c.guards.map((g) => gameData().enemies.archetypes[g]!.sightRange));
                        expect(d, c.id).toBeGreaterThan(sight + sites.rules.guardRadius);
                    }
    });
});

describe('MAPA-SITIOS-01 · guardia y cofre', () => {
    it('la guardia sale con niveles de su zona, y con ella viva el cofre no se abre y todos atacan', () => {
        const { w, chest, site, run, messages, ch } = setup('trapiche_viejo');
        run(0.2);
        const ids = w.sites!.guardsOf(chest.id);
        expect(ids).toHaveLength(chest.guards.length);
        const zone = zones.get(site.zone)!;
        for (const id of ids) {
            const e = w.enemies.get(id)!;
            expect(e.level).toBeGreaterThanOrEqual(zone.levelMin);
            expect(e.level).toBeLessThanOrEqual(zone.levelMax + 2);
        }
        w.commandSiteChest(chest.id);
        run(0.2);
        expect(messages).toContain('Cofre del capataz: primero derrota a su guardia');
        expect(ch.sites.opened.size).toBe(0);
        expect(ids.every((id) => w.enemies.get(id)!.state !== 'idle')).toBe(true);
    });

    it.each(sites.sites.map((s) => s.id))('%s: sale su guardia con niveles de la zona y al caer se abre', (id) => {
        const { w, chest, site, run, kill, ch } = setup(id);
        run(0.1);
        const ids = w.sites!.guardsOf(chest.id);
        expect(ids.map((g) => w.enemies.get(g)!.def.id)).toEqual(chest.guards);
        const zone = zones.get(chest.zone ?? site.zone)!;
        for (const g of ids) {
            expect(w.enemies.get(g)!.level).toBeGreaterThanOrEqual(zone.levelMin);
            expect(w.enemies.get(g)!.level).toBeLessThanOrEqual(zone.levelMax + 2);
        }
        kill();
        run(0.1);
        w.commandSiteChest(chest.id);
        run(0.2);
        expect(ch.sites.opened.has(chest.id)).toBe(true);
    });

    it('sin guardia se abre, suelta oro y objetos, da la pista y se llena a los 30 minutos', () => {
        const { w, chest, run, kill, messages, ch, wait } = setup('trapiche_viejo');
        run(0.1);
        kill();
        run(0.1);
        const before = w.loot.length;
        w.commandSiteChest(chest.id);
        w.tick(0.05);
        expect(w.loot.length - before).toBe(1 + chest.rolls);
        expect(messages).toContain(chest.clue);
        const n = w.loot.length;
        w.commandSiteChest(chest.id);
        w.tick(0.05);
        expect(w.loot.length).toBeLessThanOrEqual(n);
        expect(messages.at(-1)).toBe('Cofre del capataz: se llena en 30 min');
        wait(31);
        expect(ch.sites.waitMs(chest, sites.rules.refillMinutes, w.wallClock())).toBe(0);
    });

    it('la guardia vuelve sólo cuando nadie está cerca y ha pasado su tiempo', () => {
        const { w, chest, run, kill } = setup('trapiche_viejo');
        run(0.1);
        kill();
        run(0.1);
        const sitesOf = w.sites!;
        for (let i = 0; i < sites.rules.respawnSeconds + 5; i++) sitesOf.tick(1);
        expect(sitesOf.guardsLeft(chest.id), 'con el jugador al lado no reaparece').toBe(0);
        w.player.pos = { x: chest.x + 50, y: chest.y };
        for (let i = 0; i < sites.rules.respawnSeconds + 5; i++) sitesOf.tick(1);
        expect(sitesOf.guardsOf(chest.id)).toHaveLength(chest.guards.length);
    });

    it('irse lejos en plena pelea retira a la guardia y al volver está entera', () => {
        const { w, chest, run } = setup('trapiche_viejo');
        run(0.1);
        w.commandSiteChest(chest.id);
        run(0.2);
        const old = [...w.sites!.guardsOf(chest.id)];
        const shared = w.data.zone.shared!;
        const active = shared.isActive.bind(shared);
        const spy = vi.spyOn(shared, 'isActive').mockReturnValue(false);
        w.sites!.tick(0.05);
        expect(w.sites!.guardsOf(chest.id)).toHaveLength(0);
        expect(old.every((id) => w.enemies.get(id) === undefined)).toBe(true);
        spy.mockImplementation(active);
        w.sites!.tick(0.05);
        expect(w.sites!.guardsOf(chest.id)).toHaveLength(chest.guards.length);
        spy.mockRestore();
    });

    it('entrar y salir de un interior no devuelve la guardia antes de tiempo', () => {
        const { w, chest, run, kill } = setup('trapiche_viejo');
        run(0.1);
        kill();
        run(0.1);
        w.elapseAway(60);
        expect(w.sites!.guardsLeft(chest.id)).toBe(0);
        w.elapseAway(sites.rules.respawnSeconds);
        w.tick(0.05);
        expect(w.sites!.guardsLeft(chest.id)).toBe(chest.guards.length);
    });

    it('el cofre escondido se abre una sola vez y cuenta su historia', () => {
        const { w, chest, messages, wait } = setup('plaza_danza', 1);
        w.commandSiteChest(chest.id);
        w.tick(0.05);
        expect(messages).toContain(chest.text);
        wait(100_000);
        w.commandSiteChest(chest.id);
        w.tick(0.05);
        expect(messages.at(-1)).toBe('Baúl manchado de tinta: ya está vacío');
    });

    it('otra orden cancela la de abrir', () => {
        const { w, chest, ch, run, kill } = setup('trapiche_viejo');
        w.player.pos = { x: chest.x + 8, y: chest.y + 3 };
        run(0.1);
        kill();
        run(0.1);
        w.commandSiteChest(chest.id);
        w.commandMove({ x: chest.x + 14, y: chest.y + 6 });
        run(2);
        expect(ch.sites.opened.size).toBe(0);
    });
});

describe('MAPA-SITIOS-01 · lo que recuerda el personaje', () => {
    it('acercarse descubre el hito una vez y se guarda con los cofres', () => {
        const site = sites.sites.find((s) => s.id === 'arpia_macanas')!;
        const { w, ch, run, messages } = setup(site.id, 0, { x: site.x, y: site.y - 10 });
        run(1.2);
        expect(messages.filter((m) => m === `Descubres: ${site.name}`)).toHaveLength(1);
        ch.sites.opened.set('arpia_guardia', 123);
        const save = JSON.parse(JSON.stringify(ch.toSave(new Date(0))));
        const back = Character.fromSave(w.content, save, new Rng(1));
        expect([...back.sites.seen]).toEqual([site.id]);
        expect(back.sites.opened.get('arpia_guardia')).toBe(123);
    });

    it('un guardado viejo o roto empieza sin sitios, y un reloj atrasado no cierra el cofre', () => {
        expect(new SiteLog(undefined).toSave()).toBeNull();
        expect(new SiteLog({ seen: 3, opened: { a: 'x' } } as never).toSave()).toBeNull();
        const log = new SiteLog({ opened: { a: 5000 } });
        expect(log.waitMs({ id: 'a', secret: false }, 30, 4000)).toBe(0);
        expect(log.waitMs({ id: 'a', secret: true }, 30, 4000)).toBe(Infinity);
    });
});
