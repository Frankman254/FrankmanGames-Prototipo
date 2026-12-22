// CDX-PN1-02: colocación del kit del estanque y especie de los peces con modelo.
import { describe, expect, it } from 'vitest';
import { KIT_PONDS, pondKitPlacements } from '../../src/render/pondKit';
import { FISH_MODELS, fishSpecies } from '../../src/render/pondFish';
import { pondReach } from '../../src/world/pondShape';
import type { PondDef } from '../../src/world/terrain';

// La forma del estanque de Iguanera (data/world/terrain.json).
const pond: PondDef = {
    x: 752,
    y: 214,
    radius: 8,
    shore: 6,
    depth: 1.8,
    lobes: [
        { x: 742, y: 208, radius: 5 },
        { x: 762, y: 221, radius: 5.5 },
        { x: 749, y: 224, radius: 4 },
    ],
};
const water = 10;
// Suelo sintético: la orilla sube con la distancia y cruza el agua a 3 m del círculo.
const ground = (x: number, z: number): number => water - 1 + (pondReach(pond, x, z) - pond.radius) / 3;
const kit = KIT_PONDS.find((k) => k.spot === 'estanque_iguanera')!;

describe('CDX-PN1-02 kit del estanque', () => {
    it('Iguanera tiene su entrada en data/art/estanque_kit.json', () => {
        expect(kit).toBeDefined();
    });

    it('es determinista', () => {
        expect(pondKitPlacements(pond, kit, water, ground)).toEqual(pondKitPlacements(pond, kit, water, ground));
    });

    const all = pondKitPlacements(pond, kit, water, ground);

    it('las orillas van sobre la línea del agua y fuera de todos los círculos', () => {
        const shores = all.filter((p) => p.piece.startsWith('orilla_'));
        expect(shores.length).toBeGreaterThan(15);
        for (const s of shores) {
            const edge = pondReach(pond, s.x, s.z) - pond.radius;
            expect(edge).toBeGreaterThan(2.4);
            expect(edge).toBeLessThan(3.6);
        }
    });

    it('los nenúfares flotan en el agua y las plantas de orilla quedan en seco', () => {
        for (const p of all) {
            const edge = pondReach(pond, p.x, p.z) - pond.radius;
            if (p.piece === 'nenufares_flotantes') {
                expect(edge).toBeLessThan(3);
                expect(p.y).toBeCloseTo(water + 0.01);
            }
            if (p.piece === 'lirios_flor') expect(ground(p.x, p.z)).toBeGreaterThanOrEqual(water);
        }
    });

    it('cuesta poco: menos de 130 copias en Iguanera', () => {
        expect(all.length).toBeLessThan(130);
    });
});

describe('CDX-PN1-02 especie de los peces', () => {
    const entries = [
        { itemId: FISH_MODELS[0]!, weight: 3 },
        { itemId: 'objeto_sin_modelo', weight: 50 },
        { itemId: FISH_MODELS[1]!, weight: 1 },
    ];

    it('hay modelos de peces', () => {
        expect(FISH_MODELS.length).toBeGreaterThanOrEqual(6);
    });

    it('solo da especies con modelo y respeta los pesos', () => {
        const seen = new Map<string, number>();
        for (let id = 0; id < 4000; id++) {
            const s = fishSpecies(id, entries)!;
            expect(FISH_MODELS).toContain(s);
            seen.set(s, (seen.get(s) ?? 0) + 1);
        }
        const ratio = seen.get(FISH_MODELS[0]!)! / 4000;
        expect(ratio).toBeGreaterThan(0.68);
        expect(ratio).toBeLessThan(0.82);
    });

    it('es determinista y sin especies con modelo no da ninguna', () => {
        expect(fishSpecies(17, entries)).toBe(fishSpecies(17, entries));
        expect(fishSpecies(17, [{ itemId: 'objeto_sin_modelo', weight: 5 }])).toBeNull();
    });
});
