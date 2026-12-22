// PERS-PUL-01 (c): una postura de mano por cada tipo de arma y escudo.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BOW_DRAW_POSE, FINGERS, GRIP_POSES, handGrips } from '../../src/render/characters/gripPose';
import { OFFHAND_LOOKS, WEAPON_LOOKS } from '../../src/world/look';

const items = JSON.parse(readFileSync('data/rpg/items.json', 'utf8')) as {
    items: Record<string, { kind: string; slot?: string }>;
};
/** Tipos de objeto que se llevan en la mano: los que `look.ts` sabe dibujar. */
const HELD_KINDS = new Set<string>([...WEAPON_LOOKS, ...OFFHAND_LOOKS].filter((k) => k !== 'none'));

describe('PERS-PUL-01: postura de agarre por tipo de arma', () => {
    it('cada tipo de arma o escudo de items.json y de look tiene su postura', () => {
        const kinds = new Set(Object.values(items.items).map((i) => i.kind).filter((k) => HELD_KINDS.has(k)));
        expect(kinds.size).toBeGreaterThanOrEqual(14);
        for (const k of kinds) expect(GRIP_POSES[k], k).toBeDefined();
        for (const k of HELD_KINDS) expect(GRIP_POSES[k], k).toBeDefined();
    });

    it('los ángulos son de una mano humana (sin dedos al revés ni dislocados)', () => {
        for (const pose of [...Object.values(GRIP_POSES), BOW_DRAW_POSE]) {
            for (const f of FINGERS)
                for (const a of pose.curl[f]) {
                    expect(a).toBeGreaterThanOrEqual(0);
                    expect(a).toBeLessThanOrEqual(f === 'thumb' ? 60 : 95);
                }
            expect(pose.oppose).toBeGreaterThanOrEqual(0);
            expect(pose.oppose).toBeLessThanOrEqual(60);
            expect(Math.abs(pose.wrist.flex)).toBeLessThanOrEqual(30);
            expect(Math.abs(pose.wrist.deviate)).toBeLessThanOrEqual(20);
        }
    });

    it('un mango cierra el puño; el orbe deja la mano abierta en cuenco', () => {
        const closed = (k: string) => GRIP_POSES[k]!.curl.middle[0];
        for (const k of ['sword', 'axe', 'mace', 'dagger', 'greatsword', 'hammer', 'spear', 'staff', 'bow', 'shield', 'buckler'])
            expect(closed(k), k).toBeGreaterThanOrEqual(60);
        expect(closed('orb')).toBeLessThan(40);
        // La ballesta deja el índice estirado junto al gatillo.
        const xb = GRIP_POSES.crossbow!;
        expect(xb.curl.index[0]).toBeLessThan(xb.curl.middle[0] - 40);
    });

    it('cada mano recibe la postura de lo que lleva', () => {
        expect(handGrips('sword', 'none')).toEqual({ R: GRIP_POSES.sword, L: null });
        expect(handGrips('sword', 'shield')).toEqual({ R: GRIP_POSES.sword, L: GRIP_POSES.shield });
        expect(handGrips('dagger', 'dagger')).toEqual({ R: GRIP_POSES.dagger, L: GRIP_POSES.dagger });
        // El arco va en la izquierda; la derecha tensa la cuerda.
        expect(handGrips('bow', 'none')).toEqual({ R: BOW_DRAW_POSE, L: GRIP_POSES.bow });
        expect(handGrips('none', 'none')).toEqual({ R: null, L: null });
        expect(handGrips('none', 'buckler')).toEqual({ R: null, L: GRIP_POSES.buckler });
    });
});
