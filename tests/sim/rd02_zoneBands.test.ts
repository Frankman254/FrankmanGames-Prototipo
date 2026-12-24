import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { levelRangeOf } from '../../src/sim/levelRange';
import { Rng } from '../../src/core/rng';
import { rollLevel, ZoneMap } from '../../src/sim/zones';

const data = loadGameData();

const bands = [
    {
        id: 'pedasol_loma',
        center: { x: 406, y: -38 },
        min: 3,
        max: 6,
        spawns: ['duende_tirapiedras', 'duende_escondedor', 'duende_ladron'],
        archetypes: ['duende_tirapiedras', 'duende_escondedor', 'duende_ladron'],
    },
    {
        id: 'sabanas_gallotes',
        center: { x: 262, y: 170 },
        min: 5,
        max: 7,
        spawns: ['gallote_pelon', 'talingo_carterista'],
        archetypes: ['gallote_pelon', 'talingo_carterista', 'gallote_rey'],
    },
    {
        id: 'sabanas_comejenal',
        center: { x: 380, y: 92 },
        min: 7,
        max: 10,
        spawns: ['comejen_raso', 'comejen_soldado', 'comejen_nido'],
        archetypes: ['comejen_raso', 'comejen_soldado', 'comejen_nido', 'comejenal_mayor'],
    },
] as const;

describe('RD-02: franjas de nivel por subzona', () => {
    it.each(bands)('$id activa el rango $min–$max para su familia y jefe', (band) => {
        const zone = data.zones.zones.find((z) => z.id === band.id);
        expect(zone, band.id).toBeDefined();
        expect([zone!.levelMin, zone!.levelMax]).toEqual([band.min, band.max]);
        expect(zone!.spawns.map((spawn) => spawn.archetype).sort()).toEqual([...band.spawns].sort());
        expect(new ZoneMap(data.zones).zoneAt(band.center)?.id).toBe(band.id);

        const parent = data.zones.zones.find((z) => z.id === 'sabanas')!;
        expect(zone!.density).toBe(parent.density);
        expect(zone!.group).toEqual(parent.group);
        expect(zone!.respawnSeconds).toBe(parent.respawnSeconds);

        const rng = new Rng(20261207);
        for (const id of band.archetypes) {
            const archetypeRange = levelRangeOf(data.zones.archetypeLevels!, id, data.rpg.enemies[id]!.level);
            expect(archetypeRange, id).toEqual({ min: band.min, max: band.max });
            const levels = new Set<number>();
            for (let i = 0; i < 256; i++) levels.add(rollLevel(rng, zone!, 0, band.center, archetypeRange));
            expect(
                [...levels].sort((a, b) => a - b),
                `${band.id}: ${id}`,
            ).toEqual(Array.from({ length: band.max - band.min + 1 }, (_, i) => band.min + i));
        }
    });

    it('mantiene por distancia el resto de las Sabanas', () => {
        const map = new ZoneMap(data.zones);
        const near = map.zoneAt({ x: 190, y: 124 })!;
        const far = map.zoneAt({ x: 500, y: 124 })!;
        expect([near.id, far.id]).toEqual(['sabanas', 'sabanas']);

        const rng = new Rng(20261207);
        const levels = (zone: typeof near, point: { x: number; y: number }): number[] =>
            Array.from({ length: 256 }, () => rollLevel(rng, zone, 0, point)).sort((a, b) => a - b);
        const nearLevels = levels(near, { x: 190, y: 124 });
        const farLevels = levels(far, { x: 500, y: 124 });
        expect([nearLevels[0], nearLevels[255]]).toEqual([1, 3]);
        expect([farLevels[0], farLevels[255]]).toEqual([8, 10]);
    });
});
