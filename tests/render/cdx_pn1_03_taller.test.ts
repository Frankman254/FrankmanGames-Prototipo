import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { houseDoor, ROOMS } from '../../src/scenes/houseScene';

// CDX-PN1-03: el taller de pescadores de Iguanera funciona como los demás interiores.
const room = ROOMS.pescadores;
const inside = (p: { x: number; y: number }): boolean => p.x > 0 && p.x < room.width && p.y > 0 && p.y < room.depth;
const inSolid = (p: { x: number; y: number }): boolean =>
    room.solids.some((s) => Math.abs(p.x - s.x) < s.w / 2 && Math.abs(p.y - s.z) < s.d / 2);

describe('CDX-PN1-03 · taller de pescadores', () => {
    it('la sala tiene modelo, entrada, salida y tres mesas del oficio de Pescador', () => {
        expect(room.model).toBe('taller_pescadores_iguanera_interior');
        const jobs = JSON.parse(readFileSync('data/rpg/professions.json', 'utf8')) as { professions: Record<string, unknown> };
        expect(Object.keys(jobs.professions)).toContain('fisher');
        expect(room.stations?.map((s) => s.profession)).toEqual(['fisher', 'fisher', 'fisher']);
    });

    it('el jugador aparece, sale y usa las mesas desde puntos pisables dentro de la sala', () => {
        const points = [room.start!, room.exit!.pos, ...room.stations!.map((s) => s.pos)];
        for (const p of points) {
            expect(inside(p), JSON.stringify(p)).toBe(true);
            expect(inSolid(p), JSON.stringify(p)).toBe(false);
        }
    });

    it('la cabaña está en Iguanera, fuera del agua del estanque y con la puerta hacia él', () => {
        const veg = JSON.parse(readFileSync('data/vegetation.json', 'utf8')) as {
            props: { model?: string; x: number; y: number; w: number; d: number; rotDeg: number; kind: string }[];
        };
        const cabins = veg.props.filter((p) => p.model === 'taller_pescadores_iguanera_exterior');
        expect(cabins).toHaveLength(1);
        const cabin = cabins[0]!;
        const terrain = JSON.parse(readFileSync('data/terrain.json', 'utf8')) as {
            ponds: { x: number; y: number; radius: number; shore: number; lobes?: { x: number; y: number; radius: number }[] }[];
        };
        const pond = terrain.ponds.find((p) => Math.hypot(p.x - cabin.x, p.y - cabin.y) < 40)!;
        expect(pond).toBeDefined();
        const circles = [pond, ...(pond.lobes ?? [])];
        // Agua visible: radio + 0,6 × orilla. El asiento de la casa (huella + 1 m + 5 m de caída) no la toca.
        const reach = Math.hypot(cabin.w, cabin.d) / 2 + 1 + 5;
        for (const c of circles) expect(Math.hypot(c.x - cabin.x, c.y - cabin.y)).toBeGreaterThan(c.radius + 0.6 * pond.shore + reach - 2);
        const { door } = houseDoor(cabin);
        const nearest = (q: { x: number; y: number }): number =>
            Math.min(...circles.map((c) => Math.hypot(c.x - q.x, c.y - q.y) - c.radius));
        expect(nearest(door)).toBeLessThan(nearest(cabin));
    });
});
