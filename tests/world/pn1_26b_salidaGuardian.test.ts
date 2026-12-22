// PN1-26b (motor) · 2026-12-21: el creador llegó al tercer piso de la Cueva de los Cocuyos, venció
// al guardián y tuvo que volver a pie. Al vencerlo aparece un hilo de retorno (el de la Cripta)
// junto a su cofre; usarlo deja al jugador ante la boca de la cueva (`entranceExit`).
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { loadDungeons } from '../../src/data/dungeonSchema';
import { generateFloor, guardianExitPoint } from '../../src/world/dungeon';

const dungeons = loadDungeons(loadGameData());

describe('PN1-26b: salida junto al guardián vencido', () => {
    for (const [id, def] of Object.entries(dungeons)) {
        const guardianFloors = def.floors.map((fd, i) => (fd.guardian ? i : -1)).filter((i) => i >= 0);
        for (const i of guardianFloors.slice(0, 3)) {
            it(`${id}, piso ${i + 1}: hay sitio libre para el hilo cerca del guardián`, () => {
                const f = generateFloor(def, i);
                const guardian = f.spawns.find((s) => s.guardian)!;
                expect(guardian).toBeDefined();
                // El cofre del guardián sale donde estaba él.
                const withChest = { ...f, chests: [...f.chests, { id: `guardian:${i}`, pos: { ...guardian.pos } }] };
                const at = guardianExitPoint(withChest, guardian.pos)!;
                expect(at).not.toBeNull();
                const d = Math.hypot(at.x - guardian.pos.x, at.y - guardian.pos.y);
                expect(d).toBeGreaterThanOrEqual(1.5);
                expect(d).toBeLessThanOrEqual(7 * f.tileSize * Math.SQRT2);
                const c = Math.floor(at.x / f.tileSize);
                const r = Math.floor(at.y / f.tileSize);
                expect(f.cells[r * f.cols + c]).toBe(1);
                for (const o of f.obstacles)
                    expect(Math.abs(at.x - o.x) < o.w / 2 && Math.abs(at.y - o.y) < o.d / 2).toBe(false);
            });
        }
    }

    it('sin suelo alrededor no inventa un sitio', () => {
        const f = generateFloor(dungeons.cueva_cocuyos!, 2);
        const empty = { ...f, cells: new Uint8Array(f.cells.length) };
        expect(guardianExitPoint(empty, { x: 30, y: 30 })).toBeNull();
    });
});
