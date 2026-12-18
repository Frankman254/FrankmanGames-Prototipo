// PN1-03 (creador, 2026-12-15): el hada va a la velocidad del personaje y lo orbita,
// aunque corra o vaya montado. Antes el resorte (tope 4,5 m/s) la dejaba atrás.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import fairyJson from '../../data/fairy.json';
import {
    carryWithPlayer,
    fairyGoal,
    springStep,
    type FairyDef,
    type FairyMotion,
    type Vec3,
} from '../../src/render/fairyFollow';

const DEF = fairyJson as unknown as FairyDef;
const H = 1.8;

/** Simula `secs` segundos con el personaje a `speed` m/s en línea recta; devuelve la peor distancia horizontal. */
function run(speed: number, secs: number, carry: boolean): number {
    const dt = 1 / 60;
    let player: Vec3 = { x: 0, y: 0, z: 0 };
    const g0 = fairyGoal(DEF, player, H, null, 0);
    const m: FairyMotion = { pos: { ...g0 }, vel: { x: 0, y: 0, z: 0 } };
    let worst = 0;
    for (let i = 1; i <= secs * 60; i++) {
        const prev = player;
        player = { x: speed * dt * i, y: 0, z: 0 };
        if (carry) carryWithPlayer(m, prev, player);
        const goal = fairyGoal(DEF, player, H, null, i * dt);
        springStep(m, goal, DEF.spring.stiffness, DEF.spring.damping, DEF.spring.maxSpeed, dt);
        if (i > 60) worst = Math.max(worst, Math.hypot(m.pos.x - player.x, m.pos.z - player.z));
    }
    return worst;
}

describe('PN1-03 el hada sigue al personaje', () => {
    it('sin arrastre, a galope se quedaba atrás (el fallo que se corrige)', () => {
        expect(run(12, 10, false)).toBeGreaterThan(5);
    });

    it('corriendo o montado sigue dentro de su anillo', () => {
        const limit = DEF.wander.radius + 0.6;
        for (const speed of [0, 3, 6, 9, 12, 18]) {
            expect(run(speed, 10, true), `a ${speed} m/s`).toBeLessThan(limit);
        }
    });

    it('carryWithPlayer suma exactamente lo que se movió el personaje', () => {
        const m: FairyMotion = { pos: { x: 1, y: 2, z: 3 }, vel: { x: 0, y: 0, z: 0 } };
        const d = carryWithPlayer(m, { x: 0, y: 0, z: 0 }, { x: 0.2, y: -0.1, z: 0.5 });
        expect(d).toEqual({ x: 0.2, y: -0.1, z: 0.5 });
        expect(m.pos.x).toBeCloseTo(1.2);
        expect(m.pos.y).toBeCloseTo(1.9);
        expect(m.pos.z).toBeCloseTo(3.5);
    });

    it('la vista arrastra al hada sólo siguiendo y sin saltos de teletransporte', () => {
        const src = readFileSync('src/render/fairyView.ts', 'utf8');
        expect(src).toMatch(/this\.placed && prev && !target && !needsSnap\(prev, player, 12\)/);
        expect(src).toMatch(/carryWithPlayer\(m, prev, player\)/);
    });
});
