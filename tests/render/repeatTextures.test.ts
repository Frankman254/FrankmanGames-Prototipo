import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import vegetationJson from '../../data/vegetation.json';
import { mergeCatalogInstances, parseCatalogGlb } from '../../src/render/catalogGeometry';
import {
    barkDiffuse,
    BARK_FOR_KIND,
    isWoodMaterial,
    REPEAT_LAYERS,
    REPEAT_MEAN,
    woodAlpha,
    woodVariant,
} from '../../src/render/repeatTextures';
import { WOOD_GRAIN_GLSL } from '../../src/render/repeatMaterials';

// TEX-INT-01: corteza y madera de muelle de CDX-TEX-01 sobre modelos existentes.
const glb = (name: string): ArrayBuffer => {
    const f = fs.readFileSync(`assets/models/${name}.glb`);
    return f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer;
};

describe('TEX-INT-01: texturas repetibles', () => {
    it('cada capa tiene su PNG y su media', () => {
        const dir = path.resolve(__dirname, '../../assets/textures/repetibles');
        const files = fs.readdirSync(dir).filter((f) => f.endsWith('.png')).map((f) => f.replace('.png', '')).sort();
        expect([...REPEAT_LAYERS].sort()).toEqual(files);
        for (const l of REPEAT_LAYERS) for (const c of REPEAT_MEAN[l]) expect(c).toBeGreaterThan(0.1);
    });

    it('la corteza conserva de media el color que tenía el tronco', () => {
        const kinds = (vegetationJson as { kinds: Record<string, { pieces: Array<{ piece: string; color: number[] }> }> }).kinds;
        for (const [kind, layer] of Object.entries(BARK_FOR_KIND)) {
            const trunk = kinds[kind]!.pieces.find((p) => /_(tronco|raices)$/.test(p.piece));
            expect(trunk, `${kind} tiene tronco`).toBeDefined();
            const rgb = trunk!.color as [number, number, number];
            const d = barkDiffuse(rgb, layer);
            const m = REPEAT_MEAN[layer];
            for (let c = 0; c < 3; c++) expect(d[c]! * m[c]!).toBeCloseTo(rgb[c]!, 6);
        }
        expect(BARK_FOR_KIND['palma']).toBeUndefined();
    });

    it('las piezas de madera de los catálogos quedan marcadas y el resto no', () => {
        expect(isWoodMaterial('camino_madera_clara')).toBe(true);
        expect(isWoodMaterial('camino_piedra_clara')).toBe(false);
        const lib = parseCatalogGlb(glb('caminos_rurales'));
        const fence = lib.get('camino_cerca_2m')!;
        expect(fence.wood && fence.wood.some((w) => w === 1)).toBe(true);
        const stone = lib.get('camino_mojon_piedra')!;
        expect(stone.wood?.some((w) => w === 1) ?? false).toBe(false);
    });

    it('el alfa de vértice codifica la variante de madera y deja 1 en lo demás', () => {
        const lib = parseCatalogGlb(glb('caminos_rurales'));
        const base = { y: 0, z: 0, scale: 1, rotY: 0, tint: 1, slopeX: 0, slopeZ: 0 };
        const m = mergeCatalogInstances([
            { ...base, geometry: lib.get('camino_cerca_2m')!, x: 3 },
            { ...base, geometry: lib.get('camino_mojon_piedra')!, x: 9 },
        ]);
        const alphas = new Set<number>();
        for (let i = 3; i < m.colors.length; i += 4) alphas.add(Math.round(m.colors[i]! * 10) / 10);
        expect(alphas.has(1)).toBe(true);
        expect(alphas.has(woodAlpha(woodVariant(3, 0)))).toBe(true);
        [0.1, 0.2, 0.3].forEach((v, i) => expect(woodAlpha(i)).toBeCloseTo(v, 9));
    });

    it('el shader no toca lo que no es madera', () => {
        expect(WOOD_GRAIN_GLSL).toContain('if (tag > 0.5) return vec3(1.0);');
    });
});
