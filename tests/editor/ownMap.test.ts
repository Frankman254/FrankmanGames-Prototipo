import { describe, expect, it } from 'vitest';
import { step } from '../../src/editor/sceneDoc';
import { OwnMapDoc } from '../../src/editor/ownMapDoc';
import {
    filasDe,
    newOwnMap,
    OWN_MAP_ORIGIN,
    ownMapId,
    ownMapSolids,
    ownMapWarnings,
    parseOwnMap,
    PIEZAS,
    piezaDe,
    rotatedBox,
    SUELOS,
    sueloDe,
} from '../../src/world/ownMap';

const O = OWN_MAP_ORIGIN;

describe('mapas propios', () => {
    it('el identificador sale del nombre, sin tildes ni repetidos', () => {
        expect(ownMapId('Playa del Ñandú')).toBe('playa-del-nandu');
        expect(ownMapId('¡¿?!')).toBe('mapa');
        expect(ownMapId('Playa', ['playa', 'playa-2'])).toBe('playa-3');
    });

    it('un mapa nuevo se guarda y se vuelve a leer igual', () => {
        const doc = OwnMapDoc.create('prueba', 'Prueba', 60, 40, 'arena');
        doc.add('pieza:casa', O.x + 20, O.y + 20, { rot: 30 });
        doc.add('criatura:slime', O.x + 30, O.y + 30, { nivel: 4 });
        doc.paint(O.x + 10, O.y + 10, 3, 'agua');
        expect(parseOwnMap(JSON.parse(doc.serialize()))).toEqual(doc.map);
        expect(doc.dirty()).toEqual(['data/maps/propios/prueba.json']);
        doc.markSaved();
        expect(doc.dirty()).toEqual([]);
    });

    it('el suelo se comprime por filas y vuelve celda a celda', () => {
        const doc = OwnMapDoc.create('a', 'A', 30, 30, 'pasto');
        SUELOS.forEach((s, i) => doc.paint(O.x + 3 + i * 4, O.y + 8 + i, 2, s));
        const again = sueloDe(doc.map);
        expect([...again.cells]).toEqual([...doc.ground.cells]);
        expect(filasDe(again, 'pasto')).toEqual(doc.map.suelo.filas);
        expect(doc.map.suelo.filas.length).toBeLessThan(30);
    });

    it('rechaza tamaños, suelos e identificadores que no sirven', () => {
        const ok = newOwnMap('a', 'A', 50, 50, 'pasto');
        expect(() => parseOwnMap({ ...ok, id: '../x' })).toThrow();
        expect(() => parseOwnMap({ ...ok, ancho: 5000 })).toThrow();
        expect(() => parseOwnMap({ ...ok, suelo: { base: 'lava', filas: [] } })).toThrow();
    });

    it('la caja girada cubre lo mismo que la pieza', () => {
        expect(rotatedBox(0, 0, 4, 2, 90)).toEqual([{ x: 0, y: 0, w: 2, d: 4 }]);
        const area = rotatedBox(0, 0, 6, 2, 37, 0.1).reduce((n, r) => n + r.w * r.d, 0);
        expect(area).toBeCloseTo(12, 0);
        // rotation.y positivo lleva el extremo +x hacia −z.
        const tip = rotatedBox(0, 0, 6, 1, 45, 0.25);
        expect(tip.some((r) => r.x > 1.5 && r.y < -1)).toBe(true);
        expect(tip.some((r) => r.x > 1.5 && r.y > 1)).toBe(false);
    });

    it('el árbol sólo cierra su tronco y el agua se une en pocos rectángulos', () => {
        const tree = PIEZAS.find((p) => p.trunk)!;
        const def = newOwnMap('a', 'A', 40, 40, 'agua');
        def.piezas.push({ pieza: tree.id, x: 5, y: 5, rot: 0, escala: 2 });
        const s = ownMapSolids(def);
        expect(s[0]).toMatchObject({ x: O.x + 5, w: tree.trunk! * 2, round: true });
        expect(s.filter((r) => !r.round)).toEqual([{ x: O.x + 20, y: 20, w: 40, d: 40 }]);
    });

    it('avisa si el inicio queda bajo el agua', () => {
        expect(ownMapWarnings(newOwnMap('a', 'A', 40, 40, 'pasto'))).toEqual([]);
        expect(ownMapWarnings(newOwnMap('a', 'A', 40, 40, 'agua')).length).toBe(2);
    });

    it('mover, girar, escalar y borrar se deshacen de uno en uno', () => {
        const doc = OwnMapDoc.create('a', 'A', 40, 40, 'pasto');
        const key = step(doc, 'Añadir', () => doc.add('pieza:casa', O.x + 10, O.y + 10))!;
        step(doc, 'Girar', () => doc.setRot(key, -30));
        step(doc, 'Escalar', () => doc.scale(key, 2));
        expect(doc.map.piezas[0]).toMatchObject({ rot: 330, escala: 2 });
        const dup = step(doc, 'Duplicar', () => doc.duplicate(key))!;
        expect(dup).toBe('pieza:1');
        step(doc, 'Borrar', () => doc.remove(key));
        expect(doc.map.piezas).toHaveLength(1);
        expect([doc.undo(), doc.undo(), doc.undo(), doc.undo()]).toEqual(['Borrar', 'Duplicar', 'Escalar', 'Girar']);
        expect(doc.map.piezas[0]).toMatchObject({ rot: 0, escala: 1 });
        expect(doc.redo()).toBe('Girar');
        expect(doc.remove('inicio')).toBe(false);
    });

    it('nada sale del mapa', () => {
        const doc = OwnMapDoc.create('a', 'A', 40, 40, 'pasto');
        doc.moveTo('inicio', O.x - 50, O.y + 900);
        expect(doc.map.inicio).toEqual({ x: 0, y: 40 });
    });

    it('todas las piezas del catálogo tienen nombre y medidas', () => {
        expect(new Set(PIEZAS.map((p) => p.id)).size).toBe(PIEZAS.length);
        for (const p of PIEZAS) {
            expect(p.name.trim().length, p.id).toBeGreaterThan(1);
            expect(p.parts.length, p.id).toBeGreaterThan(0);
            expect(p.w > 0 && p.d > 0, p.id).toBe(true);
        }
        expect(piezaDe('no-existe')).toBeNull();
    });
});
