// PN1-20: estanque irregular de Iguanera (círculo principal y lóbulos) con orilla pisable.
import { describe, expect, it } from 'vitest';
import { buildOverworld } from '../../src/world/overworld';
import { atlasToShape } from '../../src/world/pageContext';
import { pondBounds, pondReach } from '../../src/world/pondShape';
import { pondWaterLevel, terrainHeight } from '../../src/world/terrain';
import { worldData } from '../fixtures/overworld';

describe('PN1-20 · forma del estanque', () => {
    it('sin lóbulos es la distancia al centro', () => {
        const p = { x: 10, y: 20, radius: 5 };
        expect(pondReach(p, 13, 24)).toBeCloseTo(5, 9);
        expect(pondReach(p, 10, 20)).toBe(0);
    });

    it('un lóbulo suma agua fuera del círculo principal', () => {
        const p = { x: 0, y: 0, radius: 5, lobes: [{ x: 8, y: 0, radius: 4 }] };
        // A 9 m del centro: fuera del principal, dentro del lóbulo.
        expect(pondReach(p, 9, 0)).toBeLessThan(p.radius);
        expect(pondReach({ x: 0, y: 0, radius: 5 }, 9, 0)).toBeGreaterThan(p.radius);
        expect(pondBounds(p)).toEqual({ x0: -5, y0: -5, x1: 12, y1: 5 });
    });
});

describe('PN1-20 · estanque de Iguanera', () => {
    const wd = worldData();
    const def = wd.terrain;
    const shape = atlasToShape(buildOverworld(wd).stream.ctx);
    const pond = def.ponds.find((p) => p.lobes?.length)!;
    const level = pondWaterLevel(def, pond);
    const h = (x: number, z: number): number => terrainHeight(def, x, z, shape);

    it('existe, con lóbulos y orilla sin árboles de al menos 6 m más allá del agua visible', () => {
        expect(pond).toBeDefined();
        expect(pond.lobes!.length).toBeGreaterThanOrEqual(2);
        // El agua se dibuja hasta radius + 0,6 × shore (`WaterView`).
        expect(pond.clear! - pond.shore * 0.6).toBeGreaterThanOrEqual(6);
    });

    it('el fondo queda bajo el agua y la orilla llana queda seca alrededor de todo el contorno', () => {
        let wetShore = 0;
        let dryBottom = 0;
        let shore = 0;
        const b = pondBounds(pond, 12);
        for (let x = b.x0; x <= b.x1; x += 0.5)
            for (let z = b.y0; z <= b.y1; z += 0.5) {
                const r = pondReach(pond, x, z) - pond.radius;
                if (r < 0 && h(x, z) >= level) dryBottom++;
                if (r >= 4 && r <= 7) {
                    shore++;
                    if (h(x, z) <= level) wetShore++;
                }
            }
        expect(dryBottom).toBe(0);
        expect(shore).toBeGreaterThan(500);
        expect(wetShore).toBe(0);
    });

    it('la orilla es suave: pendiente menor que 0,35 m/m de 4 a 7 m del círculo', () => {
        let max = 0;
        const b = pondBounds(pond, 8);
        for (let x = b.x0; x <= b.x1; x += 0.5)
            for (let z = b.y0; z <= b.y1; z += 0.5) {
                const r = pondReach(pond, x, z) - pond.radius;
                if (r < 4 || r > 7) continue;
                max = Math.max(max, Math.hypot(h(x + 0.5, z) - h(x - 0.5, z), h(x, z + 0.5) - h(x, z - 0.5)));
            }
        expect(max).toBeLessThan(0.35);
    });
});
