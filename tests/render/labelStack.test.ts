import { describe, expect, it } from 'vitest';
import { stackLabels, type StackedLabel } from '../../src/render/labelStack';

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
