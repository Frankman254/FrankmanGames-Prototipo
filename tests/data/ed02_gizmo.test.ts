// ED-02: ajuste del gizmo 3D del editor (mover, girar, escalar).
//
// ARQ-05: antes esta prueba copiaba las fórmulas de gizmo.ts y comprobaba un
// z-index (9999 sobre el 55 del workspace) que el código ya no usa desde
// Babylon 7 (las capas de utilidad son del editor; ver el comentario en
// TransformGizmo). Ahora llama a las funciones reales de `gizmoSnap.ts`, que
// TransformGizmo usa al soltar cada asa.
import { describe, it, expect } from 'vitest';
import { snapMove, snapRotate, snapToGrid, snapUniformScale } from '../../src/ui/editor/gizmoSnap';

const DEG = Math.PI / 180;

describe('ED-02 gizmo snap', () => {
    it('snapToGrid redondea a la rejilla de 0.5', () => {
        const snap = 0.5;
        expect(snapToGrid(1.1, snap)).toBe(1.0);
        expect(snapToGrid(1.4, snap)).toBe(1.5);
        expect(snapToGrid(1.6, snap)).toBe(1.5);
        expect(snapToGrid(1.76, snap)).toBe(2.0);
        expect(snapToGrid(-0.3, snap)).toBe(-0.5);
    });

    it('snapToGrid no mueve si ya está en la rejilla', () => {
        expect(snapToGrid(2.0, 0.5)).toBe(2.0);
        expect(snapToGrid(3.5, 0.5)).toBe(3.5);
    });

    it('snapToGrid con rejilla de 1.0', () => {
        expect(snapToGrid(1.4, 1)).toBe(1.0);
        expect(snapToGrid(1.5, 1)).toBe(2.0);
        expect(snapToGrid(2.5, 1)).toBe(3.0);
    });
});

describe('ED-02 gizmo click vs drag', () => {
    it('un clic sin arrastre no mueve el objeto', () => {
        expect(snapMove({ x: 3.0, z: 4.0 }, { x: 3.0, z: 4.0 }, 0.5)).toBeNull();
        // Un temblor dentro de la misma celda tampoco.
        expect(snapMove({ x: 3.0, z: 4.0 }, { x: 3.1, z: 3.9 }, 0.5)).toBeNull();
    });

    it('un arrastre de una celda mueve el objeto a la celda ajustada', () => {
        expect(snapMove({ x: 3.0, z: 4.0 }, { x: 3.45, z: 4.0 }, 0.5)).toEqual({ x: 3.5, y: 4.0 });
        // Sin posición inicial (no hubo dragStart) siempre se aplica.
        expect(snapMove(null, { x: 1.1, z: 2.2 }, 0.5)).toEqual({ x: 1.0, y: 2.0 });
    });
});

describe('ED-02 gizmo rotation snap', () => {
    it('snapRotate redondea a múltiplos de 15°', () => {
        const deg = (d: number) => snapRotate(0, d * DEG).deg;
        expect(deg(10)).toBe(15);
        expect(deg(20)).toBe(15);
        expect(deg(22)).toBe(15);
        expect(deg(23)).toBe(30);
        expect(deg(0)).toBe(0);
        expect(deg(345)).toBe(345);
        expect(deg(350)).toBe(345);
        expect(deg(-20)).toBe(-15);
    });

    it('steps es la diferencia en pasos de 15° desde el inicio del arrastre', () => {
        expect(snapRotate(30 * DEG, 75 * DEG).steps).toBe(3);
        expect(snapRotate(30 * DEG, 0).steps).toBe(-2);
    });
});

describe('ED-02 gizmo scale snap', () => {
    it('la escala se ajusta a décimas', () => {
        expect(snapUniformScale([1.23, 1, 1], 0.1)).toBeCloseTo(1.2, 10);
        expect(snapUniformScale([1.26, 1, 1], 0.1)).toBeCloseTo(1.3, 10);
        expect(snapUniformScale([0.74, 1, 1], 0.1)).toBeCloseTo(0.7, 10);
        expect(snapUniformScale([1, 1, 1], 0.1)).toBe(1.0);
    });

    it('la escala no baja del mínimo', () => {
        expect(snapUniformScale([0.01, 1, 1], 0.1)).toBe(0.1);
        expect(snapUniformScale([0.04, 0.04, 0.04], 0.1)).toBe(0.1);
    });

    it('con un asa de eje gana el eje que más se alejó de 1', () => {
        expect(snapUniformScale([1.2, 0.5, 1], 0.1)).toBeCloseTo(0.5, 10);
        expect(snapUniformScale([1, 1, 1.8], 0.1)).toBeCloseTo(1.8, 10);
    });

    it('ignora razones no válidas (escala inicial cero o negativa)', () => {
        expect(snapUniformScale([Infinity, NaN, 1.4], 0.1)).toBeCloseTo(1.4, 10);
        expect(snapUniformScale([-2, 0, NaN], 0.1)).toBe(1.0);
    });
});
