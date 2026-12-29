import { describe, expect, it } from 'vitest';
import { LIMIT_LAYERS, LIMIT_POINTS, LIMIT_SOLID, limitBank, limitField, limitOrigin } from '../../src/world/limitFog';

describe('neblina de las fronteras (creador, 2026-12-28)', () => {
    const o = limitOrigin(100, 50);
    it('sin límites a la vista no hay niebla', () => {
        expect(limitField(() => false, o.x0, o.z0)).toBeNull();
    });
    it('nunca cae sobre lo que se pisa y se cierra más adentro', () => {
        const f = limitField((x) => x > 100, o.x0, o.z0)!;
        const bank = limitBank(f, (x) => x * 0.1);
        expect(bank.veil.length).toBeGreaterThan(0);
        expect(Math.max(...bank.veil, ...bank.solid)).toBe(bank.fade.length - 1);
        for (const i of bank.solid) expect(bank.fade[i]).toBeGreaterThanOrEqual(LIMIT_SOLID);
        let closed = 0;
        bank.fade.forEach((v, i) => {
            const x = bank.positions[i * 3]!;
            if (x <= 100) expect(v).toBeLessThanOrEqual(0);
            if (v >= 1) closed++;
        });
        expect(closed).toBeGreaterThan(LIMIT_POINTS);
    });
    it('el banco sube como una ladera: cada capa empieza más adentro que su altura no tapa al jugador', () => {
        LIMIT_LAYERS.forEach((l, i) => {
            if (i === 0) return;
            expect(l.from).toBeGreaterThan(LIMIT_LAYERS[i - 1]!.from);
            expect(l.up).toBeLessThan(l.from + 1);
        });
    });
    it('el cuadro salta con el jugador, no lo sigue a cada paso', () => {
        expect(limitOrigin(100, 50)).toEqual(limitOrigin(103, 52));
        expect(limitOrigin(100, 50)).not.toEqual(limitOrigin(130, 50));
    });
});
