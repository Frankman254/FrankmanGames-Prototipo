import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { loadWorldData } from '../../src/data/worldData';
import { pathEdgeDistance } from '../../src/sim/paths';
import { Rng } from '../../src/core/rng';
import type { Vec2 } from '../../src/core/vec2';
import { World } from '../../src/sim/world';
import { ZoneMap, ZonePopulation } from '../../src/sim/zones';
import { buildOverworld, withOverworldZone } from '../../src/world/overworld';
import { generatePage } from '../../src/world/pages';

// LOBO-01 (creador, 2026-12-20, pregunta 13): «Aleja al lobo alfa del camino principal. Los
// caminos entre misiones deben ser seguros para el nivel previsto». Los monstruos de zona nacen
// a 15 m o más del borde de cualquier camino; el lobo alfa, a 40 m o más.
const ow = buildOverworld(loadWorldData());
const big = withOverworldZone(loadGameData(), ow);
const paths = big.zone.paths!;
const clear = big.zones.pathClearance;
// Páginas en el acto, como el medidor de la rebanada.
ow.stream.setSource({ request: (px, pz) => ow.stream.deliver(generatePage(ow.stream.ctx, px, pz), 0) });
let current: World | null = null;
ow.stream.listen({
    name: 'lobo01',
    ready: (p) => current?.population?.pageReady(p.x0, p.z0, p.size),
    released: (p) => current?.population?.pageReleased(p.x0, p.z0, p.size),
});

/** Puntos cada ~100 m de los caminos de la rebanada (los de más de 2 m de ancho, no los accesos a casas). */
const route = paths
    .filter((p) => p.width >= 2.4 && p.width < 6)
    .flatMap((p) =>
        p.points.slice(1).flatMap((b, i) => {
            const a = p.points[i]!;
            const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 100));
            return Array.from({ length: n }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }));
        }),
    )
    .filter((p) => Math.abs(p.x) < 900 && p.y > -400 && p.y < 520);

let walkedOnce: ReturnType<typeof zoneEnemies> | null = null;
const walked = (): ReturnType<typeof zoneEnemies> => (walkedOnce ??= zoneEnemies(7));

/** Monstruos de zona que nacen a lo largo de los caminos, con las páginas cargadas a su paso. */
function zoneEnemies(seed: number) {
    const w = new World(big, { zones: true, seed });
    current = w;
    const pop = w.population!;
    for (const p of ow.stream.activePages) pop.pageReady(p.x0, p.z0, p.size);
    const seen = new Map<number, { arch: string; zone: string | null; d: number; sight: number }>();
    for (const at of route) {
        ow.stream.ensure(at.x - 4, at.y - 4, at.x + 4, at.y + 4);
        w.player.pos = { ...at };
        ow.stream.update(at.x, at.y);
        pop.populate();
        for (const e of w.enemies.list)
            if (e.zoneId !== null && !seen.has(e.id))
                seen.set(e.id, { arch: e.def.id, zone: e.zoneId, d: pathEdgeDistance(paths, e.pos.x, e.pos.y), sight: e.def.sightRange });
    }
    current = null;
    w.dispose();
    return [...seen.values()];
}

/**
 * Mapa de prueba: una zona de 200 × 200 m con un camino recto por y = 100 (3 m de ancho) y una
 * tabla con mucho lobo alfa. `withPaths` false = sin despeje (como antes de LOBO-01).
 */
function synthetic(withPaths: boolean, seed: number): Array<{ arch: string; d: number }> {
    const base = big.zones.zones.find((z) => z.id === 'azuero')!;
    const zone = {
        ...base,
        id: 'prueba',
        density: 60,
        areas: [{ type: 'rect' as const, x0: 0, y0: 0, x1: 200, y1: 200 }],
        spawns: [
            { archetype: 'melee', weight: 5, levelBonus: 0, time: 'any' as const },
            { archetype: 'alpha_wolf', weight: 3, levelBonus: 1, time: 'any' as const, pathClearance: 40 },
        ],
    };
    const def = { ...big.zones, zones: [zone] };
    const edge = (p: Vec2): number => Math.abs(p.y - 100) - 1.5;
    const out: Array<{ arch: string; d: number }> = [];
    const pop = new ZonePopulation(
        new ZoneMap(def),
        {
            rng: new Rng(seed),
            walkable: () => true,
            ...(withPaths ? { pathDistance: edge } : {}),
            playerPos: () => ({ x: -1000, y: -1000 }),
            spawn: (archetype, pos) => out.push({ arch: archetype, d: edge(pos) }),
            isAlive: () => true,
            isEngaged: () => false,
            wake: () => {},
            despawn: () => {},
            isNight: () => false,
        },
        200,
        200,
    );
    pop.populate();
    return out;
}

describe('LOBO-01: caminos seguros', () => {
    it('mapa de prueba: nadie nace a menos de 15 m del camino y el lobo alfa, a 40 m o más', () => {
        for (const seed of [1, 2, 3]) {
            const list = synthetic(true, seed);
            expect(list.length).toBeGreaterThan(40);
            expect(list.filter((e) => e.d < 15)).toEqual([]);
            const wolves = list.filter((e) => e.arch === 'alpha_wolf');
            expect(wolves.length).toBeGreaterThan(0);
            for (const e of wolves) expect(e.d).toBeGreaterThanOrEqual(40);
        }
        // Sin el despeje (antes de LOBO-01) sí nacían junto al camino, lobos incluidos.
        const before = synthetic(false, 1);
        expect(before.filter((e) => e.d < 15).length).toBeGreaterThan(0);
        expect(before.filter((e) => e.arch === 'alpha_wolf' && e.d < 40).length).toBeGreaterThan(0);
    });

    it('los datos piden despeje: 15 m para todos, 40 m para el lobo alfa', () => {
        expect(clear).toBe(15);
        for (const z of big.zones.zones)
            for (const s of z.spawns) if (s.archetype === 'alpha_wolf') expect(s.pathClearance).toBe(40);
    });

    it('caminos de la rebanada: ningún monstruo de zona nace a la vista de quien va por ellos', () => {
        const list = walked();
        expect(list.length).toBeGreaterThan(100);
        expect(list.filter((e) => e.d < clear)).toEqual([]);
        // Quien camina por el borde no entra en su vista.
        for (const e of list) expect(e.d).toBeGreaterThan(e.sight);
    });

    it('caminos de la rebanada: los lobos alfa que salen, a 40 m o más', () => {
        for (const e of walked().filter((x) => x.arch === 'alpha_wolf')) expect(e.d).toBeGreaterThanOrEqual(40);
    });
});
