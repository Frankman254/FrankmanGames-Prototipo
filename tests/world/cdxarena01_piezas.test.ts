import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { loadDungeon } from '../../src/data/dungeonSchema';
import { generateFloor } from '../../src/world/dungeon';
import { NavGrid } from '../../src/sim/navGrid';

const def = loadDungeon(loadGameData());
const floors = def.floors.flatMap((f, i) => (f.arena?.scenery ? [[i + 1, f.guardian!.archetype] as const] : []));

describe('CDX-ARENA-01: las piezas de las salas de jefe no estorban', () => {
    it('hay nueve jefes con pieza propia', () => {
        expect(new Set(floors.map(([, boss]) => boss))).toEqual(
            new Set([
                'chame_grandcrab',
                'boquete_foreman',
                'la_espeja',
                'baru_elder',
                'darien_harpy',
                'bocas_captain',
                'perlas_shark',
                'fortuna_titan',
                'ancon_driver',
            ]),
        );
    });

    it.each(floors)('piso %i (%s)', (n) => {
        const f = generateFloor(def, n - 1);
        const boss = f.spawns.find((s) => s.guardian)!.pos;
        const solid = f.scenery!.filter((p) => p.solid);
        expect(solid).toHaveLength(1);
        for (const p of f.scenery!) expect(existsSync(`assets/models/${p.model}.glb`), p.model).toBe(true);
        const box = f.obstacles[f.obstacles.length - 1]!;
        const inside = (p: { x: number; y: number }, pad: number): boolean =>
            Math.abs(p.x - box.x) < box.w / 2 + pad && Math.abs(p.y - box.y) < box.d / 2 + pad;
        // Apoyada entera en suelo de la sala, lejos del jefe, de las puertas y de las escaleras.
        const ts = f.tileSize;
        const rock: string[] = [];
        for (let y = box.y - box.d / 2; y <= box.y + box.d / 2; y += 0.25)
            for (let x = box.x - box.w / 2; x <= box.x + box.w / 2; x += 0.25)
                if (!f.cells[Math.floor(y / ts) * f.cols + Math.floor(x / ts)]) rock.push(`${x},${y}`);
        expect(rock).toEqual([]);
        expect(inside(boss, 5)).toBe(false);
        // Al fondo y de frente: la cámara mira hacia +x/+y, y en la pared de acá sólo se vería la espalda.
        expect([180, 270]).toContain(Math.round((solid[0]!.rotation * 180) / Math.PI));
        // Ni dentro de una escalera, una columna u otro mueble de la sala.
        const cruces = f.obstacles
            .slice(0, -1)
            .filter((o) => Math.abs(o.x - box.x) < (o.w + box.w) / 2 && Math.abs(o.y - box.y) < (o.d + box.d) / 2);
        expect(cruces).toEqual([]);
        for (const s of [f.upStairs, f.downStairs]) if (s) expect(inside(s, 1.5)).toBe(false);
        for (const d of f.doors) expect(inside(d, 3)).toBe(false);
        for (const c of f.chests) expect(inside(c.pos, 0.5)).toBe(false);
        const ends = [f.arrivalFromAbove, f.arrivalFromBelow];
        for (const e of ends) expect(inside(e, 0.5)).toBe(false);
        // Se sigue alcanzando todo el suelo, menos el rincón que queda entre la pieza y el muro.
        const grid = (obstacles: typeof f.obstacles): NavGrid =>
            NavGrid.fromObstacles(f.width, f.depth, 0.5, obstacles, 0.4);
        const open = grid(f.obstacles);
        const before = grid(f.obstacles.slice(0, -1));
        const reach = (g: NavGrid): Set<number> => {
            const key = (c: number, r: number): number => r * 10000 + c;
            const seen = new Set<number>();
            const todo = [[Math.floor(boss.x / 0.5), Math.floor(boss.y / 0.5)]];
            while (todo.length) {
                const [c, r] = todo.pop()! as [number, number];
                if (seen.has(key(c, r)) || !g.walkable({ x: (c + 0.5) / 2, y: (r + 0.5) / 2 })) continue;
                seen.add(key(c, r));
                todo.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]);
            }
            return seen;
        };
        const now = reach(open);
        const lost = [...reach(before)].filter(
            (k) => !now.has(k) && !inside({ x: ((k % 10000) + 0.5) / 2, y: (Math.floor(k / 10000) + 0.5) / 2 }, 1.5),
        );
        expect(lost).toEqual([]);
    });
});
