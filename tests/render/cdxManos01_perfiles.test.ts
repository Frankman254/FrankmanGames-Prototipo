// CDX-MANOS-01 y CDX-PJ-05: dedos medidos por arma, mano libre y piezas hechas para la izquierda.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { drawsBow, freeProfile, handProfiles, PROFILES } from '../../src/render/characters/gripPose';
import { isLeftPiece } from '../../src/render/characters/skinnedSet';
import { OFFHAND_LOOKS, WEAPON_LOOKS } from '../../src/world/look';

const poses = JSON.parse(readFileSync('data/art/poses_manos.json', 'utf8')) as {
    heroes: Record<string, Record<'R' | 'L', Record<string, Record<string, number[]>>>>;
};

describe('CDX-MANOS-01: dedos medidos', () => {
    it('cada arma y cada escudo tienen perfil', () => {
        for (const k of [...WEAPON_LOOKS, ...OFFHAND_LOOKS]) if (k !== 'none') expect(PROFILES[k], k).toBeDefined();
    });

    it('los seis héroes traen todos los perfiles en las dos manos, con giros válidos', () => {
        const used = new Set([...Object.values(PROFILES), 'cuerda', 'libre', 'accion']);
        expect(Object.keys(poses.heroes)).toHaveLength(6);
        for (const [hero, hands] of Object.entries(poses.heroes))
            for (const side of ['R', 'L'] as const)
                for (const p of used) {
                    const bones = hands[side][p!];
                    expect(Object.keys(bones ?? {}), `${hero} ${side} ${p}`).toHaveLength(15);
                    for (const q of Object.values(bones!)) expect(Math.hypot(...q)).toBeCloseTo(1, 2);
                }
    });

    it('el arco va en la izquierda y la derecha tira de la cuerda', () => {
        expect(handProfiles('bow', 'none')).toEqual({ R: 'cuerda', L: PROFILES.bow });
        expect(handProfiles('none', 'none')).toEqual({ R: null, L: null });
        expect(handProfiles('sword', 'shield')).toEqual({ R: PROFILES.sword, L: PROFILES.shield });
    });

    it('la mano de la cuerda solo la agarra al disparar', () => {
        expect(drawsBow('player:Disparar')).toBe(true);
        expect(drawsBow('Disparar')).toBe(true);
        for (const clip of ['player:Reposo', 'player:Caminar', 'player:Correr', 'player:Lanzar', null]) expect(drawsBow(clip)).toBe(false);
    });

    it('la mano libre descansa al andar y se abre al lanzar; al morir manda el clip', () => {
        expect(['idle', 'walk', 'run'].map(freeProfile)).toEqual(['libre', 'libre', 'libre']);
        expect(freeProfile('cast')).toBe('accion');
        expect(freeProfile('death')).toBeNull();
        expect(freeProfile(null)).toBeNull();
    });
});

describe('CDX-PJ-05: dos bastones', () => {
    it('solo la copia __izq es de la mano izquierda', () => {
        expect(isLeftPiece('player:obj_diablica_espeja_staff__izq')).toBe(true);
        expect(isLeftPiece('player:obj_diablica_espeja_staff__izq_primitive1')).toBe(true);
        expect(isLeftPiece('player:obj_diablica_espeja_staff')).toBe(false);
    });
});
