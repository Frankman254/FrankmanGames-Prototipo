import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../../src/i18n';
import { npcModelAssetId, npcOutfit, npcSignText, npcYawTowardPlayer } from '../../src/render/npcVisualLogic';

describe('npcModelAssetId', () => {
    const assets = { npc: {}, player: {}, npc_diablica_espejo: {} };

    it('uses the configured model when its asset exists', () => {
        expect(npcModelAssetId('npc_diablica_espejo', assets)).toBe('npc_diablica_espejo');
    });

    it('uses the generic NPC model when no model is configured', () => {
        expect(npcModelAssetId(undefined, assets)).toBe('npc');
    });

    it('uses the generic NPC model when the configured asset is missing', () => {
        expect(npcModelAssetId('missing_model', assets)).toBe('npc');
    });
});

describe('npcYawTowardPlayer', () => {
    it('faces east when the player is east', () => {
        expect(npcYawTowardPlayer(0, 0, 1, 0)).toBeCloseTo(0);
    });

    it('faces south when the player is south', () => {
        expect(npcYawTowardPlayer(0, 0, 0, 1)).toBeCloseTo(-Math.PI / 2);
    });

    it('faces west when the player is west', () => {
        expect(npcYawTowardPlayer(0, 0, -1, 0)).toBeCloseTo(-Math.PI);
    });

    it('faces north when the player is north', () => {
        expect(npcYawTowardPlayer(0, 0, 0, -1)).toBeCloseTo(Math.PI / 2);
    });
});

describe('npcSignText', () => {
    afterEach(() => void setLanguage('es'));

    it('pinta el oficio en el idioma actual y cambia la clave al cambiar de idioma', () => {
        const def = { name: 'Eligio Vergara', title: 'Guardaparque' };
        const es = npcSignText(def);
        expect(es).toMatchObject({ name: 'Eligio Vergara', title: 'Guardaparque' });
        setLanguage('en');
        const en = npcSignText(def);
        expect(en).toMatchObject({ name: 'Eligio Vergara', title: 'Park ranger' });
        expect(en.key).not.toBe(es.key);
    });
});

describe('ROPA-VECINOS-01: npcOutfit', () => {
    it('da siempre la misma ropa al mismo vecino, con camisa y pantalón distintos', () => {
        for (const id of ['fisher', 'elder', 'boat_igu', 'crypt_guide']) {
            expect(npcOutfit(id)).toBe(npcOutfit(id));
            expect(npcOutfit(id).cloth).not.toEqual(npcOutfit(id).legs);
        }
    });

    it('la guardia comparte uniforme', () => {
        expect(npcOutfit('castillo_guardia')).toBe(npcOutfit('guard'));
    });
});
