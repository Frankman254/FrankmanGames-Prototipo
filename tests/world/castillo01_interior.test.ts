// CASTILLO-01 y EDITOR-INT-01: por el castillo se anda derecho, y el editor mueve, quita y pinta dentro.
import { describe, expect, it } from 'vitest';
import { InteriorDoc } from '../../src/editor/interiorDoc';
import { isEditorFilePath } from '../../src/editor/files';
import { repartir } from '../../src/render/roomPieces';
import { ROOMS } from '../../src/scenes/houseScene';
import { buildZoneGrid, type NavGrid } from '../../src/sim/navGrid';
import { Pathfinder } from '../../src/sim/pathfinder';
import {
    interiorFile,
    muebleId,
    obstaculosDe,
    parseInteriorEdit,
    sinCambios,
    type InteriorEdit,
} from '../../src/world/interiorEdit';

const salon = ROOMS.salon;
const rejilla = (edit: InteriorEdit | null): NavGrid =>
    buildZoneGrid(
        {
            width: salon.width,
            depth: salon.depth,
            cellSize: salon.cellSize!,
            navRadius: salon.navRadius!,
            obstacles: obstaculosDe(salon.solids, edit),
            navPaint: edit?.navPaint,
        },
        [],
    );
const nuevo = (): InteriorDoc => new InteriorDoc(salon, sinCambios('salon', salon.cellSize!));
const columna = salon.solids.find((s) => s.que === 'Columna')!;

describe('CASTILLO-01: pasos laterales', () => {
    it.each([
        ['cocina', 10, 6],
        ['barracas', 10, 17.5],
        ['consejo', 33.5, 6],
        ['biblioteca', 33.5, 17.5],
    ])('del centro de la sala a %s se va casi en línea recta', (_, x, y) => {
        const grid = rejilla(null);
        const a = { x: 22, y };
        expect(grid.walkable(a)).toBe(true);
        const path = new Pathfinder(grid).findPath(a, { x, y });
        let largo = 0;
        let p = a;
        for (const q of path) {
            largo += Math.hypot(q.x - p.x, q.y - p.y);
            p = q;
        }
        expect(Math.hypot(p.x - x, p.y - y)).toBeLessThan(0.5);
        expect(largo).toBeLessThan(Math.abs(x - 22) * 1.08);
    });
});

describe('EDITOR-INT-01: editar una sala por dentro', () => {
    it('quitar una columna la borra del paso, y deshacer la devuelve', () => {
        const doc = nuevo();
        const key = `mueble:${muebleId(columna)}`;
        const en = { x: columna.x, y: columna.z };
        expect(rejilla(doc.edit).walkable(en)).toBe(false);
        doc.begin('Borrar');
        expect(doc.remove(key)).toBe(true);
        expect(doc.commit()).toBe(true);
        expect(rejilla(doc.edit).walkable(en)).toBe(true);
        expect(doc.find(key)).toBeNull();
        expect(doc.dirty()).toEqual(['data/interiores/salon.json']);
        doc.undo();
        expect(rejilla(doc.edit).walkable(en)).toBe(false);
        expect(doc.dirty()).toEqual([]);
    });

    it('mover un mueble lleva su hueco, no sale de la sala y volver a su sitio no deja rastro', () => {
        const doc = nuevo();
        const key = `mueble:${muebleId(columna)}`;
        doc.moveTo(key, 22, 6);
        expect(rejilla(doc.edit).walkable({ x: 22, y: 6 })).toBe(false);
        expect(rejilla(doc.edit).walkable({ x: columna.x, y: columna.z })).toBe(true);
        doc.moveTo(key, -50, 999);
        expect(doc.find(key)!.x).toBeGreaterThanOrEqual(0);
        expect(doc.find(key)!.y).toBeLessThanOrEqual(salon.depth);
        doc.moveTo(key, columna.x, columna.z);
        expect(doc.dirty()).toEqual([]);
    });

    it('las paredes no se ofrecen', () => {
        expect(nuevo().objects()).toHaveLength(salon.solids.filter((s) => !s.fijo).length);
        expect(
            nuevo()
                .objects()
                .every((o) => o.label !== 'Mueble'),
        ).toBe(true);
    });

    it('el pincel cierra y abre paso, y lo guardado se vuelve a leer igual', () => {
        const doc = nuevo();
        doc.paint(22, 6, 0.5, 'block');
        doc.paint(columna.x, columna.z, 0.3, 'clear');
        doc.remove(`mueble:${muebleId(salon.solids.find((s) => s.que === 'Brasero')!)}`);
        const g = rejilla(doc.edit);
        expect(g.walkable({ x: 22, y: 6 })).toBe(false);
        expect(g.walkable({ x: columna.x, y: columna.z })).toBe(true);
        expect(parseInteriorEdit(JSON.parse(doc.serialize()))).toEqual(doc.edit);
    });

    it('lo de dos salas no se mezcla y solo se escribe donde toca', () => {
        for (const s of ['salon', 'iglesia']) expect(isEditorFilePath(interiorFile(s))).toBe(true);
        expect(isEditorFilePath('data/interiores/otra.json')).toBe(false);
        expect(() => parseInteriorEdit({ sala: 'otra', muebles: {}, navPaint: {} })).toThrow();
    });

    it('cada triángulo va con su mueble y el suelo con ninguno', () => {
        const a = { x: 2, z: 2, w: 1, d: 1 };
        const b = { x: 3, z: 2, w: 1, d: 1 };
        const pared = { x: 8, z: 2, w: 1, d: 1, fijo: true };
        const pts: Array<[number, number]> = [
            [1.8, 1.8],
            [2.2, 1.8],
            [2, 2.2],
            [2.8, 1.8],
            [3.2, 1.8],
            [3, 2.2],
            [0, 0],
            [10, 0],
            [0, 10],
            [7.9, 2],
            [8.1, 2],
            [8, 2.1],
        ];
        const r = repartir(
            (i) => pts[i]!,
            pts.map((_, i) => i),
            [a, b, pared],
        );
        expect([...r].map(([id, v]) => [id, v.verts])).toEqual([
            [muebleId(a), [0, 1, 2]],
            [muebleId(b), [3, 4, 5]],
        ]);
    });
});
