// CDX-MAZ-00 (creador, 2026-12-09): las escaleras altas de Codex se recorren peldaño a peldaño y el
// piso cambia al entrar en la penumbra del final.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { loadDungeon } from '../../src/data/dungeonSchema';
import { generateFloor } from '../../src/world/dungeon';
import { parseStaticGlb } from '../../src/render/staticModels';
import { tallStairWalk, walkAt, TALL_STAIR_DESIGNS } from '../../src/world/tallStairs';
import { readFileSync } from 'node:fs';

const def = loadDungeon(loadGameData());
const floors = def.floors.map((_, i) => generateFloor(def, i));

describe('CDX-MAZ-00: escaleras altas', () => {
    it('los diseños existen en mazmorra.glb', () => {
        const buf = readFileSync('assets/models/mazmorra.glb');
        const lib = parseStaticGlb(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
        for (const list of Object.values(TALL_STAIR_DESIGNS))
            for (const d of list) {
                expect(lib.has(d.node), d.node).toBe(true);
                expect(lib.has(d.backdrop), d.backdrop).toBe(true);
            }
    });

    it('caben en la gran mayoría de los pisos', () => {
        const up = floors.filter((f) => f.upStairs.tall).length;
        const down = floors.filter((f) => f.downStairs?.tall).length;
        expect(up).toBeGreaterThanOrEqual(80);
        expect(down).toBeGreaterThanOrEqual(75);
    });

    it('ocupan suelo libre y nada queda encima', () => {
        for (const f of floors) {
            const used = new Set<number>();
            for (const s of [f.upStairs, f.downStairs]) {
                const t = s?.tall;
                if (!t) continue;
                for (const k of t.cells) {
                    expect(
                        f.cells[k.r * f.cols + k.c],
                        `piso ${f.index + 1}: baldosa de escalera fuera del suelo`,
                    ).toBe(1);
                    expect(used.has(k.r * f.cols + k.c), `piso ${f.index + 1}: escaleras solapadas`).toBe(false);
                    used.add(k.r * f.cols + k.c);
                }
                expect(used.has(t.anchor.r * f.cols + t.anchor.c)).toBe(false);
            }
            const on = (p: { x: number; y: number }): boolean =>
                used.has(Math.floor(p.y / f.tileSize) * f.cols + Math.floor(p.x / f.tileSize));
            const things = [
                f.arrivalFromAbove,
                f.arrivalFromBelow,
                ...f.chests.map((c) => c.pos),
                ...f.breakables.map((b) => b.pos),
                ...f.spawns.map((s) => s.pos),
                ...f.ambushes.flatMap((a) => a.spawns.map((s) => s.pos)),
            ];
            for (const p of things)
                expect(on(p), `piso ${f.index + 1}: algo sobre la escalera en (${p.x}, ${p.y})`).toBe(false);
            for (const d of f.decor)
                expect(used.has(d.r * f.cols + d.c), `piso ${f.index + 1}: adorno sobre la escalera`).toBe(false);
        }
    });

    it('el recorrido sale de la entrada, sube o baja 0.18 m por peldaño y la penumbra cae sobre la escalera', () => {
        for (const f of floors)
            for (const s of [f.upStairs, f.downStairs]) {
                const t = s?.tall;
                if (!t) continue;
                const pts = tallStairWalk(t, f.tileSize);
                expect(pts[0]!.x).toBeCloseTo(s!.x);
                expect(pts[0]!.y).toBeCloseTo(s!.y);
                const sign = t.kind === 'up' ? 1 : -1;
                for (let i = 1; i < pts.length; i++)
                    expect(sign * (pts[i]!.h - pts[i - 1]!.h)).toBeGreaterThanOrEqual(0);
                expect(Math.abs(pts[pts.length - 1]!.h)).toBeGreaterThan(2.5);
                const dark = walkAt(pts, t.design.darkFrom);
                const cell = { c: Math.floor(dark.x / f.tileSize), r: Math.floor(dark.y / f.tileSize) };
                expect(
                    t.cells.some((k) => k.c === cell.c && k.r === cell.r),
                    `piso ${f.index + 1}: penumbra fuera`,
                ).toBe(true);
            }
    });
});
