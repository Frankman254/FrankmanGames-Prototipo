// INTERIORES-01: la iglesia y el castillo se recorren enteros y sus vecinos no salen a la calle.
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { loadGameData } from '../../src/data';
import { loadWorldData } from '../../src/data/worldData';
import { ROOMS, churchDoor } from '../../src/scenes/houseScene';
import { buildZoneGrid } from '../../src/sim/navGrid';
import { Pathfinder } from '../../src/sim/pathfinder';
import { isSavedHouseRoom } from '../../src/world/placement';

const data = loadGameData();
const vecinos = Object.values(data.rpg.npcs).filter((n) => n.interior);

describe('INTERIORES-01: iglesia y castillo', () => {
    it.each(['iglesia', 'salon'] as const)('%s: desde la puerta se llega andando a cada vecino', (id) => {
        const room = ROOMS[id];
        expect(existsSync(`assets/models/${room.model}.glb`)).toBe(true);
        expect(isSavedHouseRoom(id)).toBe(true);
        const grid = buildZoneGrid(
            {
                width: room.width,
                depth: room.depth,
                cellSize: 0.5,
                navRadius: 0.5,
                obstacles: room.solids.map((s) => ({ x: s.x, y: s.z, w: s.w, d: s.d })),
            },
            [],
        );
        const inicio = { x: room.width / 2, y: 2.4 };
        expect(grid.walkable(inicio)).toBe(true);
        const camino = new Pathfinder(grid);
        const gente = vecinos.filter((n) => n.interior!.room === id);
        expect(gente.length).toBeGreaterThan(2);
        for (const n of gente) {
            const fin = camino.findPath(inicio, n.interior!).at(-1);
            expect(fin, n.id).toBeDefined();
            expect(Math.hypot(fin!.x - n.interior!.x, fin!.y - n.interior!.y), n.id).toBeLessThan(1.5);
        }
    });

    it('la puerta de la iglesia da a la calle, no a la pared de atrás', () => {
        const p = loadWorldData().vegetation.props.find((o) => o.kind === 'landmark' && o.model === 'iglesia')!;
        const d = churchDoor(p as Parameters<typeof churchDoor>[0]);
        expect(d.outside.x).toBeGreaterThan(p.x + p.w / 2);
        for (const n of vecinos.filter((v) => v.interior!.room === 'iglesia'))
            expect(Math.hypot(n.position.x - d.outside.x, n.position.y - d.outside.y), n.id).toBeLessThan(1);
    });

    it('cada misión nueva la da alguien de dentro y sus encargos existen', () => {
        const nuevas = Object.values(data.rpg.quests).filter(
            (q) => q.id.startsWith('v_igl_') || q.id.startsWith('v_cas_'),
        );
        expect(nuevas).toHaveLength(7);
        for (const q of nuevas) expect(data.rpg.npcs[q.giver]?.interior, q.id).toBeDefined();
    });
});
