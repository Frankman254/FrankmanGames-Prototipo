// ASSET-FACTORY-02: la Falcopama nueva entra como montura aparte y la anterior se conserva.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { DEV_FALCOPAMA_ID, DEV_FALCOPAMA_V2_ID, DEV_ONLY_ITEM_IDS, grantDevMount } from '../../src/rpg/devMount';
import { Rng } from '../../src/core/rng';

const data = loadGameData();

describe('Falcopama nueva (pruebas)', () => {
    it('usa el modelo falcopama_v2 con las mismas cifras de montura que la anterior', () => {
        const v1 = data.rpg.items[DEV_FALCOPAMA_ID]!;
        const v2 = data.rpg.items[DEV_FALCOPAMA_V2_ID]!;
        expect(v2).toBeDefined();
        expect(v1.mount!.model).toBe('falcopama');
        expect(v2.mount!.model).toBe('falcopama_v2');
        expect({ ...v2.mount, model: 'falcopama' }).toEqual(v1.mount);
        expect(v2.implicit).toEqual(v1.implicit);
        expect(v2.dropWeight).toBe(0);
    });

    it('existen el GLB y su paleta, y el GLB anterior sigue en su sitio', () => {
        expect(existsSync('assets/models/falcopama_v2.glb')).toBe(true);
        expect(existsSync('assets/models/falcopama.glb')).toBe(true);
        const pal = JSON.parse(readFileSync('data/art/falcopama_v2_variantes.json', 'utf8'));
        for (const v of data.rpg.items[DEV_FALCOPAMA_V2_ID]!.mount!.variants!) expect(pal.variantes[v]).toBeDefined();
    });

    it('solo existe en desarrollo y grantDevMount la deja en la mochila junto a la anterior', () => {
        expect(DEV_ONLY_ITEM_IDS).toContain(DEV_FALCOPAMA_V2_ID);
        const c = Character.create(data.rpg, 'ember_vanguard', 'Prueba', new Rng(42));
        grantDevMount(c);
        expect(c.inventory.count(DEV_FALCOPAMA_V2_ID)).toBe(1);
        expect(c.inventory.count(DEV_FALCOPAMA_ID)).toBe(1);
    });
});
