// WIN-01: `rebuild` sólo toca los cubos ocupados. El resultado y su ORDEN han de ser los de recorrer
// la tabla entera, porque la simulación depende del orden en que se visitan los vecinos.
import { describe, expect, it } from 'vitest';
import { SpatialHash } from '../../src/sim/spatialHash';

const SIZE = 4000;
const CELL = 2;
const AXIS = 512; // lado de la tabla: más allá, los cubos dan la vuelta

/** Referencia directa: cubo a cubo, y dentro de cada uno por índice. */
function expected(items: { pos: { x: number; y: number } }[], x: number, y: number, r: number): number[] {
    const clamp = (v: number) => Math.min(SIZE / CELL - 1, Math.max(0, Math.floor(v / CELL)));
    const out: number[] = [];
    for (let cy = clamp(y - r); cy <= clamp(y + r); cy++) {
        for (let cx = clamp(x - r); cx <= clamp(x + r); cx++) {
            items.forEach(({ pos }, i) => {
                if (clamp(pos.x) % AXIS === cx % AXIS && clamp(pos.y) % AXIS === cy % AXIS) out.push(i);
            });
        }
    }
    return out;
}

describe('SpatialHash: sólo cubos usados', () => {
    it('da los mismos vecinos y en el mismo orden tras muchas reconstrucciones', () => {
        let seed = 7;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const hash = new SpatialHash(SIZE, SIZE, CELL);
        for (const n of [10, 300, 0, 1, 64, 65, 500, 3, 0, 120]) {
            const items = Array.from({ length: n }, () => {
                // Grupos apretados, y algunos a una vuelta exacta de la tabla.
                const lap = rnd() < 0.3 ? AXIS * CELL : 0;
                return { pos: { x: 50 + rnd() * 24 + lap, y: 80 + rnd() * 24 } };
            });
            hash.rebuild(items);
            for (let q = 0; q < 20; q++) {
                const [x, y, r] = [45 + rnd() * 34, 75 + rnd() * 34, rnd() * 9];
                const got: number[] = [];
                hash.query(x, y, r, (i) => got.push(i));
                expect(got).toEqual(expected(items, x, y, r));
            }
        }
    });
});
