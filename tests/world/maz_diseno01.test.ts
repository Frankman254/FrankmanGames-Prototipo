import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { ARENA_SHAPES, loadDungeons } from '../../src/data/dungeonSchema';
import { Rng } from '../../src/core/rng';
import { floodDistances, generateFloor, type DungeonFloor } from '../../src/world/dungeon';
import { insideCut, wallOutline } from '../../src/world/dungeonContour';
import { floorArt } from '../../src/world/dungeonFloorArt';
import { arenaMask, roomMask, shapesFor } from '../../src/world/dungeonShapes';
import { fogDistance } from '../../src/render/dungeonFog';
import { wallSlots } from '../../src/render/dungeonWalls';

const data = loadGameData();
const dungeons = loadDungeons(data);
/** Una muestra de pisos: todas las arenas y unos cuantos corrientes de la cripta. */
const arenas: DungeonFloor[] = [];
const plain: DungeonFloor[] = [];
for (const def of Object.values(dungeons))
    def.floors.forEach((f, i) => {
        if (f.arena) arenas.push(generateFloor(def, i));
        else if (i % 9 === 4) plain.push(generateFloor(def, i));
    });
const name = (f: DungeonFloor): string => `${f.def.guardian?.archetype ?? 'piso'} ${f.index + 1}`;

/** Trozos de suelo unidos (en cruz) de una planta. */
function islands(m: Uint8Array, w: number): number {
    const seen = new Set<number>();
    let n = 0;
    m.forEach((on, start) => {
        if (!on || seen.has(start)) return;
        n++;
        const stack = [start];
        seen.add(start);
        while (stack.length) {
            const i = stack.pop()!;
            const c = i % w;
            for (const j of [c > 0 ? i - 1 : -1, c < w - 1 ? i + 1 : -1, i - w, i + w])
                if (j >= 0 && j < m.length && m[j] && !seen.has(j)) {
                    seen.add(j);
                    stack.push(j);
                }
        }
    });
    return n;
}

describe('MAZ-DISENO-01 formas de las salas', () => {
    it('toda sala y toda arena es un solo espacio con el centro libre', () => {
        const rng = new Rng(11);
        for (const [w, h] of [
            [6, 6],
            [7, 9],
            [9, 9],
            [12, 8],
            [13, 13],
        ] as const)
            for (const natural of [false, true])
                for (const shape of shapesFor(w, h, natural, false)) {
                    const m = roomMask(shape, w, h, rng);
                    expect(islands(m, w), `${shape} ${w}×${h}`).toBe(1);
                }
        for (const shape of ARENA_SHAPES)
            for (const [w, h] of [
                [15, 15],
                [19, 19],
                [13, 21],
            ] as const) {
                const m = arenaMask(shape, w, h, rng);
                expect(islands(m, w), `${shape} ${w}×${h}`).toBe(1);
                expect(m[Math.floor(h / 2) * w + Math.floor(w / 2)], shape).toBe(1);
            }
    });
});

describe('MAZ-DISENO-01 arenas de los jefes', () => {
    it('cada jefe pelea en su propia arena: ninguna repite forma, tamaño y dibujo', () => {
        expect(arenas.length).toBeGreaterThan(10);
        const looks = arenas.map((f) => {
            const a = f.def.arena!;
            return `${a.shape} ${a.w}×${a.h} ${a.motif} ${JSON.stringify(a.colors ?? [])}`;
        });
        // Los pisos hondos repiten la arena de su franja si repiten guardián.
        const byBoss = new Map(arenas.map((f, i) => [f.def.guardian?.archetype, looks[i]!]));
        expect(new Set(byBoss.values()).size).toBe(byBoss.size);
    });

    it('el guardián espera en el centro y se llega andando', () => {
        for (const f of arenas) {
            const boss = f.spawns.find((s) => s.guardian);
            expect(boss, name(f)).toBeDefined();
            const room = f.rooms[f.exitRoom]!;
            const mid = { x: (room.x0 + room.w / 2) * f.tileSize, y: (room.y0 + room.h / 2) * f.tileSize };
            expect(Math.hypot(boss!.pos.x - mid.x, boss!.pos.y - mid.y), name(f)).toBeLessThan(2 * f.tileSize);
            const at = (p: { x: number; y: number }): { c: number; r: number } => ({
                c: Math.floor(p.x / f.tileSize),
                r: Math.floor(p.y / f.tileSize),
            });
            const from = at(f.arrivalFromAbove);
            const to = at(boss!.pos);
            const dist = floodDistances(f.cells, f.cols, f.rows, from.c, from.r);
            expect(dist[to.r * f.cols + to.c], name(f)).toBeGreaterThan(0);
        }
    });

    it('la bajada queda al fondo, no bajo los pies del jefe', () => {
        for (const f of arenas) {
            if (!f.downStairs) continue;
            const boss = f.spawns.find((s) => s.guardian)!;
            const d = Math.hypot(boss.pos.x - f.downStairs.x, boss.pos.y - f.downStairs.y);
            expect(d, name(f)).toBeGreaterThan(3 * f.tileSize);
        }
    });

    it('el tamaño del guardián pasa de los datos a su sitio en el piso', () => {
        const big = arenas.filter((f) => (f.def.guardian?.size ?? 1) > 1);
        expect(big.length).toBeGreaterThan(0);
        for (const f of big) expect(f.spawns.find((s) => s.guardian)?.size, name(f)).toBe(f.def.guardian!.size);
    });
});

describe('MAZ-DISENO-01 muros curvos', () => {
    it('una sala cuadrada redondea sus cuatro rincones y sigue cerrada', () => {
        const cols = 10;
        const cells = new Uint8Array(cols * cols);
        for (let r = 2; r < 8; r++) for (let c = 2; c < 8; c++) cells[r * cols + c] = 1;
        const o = wallOutline({ cells, cols, rows: cols, tileSize: 2, pins: [], keep: [] });
        expect(o.cuts.map((k) => [k.kind, k.round])).toEqual(Array(4).fill(['rincon', true]));
        expect(o.square).toHaveLength(0);
        // El muro mide lo mismo que cuatro lados sin sus esquinas; cada arco se parte en trozos.
        const cut = o.cuts[0]!.du;
        const straight = o.runs.reduce((n, r) => n + Math.hypot(r.b.x - r.a.x, r.b.y - r.a.y), 0);
        expect(straight).toBeCloseTo(4 * (12 - 2 * cut));
        const slots = wallSlots(o, 2);
        expect(slots.filter((s) => s.bend).length).toBeGreaterThanOrEqual(4);
        // Todos los tramos rectos miran al centro de la sala.
        for (const s of slots) if (!s.bend) expect(s.dx * (10 - s.x) + s.dz * (10 - s.z)).toBeGreaterThan(0);
    });

    it('un objeto en el rincón no queda dentro de la roca', () => {
        const cols = 10;
        const cells = new Uint8Array(cols * cols);
        for (let r = 2; r < 8; r++) for (let c = 2; c < 8; c++) cells[r * cols + c] = 1;
        const item = { x: 5, y: 5 };
        const o = wallOutline({ cells, cols, rows: cols, tileSize: 2, pins: [], keep: [item] });
        for (const k of o.cuts) expect(insideCut(k, item.x, item.y)).toBe(false);
    });

    it('ningún monstruo, cofre ni escalera queda dentro de un rincón relleno', () => {
        for (const f of [...arenas, ...plain]) {
            const rincones = (f.outline?.cuts ?? []).filter((k) => k.kind === 'rincon');
            const things = [
                ...f.spawns.map((s) => s.pos),
                ...f.chests.map((c) => c.pos),
                f.arrivalFromAbove,
                f.arrivalFromBelow,
            ];
            for (const k of rincones)
                for (const p of things) expect(insideCut(k, p.x, p.y), `${name(f)} ${p.x},${p.y}`).toBe(false);
        }
    });

    it('la mayoría de las esquinas de un piso corriente son curvas o diagonales', () => {
        for (const f of plain) {
            if (!f.outline) continue;
            expect(f.outline.cuts.length, name(f)).toBeGreaterThan(f.outline.square.length);
        }
    });
});

describe('MAZ-DISENO-01 neblina', () => {
    it('no toca el suelo y está del todo cerrada lejos de él', () => {
        const cols = 8;
        const cells = new Uint8Array(cols * cols);
        for (let r = 2; r < 5; r++) for (let c = 2; c < 5; c++) cells[r * cols + c] = 1;
        const { data: d, width, height } = fogDistance({ cells, cols, rows: cols, tileSize: 2 });
        const pad = (width - cols * (d.filter((v) => v === 0).length ** 0.5 / 3)) / 2;
        const sub = d.filter((v) => v === 0).length ** 0.5 / 3;
        const at = (c: number, r: number): number => d[Math.floor(pad + r * sub) * width + Math.floor(pad + c * sub)]!;
        expect(at(3.5, 3.5)).toBe(0);
        expect(at(7.5, 7.5)).toBe(255);
        expect(d[0]).toBe(255);
        expect(d[width * height - 1]).toBe(255);
    });
});

describe('MAZ-DISENO-01 dibujo del suelo', () => {
    it('es siempre el mismo para el mismo piso, y distinto entre jefes', () => {
        const none = (): boolean => false;
        const once = arenas.slice(0, 6).map((f) => floorArt(f, none).vertices);
        const again = arenas.slice(0, 6).map((f) => floorArt(f, none).vertices);
        expect(once).toEqual(again);
        expect(new Set(once.map((v) => v.length)).size).toBeGreaterThan(3);
        for (const v of once) expect(v.length).toBeGreaterThan(0);
    });

    it('no pinta sobre el hueco de una escalera', () => {
        for (const f of arenas.slice(0, 8)) {
            const room = f.rooms[f.exitRoom]!;
            const hole = { c: room.x0 + Math.floor(room.w / 2) + 2, r: room.y0 + Math.floor(room.h / 2) };
            const { vertices } = floorArt(f, (c, r) => c === hole.c && r === hole.r);
            for (let i = 0; i < vertices.length; i += 9) {
                const x = (vertices[i]! + vertices[i + 3]! + vertices[i + 6]!) / 3 / f.tileSize;
                const y = (vertices[i + 1]! + vertices[i + 4]! + vertices[i + 7]!) / 3 / f.tileSize;
                expect(Math.floor(x) === hole.c && Math.floor(y) === hole.r, name(f)).toBe(false);
            }
        }
    });
});
