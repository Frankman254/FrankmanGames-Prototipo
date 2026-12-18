// PN1-22: junto a un estanque, ninguna copa tapa la orilla de pesca (aviso de Oficios, PN1-20).
import { describe, expect, it } from 'vitest';
import vegetation from '../../data/vegetation.json';
import { generatePage } from '../../src/world/pages';
import { pondBounds, pondReach } from '../../src/world/pondShape';
import { overworld } from '../fixtures/overworld';

/** Radio de la copa más ancha del catálogo a escala 1 (ceiba, `v_ceiba_copa_detalle`). */
const CROWN = 5.8;

describe('PN1-22 · copas lejos del estanque', () => {
    const ow = overworld();
    const ctx = ow.stream.ctx;
    const size = ctx.bounds.pageMeters;
    const ponds = ow.def.ponds;
    const trees = new Set(
        Object.entries(vegetation.kinds as Record<string, { shape: string }>)
            .filter(([, k]) => k.shape === 'tree')
            .map(([id]) => id),
    );

    it('el margen de copa cubre la copa más ancha a la escala mayor del dispersor', () => {
        const kinds = Object.values(vegetation.kinds as Record<string, { shape: string; scale: number[] }>);
        const maxScale = Math.max(...kinds.filter((k) => k.shape === 'tree').map((k) => k.scale[1]!));
        expect(vegetation.treeClearance.ponds).toBeGreaterThanOrEqual(CROWN * maxScale);
    });

    it('ningún árbol tiene la copa dentro del `clear` de un estanque', () => {
        let checked = 0;
        for (const p of ponds) {
            const clear = p.clear ?? p.shore + 1;
            const b = pondBounds(p, clear + 20);
            const pages = new Set<string>();
            for (let x = b.x0; x <= b.x1 + size; x += size)
                for (let z = b.y0; z <= b.y1 + size; z += size)
                    pages.add(`${Math.floor(Math.min(x, b.x1) / size)},${Math.floor(Math.min(z, b.y1) / size)}`);
            for (const key of pages) {
                const [px, pz] = key.split(',').map(Number) as [number, number];
                const page = generatePage(ctx, px, pz);
                for (const [kind, data] of Object.entries(page.kinds)) {
                    if (!trees.has(kind)) continue;
                    for (let i = 0; i < data.length; i += 9) {
                        const x = data[i]!, z = data[i + 2]!, scale = data[i + 3]!;
                        const crownEdge = pondReach(p, x, z) - p.radius - CROWN * scale;
                        expect(crownEdge, `${kind} en ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeGreaterThanOrEqual(clear);
                        checked++;
                    }
                }
            }
        }
        expect(checked).toBeGreaterThan(0);
    });
});
