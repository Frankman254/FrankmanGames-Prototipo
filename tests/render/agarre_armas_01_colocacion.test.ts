// AGARRE-ARMAS-01 (b): el mango cruza la palma y queda en el hueco del puño, sin cambiar de tamaño.
import { describe, expect, it } from 'vitest';
import { GRIP_POSES } from '../../src/render/characters/gripPose';
import {
    HOLD_MODES,
    ORB_LIFT,
    SHIELD_OUT,
    holdBasis,
    HOLD_TILT_DEG,
    holdModeOf,
    holdTiltOf,
    palmToward,
    type HandAxes,
    type HoldMode,
    type V3,
} from '../../src/render/characters/holdPlacement';

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const det = (x: V3, y: V3, z: V3) => dot(cross(x, y), z);

// Una mano con ejes torcidos respecto al hueso y escala de hueso 2 (como un rig en centímetros
// a medias): la base tiene que salir igual de limpia.
const n = (v: V3): V3 => [v[0] / len(v), v[1] / len(v), v[2] / len(v)];
const along = n([0.2, 1, 0.1]);
const palm = n(cross(along, [1, 0, 0]));
const thumb = n(cross(along, palm));
const HAND: HandAxes = { along, palm, thumb, ring: [0.01, 0.07, 0.02], palmCenter: [0, 0.04, 0], unit: 2 };

describe('AGARRE-ARMAS-01 (b): colocación del arma en la mano VRoid', () => {
    it('todo tipo con postura de agarre tiene su modo salvo la ballesta, y nada más', () => {
        const kinds = Object.keys(GRIP_POSES).filter((k) => k !== 'crossbow');
        expect(Object.keys(HOLD_MODES).sort()).toEqual(kinds.sort());
        expect(holdModeOf('crossbow')).toBeNull();
        expect(holdModeOf('none')).toBeNull();
    });

    it('la base es una rotación pura: no estira ni espeja el objeto', () => {
        const cases: Array<[HoldMode, number]> = [['fist', 0], ['fist', 70], ['fist', 80], ['bow', 0], ['shield', 0], ['palm', 0]];
        for (const [mode, tilt] of cases) {
            const { x, y, z } = holdBasis(mode, HAND, tilt);
            for (const v of [x, y, z]) expect(len(v)).toBeCloseTo(1, 9);
            expect(dot(x, y)).toBeCloseTo(0, 9);
            expect(dot(y, z)).toBeCloseTo(0, 9);
            expect(dot(x, z)).toBeCloseTo(0, 9);
            expect(det(x, y, z)).toBeCloseTo(1, 9);
        }
    });

    it('en el puño el mango cruza la palma hacia el pulgar, centrado en el hueco', () => {
        const b = holdBasis('fist', HAND);
        expect(dot(b.y, thumb)).toBeCloseTo(1, 9);
        expect(Math.abs(dot(b.y, along))).toBeLessThan(1e-9);
        // El filo mira a los nudillos.
        expect(dot(b.x, along)).toBeCloseTo(1, 9);
        expect(b.at).toEqual(HAND.ring);
    });

    it('inclinado, el mango sigue en la palma y la punta gira del pulgar hacia los nudillos', () => {
        for (const tilt of [70, 80]) {
            const b = holdBasis('fist', HAND, tilt);
            const r = (tilt * Math.PI) / 180;
            expect(dot(b.y, thumb)).toBeCloseTo(Math.cos(r), 9);
            expect(dot(b.y, along)).toBeCloseTo(Math.sin(r), 9);
            // El mango no sale de la palma: el eje queda en su plano, la cara de la hoja hacia la palma.
            expect(dot(b.y, palm)).toBeCloseTo(0, 9);
            expect(Math.abs(dot(b.z, palm))).toBeCloseTo(1, 9);
            expect(b.at).toEqual(HAND.ring);
        }
    });

    it('cada empuñadura tiene su diagonal y los demás tipos cruzan recto', () => {
        for (const k of Object.keys(HOLD_TILT_DEG)) {
            expect(holdModeOf(k)).toBe('fist');
            expect(holdTiltOf(k)).toBeGreaterThan(0);
            expect(holdTiltOf(k)).toBeLessThan(90);
        }
        for (const k of ['bow', 'shield', 'buckler', 'orb', 'crossbow', 'none']) expect(holdTiltOf(k)).toBe(0);
    });

    // `palm` es ahora la palma de verdad (medida con los dedos). Hasta el 2026-12-23 era el dorso, y
    // estas dos pruebas pedían el signo contrario con el mismo resultado en pantalla para arco y orbe.
    it('el arco cruza la palma con la cuerda hacia el lado de la palma', () => {
        const b = holdBasis('bow', HAND);
        expect(dot(b.y, thumb)).toBeCloseTo(1, 9);
        expect(dot(b.z, palm)).toBeCloseTo(1, 9);
    });

    it('la palma es el lado hacia el que se cierran los dedos, no el que da el índice y el meñique', () => {
        // Mano izquierda de un VRoid medida en Electron (2026-12-23): la normal candidata apuntaba al
        // dorso y la punta del corazón, al cerrarse, iba al lado contrario (curl·palm = -0,95).
        const candidate: V3 = [0, 0, 1];
        const closeMove: V3 = [0.01, -0.03, -0.95];
        expect(palmToward(candidate, closeMove)).toEqual([-0, -0, -1]);
        expect(palmToward(candidate, [0, 0.2, 0.4])).toEqual(candidate);
        // Con esa mano, el escudo mira afuera (lejos de donde se cierran los dedos) y va por fuera del
        // dorso; con la normal sin comprobar quedaba al revés, entre el brazo y el cuerpo.
        const hand: HandAxes = { ...HAND, palm: palmToward(candidate, closeMove), thumb: [1, 0, 0], along: [0, 1, 0] };
        const b = holdBasis('shield', hand);
        expect(dot(b.z, closeMove)).toBeLessThan(0);
        const out: V3 = [b.at[0] - hand.ring[0], b.at[1] - hand.ring[1], b.at[2] - hand.ring[2]];
        expect(dot(out, closeMove)).toBeLessThan(0);
        const raw = holdBasis('shield', { ...hand, palm: candidate });
        expect(dot(raw.z, closeMove)).toBeGreaterThan(0);
    });

    it('el escudo mira hacia el dorso de la mano y va por fuera de él', () => {
        const b = holdBasis('shield', HAND);
        expect(dot(b.z, palm)).toBeCloseTo(-1, 9);
        expect(dot(b.y, thumb)).toBeCloseTo(1, 9);
        const out: V3 = [b.at[0] - HAND.ring[0], b.at[1] - HAND.ring[1], b.at[2] - HAND.ring[2]];
        expect(len(out)).toBeCloseTo(SHIELD_OUT * HAND.unit, 9);
        expect(dot(out, palm)).toBeLessThan(0);
    });

    it('el orbe se queda donde estaba, del lado del dorso (pendiente de revisión)', () => {
        const b = holdBasis('palm', HAND);
        expect(dot(b.y, palm)).toBeCloseTo(-1, 9);
        const up: V3 = [b.at[0] - HAND.palmCenter[0], b.at[1] - HAND.palmCenter[1], b.at[2] - HAND.palmCenter[2]];
        expect(len(up)).toBeCloseTo(ORB_LIFT * HAND.unit, 9);
    });
});

describe('agarre marcado en el modelo (Grip_<arma>)', () => {
    it('el asa del escudo va al hueco del puño y la base del orbe a 2 cm de la palma', () => {
        expect(holdBasis('shield', HAND, 0, true).at).toEqual(HAND.ring);
        const orb = holdBasis('palm', HAND, 0, true).at.map((v, i) => v - HAND.palmCenter[i]!);
        expect(Math.hypot(...orb)).toBeCloseTo(0.02 * HAND.unit, 9);
    });

    it('reconoce el empty suelto y el de una copia de Babylon', async () => {
        const { isGripName } = await import('../../src/render/characters/heldGear');
        for (const n of ['Grip_ambar_orb', 'c:obj_ambar_orb.Grip_ambar_orb', 'c:Grip_ambar_orb']) expect(isGripName(n)).toBe(true);
        expect(isGripName('Agarre_Grip')).toBe(false);
    });
});
