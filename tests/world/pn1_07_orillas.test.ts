// PN1-07: en la costa, lo que se ve seco se pisa y lo que está bajo el mar no.
import { describe, expect, it } from 'vitest';
import { atlasToShape } from '../../src/world/pageContext';
import { generatePage, NAV_DRY_ABOVE_SEA } from '../../src/world/pages';
import { onPier } from '../../src/world/piers';
import { terrainHeight } from '../../src/world/terrain';
import { overworld } from '../fixtures/overworld';

/** Lo que sube la ola sobre el mar en reposo (`SWELL` de `src/render/seaView.ts`). */
const SWELL = 0.22;

describe('PN1-07 · orillas caminables', () => {
    const ow = overworld();
    const ctx = ow.stream.ctx;
    const shape = atlasToShape(ctx);
    const sea = shape.seaLevel;
    const size = ctx.bounds.pageMeters;
    // Iguanera (x 540–900, z 130–340) y el muelle de Pedasol (x 480–560, z 0–40).
    const pages = new Set<string>();
    const boxes: ReadonlyArray<readonly [number, number, number, number]> = [
        [540, 900, 130, 340],
        [480, 560, 0, 40],
    ];
    for (const [x0, x1, z0, z1] of boxes)
        for (let x = x0; x <= x1; x += size / 2)
            for (let z = z0; z <= z1; z += size / 2) pages.add(`${Math.floor(x / size)},${Math.floor(z / size)}`);

    it('el umbral de caminar queda por debajo de la cresta de la ola', () => {
        expect(NAV_DRY_ABOVE_SEA).toBeLessThan(SWELL);
        expect(NAV_DRY_ABOVE_SEA).toBeGreaterThan(0);
    });

    it('toda celda que la ola nunca moja se pisa, y ninguna bajo el mar en reposo', () => {
        let dry = 0;
        let blockedDry = 0;
        let wetOpen = 0;
        for (const key of pages) {
            const [px, pz] = key.split(',').map(Number) as [number, number];
            const page = generatePage(ctx, px, pz);
            const cell = size / page.cells;
            for (let r = 0; r < page.cells; r++)
                for (let c = 0; c < page.cells; c++) {
                    const x = page.x0 + (c + 0.5) * cell;
                    const z = page.z0 + (r + 0.5) * cell;
                    if (!shape.playable(x, z)) continue;
                    if (ctx.terrain.piers?.some((p) => onPier(p, x, z))) continue;
                    const h = terrainHeight(ctx.terrain, x, z, shape) - sea;
                    const blocked = page.mask[r * page.cells + c] === 1;
                    if (h > SWELL) {
                        dry++;
                        if (blocked) blockedDry++;
                    } else if (h < 0 && !blocked) wetOpen++;
                }
        }
        expect(dry).toBeGreaterThan(10_000);
        expect(blockedDry).toBe(0);
        expect(wetOpen).toBe(0);
    });
});
