// ISLA-01 y ISLA-02 (creador, 2026-12-07): «evitar poner el faro o estructuras en pendientes»,
// «árboles muy pegados a estructuras» y los rectángulos del horizonte.
import { describe, expect, it } from 'vitest';
import { worldStructures } from '../../src/data/worldData';
import { ambientStructures, isUpright, placedGround } from '../../src/world/ambient';
import { INSTANCE_STRIDE } from '../../src/world/pages';
import { HeightField } from '../../src/world/terrain';
import { overworld, worldData } from '../fixtures/overworld';

const wd = worldData();
const ow = overworld();
const structures = worldStructures(wd.terrain, wd.vegetation).filter((s) => s.seat !== 'afloat');
/** Iguanera: círculo de 210 m alrededor del centro de la isla (ver work/claude-isla01/PLAN_IGUANERA.md). */
const iguanera = structures.filter((s) => Math.hypot(s.x - 722.65, s.y - 234.35) <= 210);
const blocking = Object.entries(wd.vegetation.kinds)
    .filter(([, k]) => k.shape !== 'grass' && k.shape !== 'flower')
    .map(([id, k]) => ({ id, tree: k.shape === 'tree' }));

describe('ISLA-01: estructuras en llano y sin árboles encima', () => {
    it('el faro de Iguanera es una estructura con plataforma', () => {
        const faro = ambientStructures(wd.ambient).find((a) => a.model === 'faro_iguanera');
        expect(faro).toBeDefined();
        const s = structures.find((x) => x.kind === 'ambient' && x.model === 'faro_iguanera');
        expect(s?.seat).toBe('pad');
    });

    it('la isla tiene sus estructuras de siempre', () => {
        const ids = iguanera.map((s) => s.id);
        expect(ids).toContain('stone:iguanera');
        expect(ids).toContain('faro_iguanera@877.5,256');
        expect(ids.length).toBeGreaterThanOrEqual(10);
    });

    it('ninguna estructura de Iguanera queda en pendiente: el suelo dibujado bajo su huella es llano', () => {
        const bad: string[] = [];
        for (const s of iguanera) {
            ow.stream.ensure(s.x - s.w / 2 - 1, s.y - s.d / 2 - 1, s.x + s.w / 2 + 1, s.y + s.d / 2 + 1);
            let lo = Infinity;
            let hi = -Infinity;
            for (let i = 0; i <= 4; i++)
                for (let k = 0; k <= 4; k++) {
                    const h = ow.heights.sample(s.x + (i / 4 - 0.5) * s.w, s.y + (k / 4 - 0.5) * s.d);
                    lo = Math.min(lo, h);
                    hi = Math.max(hi, h);
                }
            if (s.seat === 'pad' && hi - lo > 0.05) bad.push(`${s.id}: desnivel ${(hi - lo).toFixed(2)} m`);
        }
        expect(bad).toEqual([]);
    });

    it('las piezas altas de ambiente se dibujan derechas, sin cizalla', () => {
        const ground = (x: number, z: number): number => ow.heights.sample(x, z);
        for (const s of wd.ambient.placed.filter((p) => isUpright(wd.ambient, p))) {
            ow.stream.ensure(s.x - 4, s.y - 4, s.x + 4, s.y + 4);
            const g = placedGround(wd.ambient, s, ground);
            expect([g.slopeX, g.slopeZ], s.piece).toEqual([0, 0]);
        }
    });

    it('ni árboles ni plantas que estorban sobre la huella; árboles a su holgura', () => {
        const gap = wd.vegetation.treeClearance.structures;
        const bad: string[] = [];
        for (const s of iguanera.filter((x) => x.seat === 'pad')) {
            const hw = s.w / 2;
            const hd = s.d / 2;
            ow.stream.ensure(s.x - hw - gap - 2, s.y - hd - gap - 2, s.x + hw + gap + 2, s.y + hd + gap + 2);
            for (const page of ow.stream.activePages)
                for (const { id, tree } of blocking) {
                    const a = page.kinds[id];
                    if (!a) continue;
                    const m = tree ? gap : 0;
                    for (let i = 0; i < a.length; i += INSTANCE_STRIDE) {
                        const dx = Math.abs(a[i]! - s.x);
                        const dz = Math.abs(a[i + 2]! - s.y);
                        if (dx < hw + m && dz < hd + m) bad.push(`${id} sobre ${s.id}`);
                    }
                }
        }
        expect(bad).toEqual([]);
    });
});

describe('ISLA-02: el borde de una página sin cargar no levanta un muro', () => {
    it('en la raya entre páginas se lee la vecina cargada, no el valor por defecto', () => {
        const hf = HeightField.paged(256, 128, 128, 0, 0, 0);
        hf.writeSquare(0, 0, 128, new Float32Array(129 * 129).fill(-12));
        // x = 128 es el último borde de la página 0 y el primero de la 1, que no está cargada.
        expect(hf.sample(128, 40)).toBe(-12);
        expect(hf.sample(127.5, 40)).toBe(-12);
        // Dentro de la página sin cargar sí vale el valor por defecto.
        expect(hf.sample(129, 40)).toBe(0);
    });
});
