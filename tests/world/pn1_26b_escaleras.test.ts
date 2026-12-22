// PN1-26b (motor) · 2026-12-21: en la Cueva de los Cocuyos la bajada era la escalera corta y la
// subida a la que llevaba, la alta de Codex: se bajaba por una pieza y se llegaba por otra.
// Ahora la bajada busca sitio más lejos del centro de su sala y usa el diseño de la subida del
// piso de abajo, de modo que se sale y se llega por la misma escalera.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { loadDungeons } from '../../src/data/dungeonSchema';
import { generateFloor } from '../../src/world/dungeon';
import { tallStairDesign } from '../../src/world/tallStairs';

const dungeons = loadDungeons(loadGameData());

describe('PN1-26b: misma escalera para bajar y para llegar', () => {
    it('Cueva de los Cocuyos: cada bajada es alta y del mismo diseño que la subida de abajo', () => {
        const def = dungeons.cueva_cocuyos!;
        const floors = def.floors.map((_, i) => generateFloor(def, i));
        for (let i = 0; i < floors.length - 1; i++) {
            const down = floors[i]!.downStairs;
            const up = floors[i + 1]!.upStairs;
            expect(down?.tall, `piso ${i + 1}: bajada alta`).toBeDefined();
            expect(up.tall, `piso ${i + 2}: subida alta`).toBeDefined();
            expect(down!.tall!.design.id).toBe(up.tall!.design.id);
        }
    });

    it('la bajada de un piso toma el diseño que tendrá la subida del siguiente', () => {
        for (const def of Object.values(dungeons)) {
            for (let i = 0; i < Math.min(def.floors.length, 12); i++) {
                const down = generateFloor(def, i).downStairs;
                if (down?.tall) expect(down.tall.design.id).toBe(tallStairDesign('up', i + 1).id);
            }
        }
    });
});
