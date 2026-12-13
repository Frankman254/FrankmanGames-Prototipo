import { describe, expect, it } from 'vitest';
import { ambientRingReceivesShadows } from '../../src/render/ambientView';

describe('JL-DET-03: sombras del detalle ambiental', () => {
    it('reserva las sombras dinámicas para las piezas grandes', () => {
        expect(ambientRingReceivesShadows('detail')).toBe(false);
        expect(ambientRingReceivesShadows('prop')).toBe(true);
    });
});
