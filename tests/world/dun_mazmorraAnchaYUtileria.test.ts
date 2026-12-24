// DUN-ANCHO-01 y DUN-OBST-01 (creador, 2026-12-09): pasillos y puertas de al menos tres baldosas,
// y utilería con semilla que nunca corta el camino entre escaleras, cofres y puertas.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { loadDungeon } from '../../src/data/dungeonSchema';
import { generateFloor, inWideSquare, MIN_PASSAGE_TILES, type DungeonFloor } from '../../src/world/dungeon';
import { blockKeepsLinked } from '../../src/world/dungeonDecor';

const def = loadDungeon(loadGameData());
const posToTile = (ts: number, x: number, y: number): { c: number; r: number } => ({
    c: Math.floor(x / ts),
    r: Math.floor(y / ts),
});
const floors: DungeonFloor[] = def.floors.map((_, i) => generateFloor(def, i));

describe('DUN-ANCHO-01: nada más estrecho que tres baldosas', () => {
    it('el pasillo generado mide tres baldosas', () => {
        expect(def.corridorWidth).toBe(3);
    });

    it('cada baldosa de suelo de cada piso cabe en un cuadrado 3×3 de suelo', () => {
        for (const f of floors) {
            const narrow: string[] = [];
            for (let r = 0; r < f.rows; r++)
                for (let c = 0; c < f.cols; c++)
                    if (f.cells[r * f.cols + c] && !inWideSquare(f.cells, f.cols, f.rows, c, r, MIN_PASSAGE_TILES))
                        narrow.push(`${c},${r}`);
            expect(narrow, `piso ${f.index + 1}: pasos estrechos`).toEqual([]);
        }
    });

    it('ninguna puerta cubre menos de tres baldosas', () => {
        for (const f of floors)
            for (const d of f.doors) {
                expect(d.cells.length, `piso ${f.index + 1}, ${d.id}`).toBeGreaterThanOrEqual(MIN_PASSAGE_TILES);
                expect(d.span, `piso ${f.index + 1}, ${d.id}`).toBeGreaterThanOrEqual(MIN_PASSAGE_TILES * f.tileSize - 1e-6);
            }
    });
});

describe('DUN-OBST-01: utilería que no corta el paso', () => {
    it('casi todos los pisos tienen utilería y las piezas son las de su tema', () => {
        const withDecor = floors.filter((f) => f.decor.length > 0).length;
        expect(withDecor).toBeGreaterThanOrEqual(floors.length * 0.9);
        for (const f of floors) {
            // CDX-MAZ (2026-12-24): cada tema con kit propio trae sus adornos.
            const own = def.decor.byTheme[def.floors[f.index]!.theme] ?? def.decor.pieces;
            const pieces = new Set(own.map((p) => p.piece));
            for (const d of f.decor) expect(pieces.has(d.piece) || d.piece === 'd_velas', d.piece).toBe(true);
        }
    });

    it('cada pieza está sobre suelo y es determinista', () => {
        for (const f of floors.slice(0, 12)) {
            for (const d of f.decor) expect(f.cells[d.r * f.cols + d.c], `piso ${f.index + 1} ${d.piece}`).toBe(1);
            expect(generateFloor(def, f.index).decor).toEqual(f.decor);
        }
    });

    it('cada piso sigue conectado: escaleras, llegadas, cofres, puertas y rompibles alcanzables', () => {
        for (const f of floors) {
            const blocked = new Uint8Array(f.cells.length);
            for (const d of f.decor) if (d.solid) blocked[d.r * f.cols + d.c] = 1;
            const free = (c: number, r: number): boolean =>
                c >= 0 && r >= 0 && c < f.cols && r < f.rows && f.cells[r * f.cols + c] === 1 && !blocked[r * f.cols + c];
            const start = posToTile(f.tileSize, f.upStairs.x, f.upStairs.y);
            const seen = new Uint8Array(f.cells.length);
            const queue = [start.r * f.cols + start.c];
            seen[queue[0]!] = 1;
            while (queue.length) {
                const i = queue.pop()!;
                const c = i % f.cols;
                const r = (i - c) / f.cols;
                for (const [dc, dr] of [
                    [1, 0],
                    [-1, 0],
                    [0, 1],
                    [0, -1],
                ] as const) {
                    const j = (r + dr) * f.cols + c + dc;
                    if (free(c + dc, r + dr) && !seen[j]) {
                        seen[j] = 1;
                        queue.push(j);
                    }
                }
            }
            // Lo que era alcanzable sin utilería lo sigue siendo con ella.
            const before = new Uint8Array(f.cells.length);
            const q2 = [start.r * f.cols + start.c];
            before[q2[0]!] = 1;
            while (q2.length) {
                const i = q2.pop()!;
                const c = i % f.cols;
                const r = (i - c) / f.cols;
                for (const [dc, dr] of [
                    [1, 0],
                    [-1, 0],
                    [0, 1],
                    [0, -1],
                ] as const) {
                    const j = (r + dr) * f.cols + c + dc;
                    const ok = c + dc >= 0 && r + dr >= 0 && c + dc < f.cols && r + dr < f.rows && f.cells[j] === 1;
                    if (ok && !before[j]) {
                        before[j] = 1;
                        q2.push(j);
                    }
                }
            }
            let lost = 0;
            for (let i = 0; i < f.cells.length; i++) if (before[i] && !blocked[i] && !seen[i]) lost++;
            expect(lost, `piso ${f.index + 1}: baldosas aisladas por la utilería`).toBe(0);
            const must = [
                f.upStairs,
                ...(f.downStairs ? [f.downStairs] : []),
                f.arrivalFromAbove,
                f.arrivalFromBelow,
                ...f.chests.map((c) => c.pos),
                ...f.breakables.map((b) => b.pos),
                ...f.doors.flatMap((d) => d.cells.map((c) => ({ x: (c.c + 0.5) * f.tileSize, y: (c.r + 0.5) * f.tileSize }))),
            ];
            for (const p of must) {
                const t = posToTile(f.tileSize, p.x, p.y);
                if (!before[t.r * f.cols + t.c]) continue;
                expect(blocked[t.r * f.cols + t.c], `piso ${f.index + 1}: utilería sobre ${t.c},${t.r}`).toBe(0);
                expect(seen[t.r * f.cols + t.c], `piso ${f.index + 1}: ${t.c},${t.r} inalcanzable`).toBe(1);
            }
        }
    });

    it('las piezas sólidas también son obstáculos del piso', () => {
        for (const f of floors.slice(0, 12))
            for (const d of f.decor.filter((x) => x.solid))
                expect(f.obstacles.some((o) => o.x === d.pos.x && o.y === d.pos.y)).toBe(true);
    });

    it('blockKeepsLinked: no bloquea una baldosa que es el único paso', () => {
        // Pasillo de una baldosa en horizontal: bloquear el centro lo corta.
        const row = new Set(['0,1', '1,1', '2,1']);
        expect(blockKeepsLinked((c, r) => row.has(`${c},${r}`), 1, 1)).toBe(false);
        // Junto a una pared en una sala abierta: se puede.
        const room = (c: number, r: number): boolean => r >= 1;
        expect(blockKeepsLinked(room, 1, 1)).toBe(true);
    });
});
