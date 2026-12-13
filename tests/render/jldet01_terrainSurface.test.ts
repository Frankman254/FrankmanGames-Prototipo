import { describe, expect, it } from 'vitest';
import { terrainSurfaceTint, type TerrainSurfaceTintInput } from '../../src/render/terrainViewLogic';

const sample: TerrainSurfaceTintInput = {
    x: 742,
    z: 166,
    seed: 20261207,
    biomeTint: [0.86, 1.04, 0.72],
    slope: 0.08,
    pathEdgeDistance: Infinity,
    coastDistance: 24,
    height: 5,
    seaLevel: 0,
};

describe('JL-DET-01: tinte procedural del terreno', () => {
    it('mantiene el mismo resultado para coordenadas y semilla iguales', () => {
        expect(terrainSurfaceTint(sample)).toEqual(terrainSurfaceTint(sample));
    });

    it('varía el color entre puntos cercanos con ruido a distintas escalas', () => {
        const first = terrainSurfaceTint(sample);
        const nearby = terrainSurfaceTint({ ...sample, x: sample.x + 2, z: sample.z + 1 });
        expect(nearby).not.toEqual(first);
    });

    it('mezcla las pendientes con un tono de tierra', () => {
        const flat = terrainSurfaceTint(sample);
        const steep = terrainSurfaceTint({ ...sample, slope: 1 });
        expect(steep.every((channel, index) => channel < flat[index]!)).toBe(true);
    });

    it('añade tierra y piedritas junto al borde de un camino', () => {
        const edge = terrainSurfaceTint({ ...sample, pathEdgeDistance: 0.2 });
        const field = terrainSurfaceTint({ ...sample, pathEdgeDistance: 5 });
        expect(edge).not.toEqual(field);
    });

    it('oscurece la orilla baja aunque la costa ondulada se desplace del atlas', () => {
        const wet = terrainSurfaceTint({ ...sample, coastDistance: 36, height: 0.6 });
        const dry = terrainSurfaceTint({ ...sample, coastDistance: 36, height: 4 });
        const inlandWet = terrainSurfaceTint({ ...sample, coastDistance: 94, height: 0.6 });
        const inlandDry = terrainSurfaceTint({ ...sample, coastDistance: 94, height: 4 });
        expect(wet.every((channel, index) => channel < dry[index]!)).toBe(true);
        expect(inlandWet).toEqual(inlandDry);
    });

    it('mantiene el color del material en un rango válido', () => {
        const color = terrainSurfaceTint({
            ...sample,
            slope: 2,
            pathEdgeDistance: 0.1,
            coastDistance: 1,
            height: 0.3,
        });
        expect(color).toHaveLength(3);
        expect(color.every((channel) => Number.isFinite(channel) && channel >= 0 && channel <= 1.5)).toBe(true);
    });
});
