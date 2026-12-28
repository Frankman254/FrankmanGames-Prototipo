import { describe, expect, it } from 'vitest';
import { labelInView, stackLabels, topBarCeiling, type StackedLabel, nearShrink } from '../../src/render/labelStack';

const at = (across: number, up: number, extra: Partial<StackedLabel> = {}): StackedLabel => ({
    across,
    up,
    width: 3,
    below: 0.4,
    above: 0.4,
    ...extra,
});

function overlaps(labels: StackedLabel[], lifts: number[]): boolean {
    return labels.some((a, i) =>
        labels.some((b, j) => {
            if (j <= i || Math.abs(a.across - b.across) >= (a.width + b.width) / 2) return false;
            const ua = a.up + lifts[i]!;
            const ub = b.up + lifts[j]!;
            return ua - a.below < ub + b.above - 1e-6 && ub - b.below < ua + a.above - 1e-6;
        }),
    );
}

describe('ROTULOS-02: carteles que no se pisan', () => {
    it('deja en su sitio los que no se tocan', () => {
        expect(stackLabels([at(0, 0), at(5, 0), at(0, 2)])).toEqual([0, 0, 0]);
    });

    it('sube el de arriba, no el de abajo', () => {
        const lifts = stackLabels([at(1, 0.3), at(0, 0)]);
        expect(lifts[1]).toBe(0);
        expect(lifts[0]).toBeGreaterThan(0.5);
    });

    it('respeta el signo de misión que uno lleva encima', () => {
        const labels = [at(0, 0, { above: 1.4 }), at(0.5, 0.9)];
        expect(overlaps(labels, stackLabels(labels))).toBe(false);
    });

    it('sube a quien lleva la moneda si así se mueve menos', () => {
        const lifts = stackLabels([at(0, 0, { above: 1.4 }), at(0.5, 0.2)]);
        expect(lifts[1]).toBe(0);
        expect(lifts[0]).toBeGreaterThan(0.5);
        expect(lifts[0]).toBeLessThan(1.2);
    });

    it('no deja choques en cadena', () => {
        const labels = [at(0, 0), at(2, 0.1), at(1, 0.5), at(-1, 0.2)];
        expect(overlaps(labels, stackLabels(labels, 10))).toBe(false);
    });

    it('en un corro muy apretado no manda el nombre lejos de su dueño', () => {
        const lifts = stackLabels(
            Array.from({ length: 12 }, () => at(0, 0)),
            2,
        );
        for (const l of lifts) expect(l).toBeLessThanOrEqual(2);
    });
});

describe('ROTULOS-03: carteles bajo la barra de arriba', () => {
    // Con 90° de campo, el borde de arriba está a 10; la barra de 36 px tapa los últimos 0,72.
    const ceiling = topBarCeiling(Math.PI / 2, 1000);
    const lift = (...ups: number[]): number[] =>
        stackLabels(
            ups.map((up) => at(0, up, { maxDrop: 1.2 })),
            3,
            ceiling,
        );

    it('baja lo justo el que queda tapado y no toca el que se lee', () => {
        expect(ceiling).toBeCloseTo(9.28);
        expect(lift(8.8)).toEqual([0]);
        expect(lift(9.4)[0]).toBeCloseTo(-0.52);
    });

    it('si uno no cabe encima, el de abajo cede y ninguno se tapa', () => {
        const labels = [at(0, 8.2), at(0.5, 8.4)];
        const lifts = stackLabels(
            labels.map((l) => ({ ...l, maxDrop: 1.2 })),
            3,
            ceiling,
        );
        expect(overlaps(labels, lifts)).toBe(false);
        labels.forEach((l, i) => expect(l.up + lifts[i]! + l.above).toBeLessThanOrEqual(ceiling + 1e-6));
    });

    it('deja en su sitio el de quien ya está fuera de la vista', () => {
        expect(lift(12)).toEqual([0]);
    });
});

describe('ROTULOS-03: carteles cercanos y lejanos', () => {
    // Cámara en el origen que mira hacia +z.
    const view = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

    it('dos carteles en la misma línea de visión se separan aunque estén a distinta distancia', () => {
        const label = (x: number, y: number, z: number): StackedLabel => {
            const v = labelInView(view, { x, y, z });
            const k = v.scale;
            return { across: v.across * k, up: v.up * k, width: 3 * k, below: 0.4 * k, above: 0.4 * k };
        };
        // En metros están a 1,5 de altura uno de otro; en pantalla, uno tapa al otro.
        const labels = [label(0, 1.5, 5), label(0, 3, 10)];
        const lifts = stackLabels(labels);
        expect(Math.max(...lifts)).toBeGreaterThan(0);
        expect(overlaps(labels, lifts)).toBe(false);
    });

    it('lo de detrás de la cámara no cuenta', () => {
        expect(labelInView(view, { x: 0, y: 0, z: -4 }).scale).toBe(0);
    });
});

describe('REVISION-04: carteles pegados a la cámara', () => {
    it('de lejos conservan su tamaño y de cerca no crecen más en pantalla', () => {
        expect(nearShrink(20)).toBe(1);
        expect(nearShrink(11)).toBe(1);
        // Lo que ocupa en pantalla es tamaño entre distancia: igual a 2 que a 4 metros.
        expect(nearShrink(2) / 2).toBeCloseTo(nearShrink(4) / 4);
        expect(nearShrink(-3)).toBe(1);
    });
});
