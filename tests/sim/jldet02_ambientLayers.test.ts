import { describe, expect, it } from 'vitest';
import ambientJson from '../../data/ambient.json';
import { parseAmbient } from '../../src/data/ambientSchema';
import { pathEdgeDistance } from '../../src/sim/paths';
import { scatterAmbient, type AmbientSite } from '../../src/world/ambient';
import { worldData } from '../fixtures/overworld';

const ambient = parseAmbient(ambientJson);
const layerIds = ['pasto_sabana', 'pasto_alto_camino', 'flores_silvestres'];

function testSite(): AmbientSite {
    const data = worldData();
    return {
        paths: data.terrain.paths,
        flatAreas: data.terrain.flatAreas,
        ponds: data.terrain.ponds,
        props: data.vegetation.props,
        biomes: data.vegetation.biomes,
        forestNoise: data.vegetation.forestNoise,
        forestSeed: data.vegetation.seed,
        seaLevel: 0,
        height: () => 5,
        playable: () => true,
    };
}

describe('JL-DET-02: capas de detalle del suelo', () => {
    it('usa la flora REB-20 y densidades propias en los biomas de la rebanada', () => {
        const byId = new Map(ambient.layers.map((layer) => [layer.id, layer]));
        expect(layerIds.map((id) => byId.get(id)?.id)).toEqual(layerIds);

        const plants = byId.get('pasto_sabana')!;
        const tallGrass = byId.get('pasto_alto_camino')!;
        const flowers = byId.get('flores_silvestres')!;
        const stones = byId.get('borde_camino')!;
        expect(plants.pieces).toEqual(expect.arrayContaining(['pasto_mata_a', 'pasto_seco_a']));
        expect(tallGrass.pieces).toEqual(expect.arrayContaining(['pasto_alto_a', 'matorral_seco_a']));
        expect(flowers.pieces).toEqual(expect.arrayContaining(['flores_amarillas_a', 'flores_moradas_a']));
        expect(stones.pieces).toEqual(expect.arrayContaining(['piedras_borde_a', 'piedras_borde_b']));

        for (const layer of [plants, tallGrass, flowers, stones]) {
            expect(layer.defaultWeight).toBe(0);
            for (const biome of ['iguanera', 'pedasol', 'sabanas']) {
                expect(layer.weights[biome], `${layer.id} en ${biome}`).toBeGreaterThan(0);
            }
        }
        expect(ambient.layers.every((layer) => !layer.inFlatAreas)).toBe(true);
    });

    it('mantiene cada trozo bajo presupuesto y no esparce piezas en senderos ni claros', () => {
        const site = testSite();
        const samples = [
            { zone: 'iguanera', x: 742, z: 166 },
            { zone: 'pedasol', x: 438, z: 30 },
            { zone: 'sabanas', x: 262, z: 170 },
        ];

        for (const sample of samples) {
            const x0 = Math.floor(sample.x / ambient.chunkMeters) * ambient.chunkMeters;
            const z0 = Math.floor(sample.z / ambient.chunkMeters) * ambient.chunkMeters;
            const all = scatterAmbient(ambient, site, x0, z0, ambient.chunkMeters);
            expect(all.length, `${sample.zone}: ${all.length}/${ambient.budget.maxScatterPerChunk}`).toBeLessThanOrEqual(
                ambient.budget.maxScatterPerChunk,
            );

            for (const layer of ambient.layers) {
                const layerSite = layer.shore ? { ...site, height: () => 2 } : site;
                const instances = scatterAmbient({ ...ambient, layers: [layer] }, layerSite, x0, z0, ambient.chunkMeters);
                for (const instance of instances) {
                    expect(pathEdgeDistance(layerSite.paths, instance.x, instance.z), `${sample.zone}: ${layer.id}`).toBeGreaterThanOrEqual(
                        layer.pathClearance,
                    );
                    for (const clearing of site.flatAreas) {
                        expect(
                            Math.hypot(instance.x - clearing.x, instance.z - clearing.y),
                            `${sample.zone}: ${layer.id} en claro (${clearing.x}, ${clearing.y})`,
                        ).toBeGreaterThanOrEqual(clearing.radius + 2);
                    }
                }
            }
        }
    });
});