// ASSET-FACTORY-02c: la Falcopama simétrica entra como montura aparte y las anteriores se conservan.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { DEV_FALCOPAMA_ID, DEV_FALCOPAMA_V3_ID, DEV_ONLY_ITEM_IDS, grantDevMount } from '../../src/rpg/devMount';
import { Rng } from '../../src/core/rng';

const data = loadGameData();

describe('Falcopama simétrica (pruebas)', () => {
    it('usa el modelo falcopama_v3 con las mismas cifras de montura que la anterior', () => {
        const v1 = data.rpg.items[DEV_FALCOPAMA_ID]!;
        const v3 = data.rpg.items[DEV_FALCOPAMA_V3_ID]!;
        expect(v3).toBeDefined();
        expect(v1.mount!.model).toBe('falcopama');
        expect(v3.mount!.model).toBe('falcopama_v3');
        expect(v3.mount!.model).not.toBe(data.rpg.items['mount_dev_falcopama_v2']!.mount!.model);
        expect({ ...v3.mount, model: 'falcopama' }).toEqual(v1.mount);
        expect(v3.implicit).toEqual(v1.implicit);
        expect(v3.dropWeight).toBe(0);
    });

    it('existen el GLB y su paleta, y los GLB anteriores siguen en su sitio', () => {
        expect(existsSync('assets/models/falcopama_v3.glb')).toBe(true);
        expect(existsSync('assets/models/falcopama.glb')).toBe(true);
        expect(existsSync('assets/models/falcopama_v2.glb')).toBe(true);
        const pal = JSON.parse(readFileSync('data/art/falcopama_v3_variantes.json', 'utf8'));
        for (const v of data.rpg.items[DEV_FALCOPAMA_V3_ID]!.mount!.variants!) expect(pal.variantes[v]).toBeDefined();
    });

    it('solo existe en desarrollo y grantDevMount la deja en la mochila junto a las anteriores', () => {
        expect(DEV_ONLY_ITEM_IDS).toContain(DEV_FALCOPAMA_V3_ID);
        const c = Character.create(data.rpg, 'ember_vanguard', 'Prueba', new Rng(42));
        grantDevMount(c);
        expect(c.inventory.count(DEV_FALCOPAMA_V3_ID)).toBe(1);
        expect(c.inventory.count(DEV_FALCOPAMA_ID)).toBe(1);
    });
});
