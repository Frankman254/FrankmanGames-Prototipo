import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { ZoneMap } from '../../src/sim/zones';
import { REGION_TRACK } from '../../src/audio/contextMusic';

// REB-14 (creador, 2026-12-05: «Bajar densidad del faro»): alrededor del faro viejo de Iguanera
// nacen menos monstruos; el resto de la isla queda con su franja 1–3 y densidad 6.
const data = loadGameData();
const map = new ZoneMap(data.zones);
const FARO = { x: 870, y: 257 };

describe('REB-14: faro de Iguanera con menos monstruos', () => {
    it('el faro cae en la subzona iguanera_faro, con menos densidad que la isla', () => {
        const faro = map.zoneAt(FARO)!;
        const isla = map.get('iguanera')!;
        expect(faro.id).toBe('iguanera_faro');
        expect(faro.density).toBeLessThan(isla.density);
        expect(isla.density).toBe(6);
    });

    it('la subzona conserva nombre, franja, grupos y monstruos de Iguanera', () => {
        const faro = map.get('iguanera_faro')!;
        const isla = map.get('iguanera')!;
        expect(faro.name).toBe(isla.name);
        expect([faro.levelMin, faro.levelMax]).toEqual([isla.levelMin, isla.levelMax]);
        expect(faro.group).toEqual(isla.group);
        expect(faro.spawns).toEqual(isla.spawns);
        expect(faro.safe).toBeFalsy();
    });

    it('solo cubre el faro: la poza, el mirador y la playa siguen en iguanera', () => {
        for (const p of [{ x: 800, y: 240 }, { x: 800, y: 300 }, { x: 742, y: 166 }, { x: 760, y: 150 }])
            expect(map.zoneAt(p)?.id).toBe('iguanera');
    });

    it('suena la música de Iguanera junto al faro', () => {
        expect(REGION_TRACK['iguanera_faro']).toBe(REGION_TRACK['iguanera']);
    });
});
