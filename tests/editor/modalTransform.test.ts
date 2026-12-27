import { describe, expect, it } from 'vitest';
import { ModalTransform, type ModalKind, type ModalStart } from '../../src/editor/modalTransform';

const start = (kind: ModalKind, extra: Partial<ModalStart> = {}): ModalStart => ({
    kind,
    origin: { x: 10, y: 20 },
    rotDeg: 30,
    pivot: { x: 500, y: 500 },
    mouse: { x: 600, y: 500 },
    ground: { x: 11, y: 20 },
    ...extra,
});
const plain = { fine: false, snap: false };

describe('mover, girar y escalar con teclas', () => {
    it('G: la pieza sigue al suelo bajo el ratón sin saltar al centro del cursor', () => {
        const m = new ModalTransform(start('move'));
        expect(m.result()).toMatchObject({ x: 10, y: 20 });
        m.pointer({ x: 0, y: 0 }, { x: 14, y: 25 }, plain);
        expect(m.result()).toMatchObject({ x: 13, y: 25 });
    });

    it('X y Z bloquean el eje y la misma tecla lo suelta', () => {
        const m = new ModalTransform(start('move'));
        m.pointer({ x: 0, y: 0 }, { x: 14, y: 25 }, plain);
        m.key('x');
        expect(m.result()).toMatchObject({ x: 13, y: 20 });
        m.key('z');
        expect(m.result()).toMatchObject({ x: 10, y: 25 });
        m.key('z');
        expect(m.result()).toMatchObject({ x: 13, y: 25 });
    });

    it('un número tecleado manda sobre el ratón', () => {
        const m = new ModalTransform(start('move'));
        m.pointer({ x: 0, y: 0 }, { x: 90, y: 90 }, plain);
        for (const k of ['z', '2', '.', '5', '-']) m.key(k);
        expect(m.result()).toMatchObject({ x: 10, y: 17.5 });
        for (let i = 0; i < 4; i++) m.key('Backspace');
        expect(m.result().y).toBe(90);
    });

    it('Mayús afina y Ctrl ajusta a la rejilla', () => {
        const m = new ModalTransform(start('move'));
        m.pointer({ x: 0, y: 0 }, { x: 21, y: 20 }, { fine: true, snap: false });
        expect(m.result().x).toBe(11);
        m.pointer({ x: 0, y: 0 }, { x: 21.3, y: 20.2 }, { fine: false, snap: true });
        expect(m.result()).toMatchObject({ x: 11.5, y: 20 });
    });

    it('R: gira alrededor del centro y da la vuelta completa sin saltos', () => {
        const m = new ModalTransform(start('rotate'));
        m.pointer({ x: 500, y: 600 }, null, plain);
        expect(m.result().rotDeg).toBe(120);
        m.pointer({ x: 400, y: 500 }, null, plain);
        m.pointer({ x: 500, y: 400 }, null, plain);
        expect(m.result().rotDeg).toBe(300);
    });

    it('R: las casas del mundo solo giran de 90 en 90', () => {
        const m = new ModalTransform(start('rotate', { rotDeg: 90, rotStep: 90 }));
        m.pointer({ x: 560, y: 590 }, null, plain);
        expect(m.result().rotDeg).toBe(180);
    });

    it('S: alejar el ratón agranda y teclear 2 es el doble', () => {
        const m = new ModalTransform(start('scale'));
        m.pointer({ x: 650, y: 500 }, null, plain);
        expect(m.result().factor).toBe(1.5);
        m.key('2');
        expect(m.result().factor).toBe(2);
    });

    it('Intro confirma, Escape cancela y lo demás se ignora', () => {
        const m = new ModalTransform(start('scale'));
        expect(m.key('Enter')).toBe('confirm');
        expect(m.key('Escape')).toBe('cancel');
        expect(m.key('q')).toBe('ignored');
        expect(m.key('x')).toBe('ignored');
    });
});
