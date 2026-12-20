import { describe, expect, it } from 'vitest';
import questsJson from '../../data/rpg/quests.json';
import { STONE_SOLIDS } from '../../src/world/stones';
import { overworld, worldData } from '../fixtures/overworld';

// PN1-06: piezas que los textos nombran y que hacen de sustitutas hasta los modelos de CDX-PN1-01.
const props = worldData().vegetation.props;
const ow = overworld();
/** El mapa se carga por páginas: hay que pedir la del punto antes de mirarlo. */
function walkable(p: { x: number; y: number }): boolean {
    ow.stream.ensure(p.x - 3, p.y - 3, p.x + 3, p.y + 3);
    return ow.grid.walkable(p);
}
const PIECES = [
    { node: 'pv_base', x: 742, y: 166, near: 8 },
    { node: 'roca_plana_grande', x: 406, y: -38, near: 3 },
    { node: 'camino_poste_simple', x: 340, y: 120, near: 4 },
    { node: 'camino_poste_simple', x: 338, y: 138, near: 4 },
    { node: 'camino_poste_simple', x: 336, y: 156, near: 4 },
    { node: 'camino_poste_simple', x: 335, y: 172, near: 4 },
];

describe('PN1-06: la Piedra, la piedra plana y las estacas de las principales', () => {
    it('los puntos son los de las misiones', () => {
        const text = JSON.stringify(questsJson).replace(/\s/g, '');
        for (const p of PIECES) expect(text, p.node).toMatch(new RegExp(`"x":${p.x},"y":${p.y}\\b`));
    });

    it('cada una está junto a su punto, y el punto sigue pisable', () => {
        for (const p of PIECES) {
            const found = props.filter((q) => q.node === p.node && Math.hypot(q.x - p.x, q.y - p.y) <= p.near);
            expect(found, `${p.node} en ${p.x},${p.y}`).toHaveLength(1);
            expect(walkable(p), `${p.x},${p.y}`).toBe(true);
            expect(walkable(found[0]!), `pieza en ${p.x},${p.y}`).toBe(false);
        }
    });

    it('la Piedra se camina entre los pilares, como las de viaje', () => {
        const stone = props.find((q) => q.node === 'pv_base')!;
        expect(stone.solids).toEqual(STONE_SOLIDS.map((b) => ({ x: b.x, y: b.y, w: b.w, d: b.d })));
        expect(walkable({ x: stone.x + 2.2, y: stone.y + 2.2 })).toBe(true);
    });
});
