// HADA-01: hada guía. Deambula alrededor del personaje sin patrón ni saltos, vuela al objetivo
// fijado y cambia de color, y la luz sale de ella sólo mientras está a su lado.
import { describe, expect, it } from 'vitest';
import fairyJson from '../../data/fairy.json';
import {
    blendToward,
    fairyColor,
    fairyGoal,
    needsSnap,
    springStep,
    wanderOffset,
    type FairyDef,
    type FairyMotion,
} from '../../src/render/fairyFollow';
import { existsSync, readFileSync } from 'node:fs';

const DEF = fairyJson as unknown as FairyDef;
const PLAYER = { x: 10, y: 2, z: -4 };
const H = 1.8;

describe('HADA-01 hada guía', () => {
    it('el modelo de CDX-HADA-01 está en assets', () => {
        expect(existsSync(`assets/models/${DEF.model}.glb`)).toBe(true);
    });

    it('deambula dentro de su anillo y su franja de altura', () => {
        const w = DEF.wander;
        for (let t = 0; t < 600; t += 0.37) {
            const o = wanderOffset(DEF, t);
            const r = Math.hypot(o.x, o.z);
            expect(r).toBeGreaterThanOrEqual(w.minRadius - 1e-9);
            expect(r).toBeLessThanOrEqual(w.radius + 1e-9);
            expect(o.y).toBeGreaterThanOrEqual(w.heightMin - 1e-9);
            expect(o.y).toBeLessThanOrEqual(w.heightMax + 1e-9);
        }
    });

    it('no es predecible: recorre todo el anillo sin repetir el mismo trazo', () => {
        // Visita los cuatro cuadrantes alrededor del personaje.
        const quads = new Set<number>();
        for (let t = 0; t < 120; t += 0.25) {
            const o = wanderOffset(DEF, t);
            quads.add((o.x >= 0 ? 1 : 0) + (o.z >= 0 ? 2 : 0));
        }
        expect(quads.size).toBe(4);
        // Dos tramos de 10 s separados no coinciden.
        let diff = 0;
        for (let t = 0; t < 10; t += 0.5) {
            const a = wanderOffset(DEF, t);
            const b = wanderOffset(DEF, t + 37.3);
            diff += Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
        }
        expect(diff / 20).toBeGreaterThan(0.3);
    });

    it('no da saltos: la velocidad nunca pasa del tope, aunque el personaje se mueva de golpe', () => {
        const m: FairyMotion = { pos: { ...PLAYER }, vel: { x: 0, y: 0, z: 0 } };
        const dt = 1 / 60;
        let maxStep = 0;
        for (let i = 0; i < 600; i++) {
            const player = i < 300 ? PLAYER : { x: PLAYER.x + 6, y: PLAYER.y, z: PLAYER.z };
            const before = { ...m.pos };
            springStep(m, fairyGoal(DEF, player, H, null, i * dt), DEF.spring.stiffness, DEF.spring.damping, DEF.spring.maxSpeed, dt);
            maxStep = Math.max(maxStep, Math.hypot(m.pos.x - before.x, m.pos.y - before.y, m.pos.z - before.z));
        }
        expect(maxStep).toBeLessThanOrEqual(DEF.spring.maxSpeed * dt + 1e-9);
        // Y acaba cerca del personaje.
        const end = { x: PLAYER.x + 6, z: PLAYER.z };
        expect(Math.hypot(m.pos.x - end.x, m.pos.z - end.z)).toBeLessThan(DEF.wander.radius + 0.6);
    });

    it('con objetivo vuela sobre el enemigo y vuelve al soltarlo', () => {
        const target = { x: 16, z: -4, ground: 2, height: 1.4 };
        const g = fairyGoal(DEF, PLAYER, H, target, 3);
        expect(Math.hypot(g.x - target.x, g.z - target.z)).toBeLessThanOrEqual(DEF.target.radius + 1e-9);
        expect(g.y).toBeGreaterThan(target.ground + target.height);
        const back = fairyGoal(DEF, PLAYER, H, null, 3);
        expect(Math.hypot(back.x - PLAYER.x, back.z - PLAYER.z)).toBeLessThanOrEqual(DEF.wander.radius + 1e-9);
    });

    it('cambia de color al fijar y vuelve al suyo al soltar', () => {
        let b = 0;
        for (let i = 0; i < 120; i++) b = blendToward(b, true, DEF.colorRate, 1 / 60);
        expect(fairyColor(DEF, b)).toEqual(DEF.colors.target);
        for (let i = 0; i < 120; i++) b = blendToward(b, false, DEF.colorRate, 1 / 60);
        expect(fairyColor(DEF, b)).toEqual(DEF.colors.follow);
        expect(DEF.colors.target).not.toEqual(DEF.colors.follow);
    });

    it('si el personaje salta lejos, aparece junto a él', () => {
        expect(needsSnap({ x: PLAYER.x + 40, y: 0, z: PLAYER.z }, PLAYER, 12)).toBe(true);
        expect(needsSnap({ x: PLAYER.x + 1, y: 0, z: PLAYER.z }, PLAYER, 12)).toBe(false);
    });

    it('color normal blanco y luz propia más fuerte que la del personaje en la cripta', () => {
        expect(DEF.colors.follow).toEqual([1, 1, 1]);
        const dungeon = JSON.parse(readFileSync('data/dungeon.json', 'utf8'));
        expect(DEF.light.intensity).toBeGreaterThan(dungeon.light.playerLight.intensity);
    });
    it('la luz es siempre blanca, aunque el cuerpo se tiña al fijar objetivo', () => {
        expect(DEF.light.color).toEqual([1, 1, 1]);
        const view = readFileSync('src/render/fairyView.ts', 'utf8');
        expect(view).toMatch(/color: this\.def\.light\.color/);
    });

    it('el cielo se pinta pegado al plano lejano: sin círculo recortado en el centro', () => {
        // La cúpula mide 4500 m de radio y la cámara de la isla corta a 4200 m.
        const atm = readFileSync('src/render/atmosphere.ts', 'utf8');
        expect(atm).toMatch(/gl_Position\.z = gl_Position\.w \* farDepth;/);
        expect(atm).toMatch(/setFloat\('farDepth'/);
    });
});
