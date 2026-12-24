// ANIM-CARGA (creador, 2026-12-24): gestos de reposo sin tirones, clips sueltos que entran y salen
// fundidos, y el personaje del título por delante de los modelos del mundo.
import { NullEngine, Quaternion, Scene, TransformNode } from '@babylonjs/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { gestureWeight } from '../../src/render/characters/gltfCharacter';
import { REST_EVERY, REST_GESTURES, REST_JOINTS, RestGestures, restTurn, WAVE } from '../../src/render/characters/restGestures';
import { giveTurn, holdTurn, turnFree } from '../../src/render/modelContainer';

describe('gestos de reposo', () => {
    it('empiezan y acaban en el reposo y no pasan de 260 grados por segundo', () => {
        for (const g of [...REST_GESTURES, WAVE])
            for (const joint of REST_JOINTS) {
                let last = restTurn(g, joint, 0);
                expect(last).toEqual([0, 0, 0]);
                for (let t = 1 / 60; t <= g.seconds + 0.05; t += 1 / 60) {
                    const now = restTurn(g, joint, t);
                    const speed = Math.hypot(...now.map((v, i) => v - last[i]!)) * 60;
                    expect(speed, `${g.id} ${joint} ${t.toFixed(2)}`).toBeLessThan(260);
                    last = now;
                }
                expect(last).toEqual([0, 0, 0]);
            }
    });
    it('solo nombran huesos que el juego sabe mover, con las claves en orden', () => {
        for (const g of [...REST_GESTURES, WAVE]) {
            const t = g.keys.map((k) => k.t);
            expect([...t].sort((a, b) => a - b)).toEqual(t);
            expect(t[t.length - 1]!).toBeLessThan(g.seconds);
            for (const k of g.keys) for (const j of Object.keys(k.turns)) expect(REST_JOINTS).toContain(j);
        }
    });

    function doll() {
        const scene = new Scene(new NullEngine());
        const root = new TransformNode('root', scene);
        const joints = new Map<string, TransformNode>();
        for (const n of REST_JOINTS) {
            const node = new TransformNode(n, scene);
            node.parent = root;
            node.rotationQuaternion = Quaternion.Identity();
            joints.set(n, node);
        }
        return { root, joints };
    }
    it('esperan su turno, no repiten el mismo seguido y se apagan si echa a andar', () => {
        const { root, joints } = doll();
        const r = new RestGestures(root, joints, () => 0.5);
        expect(r.ok).toBe(true);
        r.update(1, true);
        expect(r.playing).toBeNull();
        r.update(REST_EVERY, true);
        const first = r.playing;
        expect(first).not.toBeNull();
        r.update(1.5, true);
        r.apply();
        r.update(0.3, false);
        expect(r.playing).toBeNull();
        r.apply();
        for (const n of joints.values()) expect(n.rotationQuaternion!.equalsWithEpsilon(Quaternion.Identity())).toBe(true);
        r.update(20, true);
        expect(r.playing).not.toBe(first);
    });
    it('sin que el clip escriba, el giro no se acumula', () => {
        const { root, joints } = doll();
        const r = new RestGestures(root, joints);
        r.start('mirar');
        r.update(1.5, true);
        r.apply();
        const once = joints.get('head')!.rotationQuaternion!.clone();
        r.apply();
        expect(joints.get('head')!.rotationQuaternion!.equalsWithEpsilon(once, 1e-6)).toBe(true);
    });
});

it('un clip suelto entra y sale fundido', () => {
    // Peso mínimo, no 0: Babylon no hace avanzar un clip sin peso.
    expect(gestureWeight(0, 1.3)).toBe(0.001);
    expect(gestureWeight(0.6, 1.3)).toBe(1);
    expect(gestureWeight(1.3, 1.3)).toBe(0.001);
    expect(gestureWeight(0.1, 0.2)).toBe(1);
});

describe('turno del personaje del título', () => {
    afterEach(() => {
        giveTurn();
        vi.useRealTimers();
    });
    it('se suelta al estar puesto o, como mucho, al acabar el tope', async () => {
        vi.useFakeTimers();
        let free = 0;
        holdTurn(6000);
        void turnFree().then(() => free++);
        await vi.advanceTimersByTimeAsync(5900);
        expect(free).toBe(0);
        await vi.advanceTimersByTimeAsync(200);
        expect(free).toBe(1);
        holdTurn(6000);
        void turnFree().then(() => free++);
        giveTurn();
        await vi.advanceTimersByTimeAsync(0);
        expect(free).toBe(2);
    });
});
