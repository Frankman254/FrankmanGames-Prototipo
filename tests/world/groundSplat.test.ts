import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { worldData } from '../fixtures/overworld';
import { generateHeightField, HeightField } from '../../src/world/terrain';
import { computeGroundSplat, groundAt, litterFromTrees, GROUND_RULES, type GroundInputs } from '../../src/world/groundSplat';
import { GROUND_LAYER_FILES, GROUND_LAYERS, GROUND_TEXTURE_FAMILIES } from '../../src/render/groundTextures';
import { GROUND_SPLAT_GLSL } from '../../src/render/groundMaterial';

// TEX-INT-01: reglas de dónde va cada textura de suelo de CDX-TEX-01.
const base = worldData().terrain;
// Terreno de prueba sin ruido de baldío, sin claros ni charcas: solo cuenta la regla que se mira.
const def = { ...base, paths: [], flatAreas: [], ponds: [], slopeDirt: 50, dirtNoise: { ...base.dirtNoise, threshold: 2 } };
const W = 64;
function field(h: (x: number, z: number) => number): HeightField {
    const heights = new Float32Array((W + 1) * (W + 1));
    for (let j = 0; j <= W; j++) for (let i = 0; i <= W; i++) heights[j * (W + 1) + i] = h(i, j);
    return new HeightField(W, W, 1, heights);
}
const inputs = (hf: HeightField, extra: Partial<GroundInputs> = {}): GroundInputs => ({
    def,
    hf,
    paths: [],
    seaLevel: null,
    litter: [],
    ...extra,
});
// Orden de pesos: pasto, baldío, sendero, arena seca, arena húmeda, hojarasca, roca.
const [GRASS, , PATH, SAND, WET, LITTER, ROCK] = [0, 1, 2, 3, 4, 5, 6];

describe('TEX-INT-01: splat del suelo', () => {
    it('las siete familias suman 255 en cada píxel del terreno real', () => {
        const hf = generateHeightField(base);
        const { a, b } = computeGroundSplat(base, hf, 0, 0, 64, 32, 0);
        for (let i = 0; i < a.length; i += 4) {
            expect(a[i]! + a[i + 1]! + a[i + 2]! + a[i + 3]! + b[i]! + b[i + 1]! + b[i + 2]!).toBe(255);
        }
    });

    it('arena húmeda en la orilla, arena seca encima y pasto más arriba', () => {
        const hf = field((x) => x * 0.1); // 10 cm por metro, mar a cota 0
        const inp = inputs(hf, { seaLevel: 0 });
        expect(groundAt(inp, 1, 30).weights[WET]).toBeGreaterThan(0.9); // 10 cm sobre el agua
        const mid = groundAt(inp, 8, 30).weights; // 80 cm: arena seca
        expect(mid[SAND]).toBeGreaterThan(0.9);
        expect(mid[WET]).toBeLessThan(0.05);
        expect(groundAt(inp, 40, 30).weights[GRASS]).toBeGreaterThan(0.95); // 4 m: ya no hay playa
        // Sin mar no hay arena.
        expect(groundAt(inputs(hf), 1, 30).weights[SAND]).toBe(0);
    });

    it('la transición de arena a pasto es gradual, sin borde duro', () => {
        const hf = field((x) => x * 0.1);
        const inp = inputs(hf, { seaLevel: 0 });
        let prev = 1;
        for (let x = 10; x <= 28; x += 1) {
            const s = groundAt(inp, x, 30).weights[SAND]!;
            expect(prev - s).toBeLessThan(0.2);
            prev = s;
        }
        expect(prev).toBeLessThan(0.05);
    });

    it('roca costera en las pendientes fuertes', () => {
        const steep = groundAt(inputs(field((x) => x * 1.5)), 30, 30).weights;
        expect(steep[ROCK]).toBeGreaterThan(0.9);
        const flat = groundAt(inputs(field(() => 3)), 30, 30).weights;
        expect(flat[ROCK]).toBe(0);
    });

    it('hojarasca bajo la copa y nada fuera de ella', () => {
        const inp = inputs(field(() => 3), { litter: [{ x: 30, z: 30, radius: 4 }] });
        expect(groundAt(inp, 30, 30).weights[LITTER]).toBeGreaterThan(0.5);
        expect(groundAt(inp, 30, 35).weights[LITTER]).toBe(0);
    });

    it('sendero: variante A al centro, B al borde y C en el cruce', () => {
        const paths = [
            { points: [{ x: 0, y: 30 }, { x: 64, y: 30 }], width: 3 },
            { points: [{ x: 30, y: 0 }, { x: 30, y: 64 }], width: 3 },
        ] as unknown as GroundInputs['paths'];
        const inp = inputs(field(() => 3), { paths: [paths[0]!] });
        const centre = groundAt(inp, 10, 30);
        expect(centre.weights[PATH]).toBeGreaterThan(0.9);
        expect(centre.pathVariant).toBeGreaterThan(0.3);
        expect(centre.pathVariant).toBeLessThan(0.7);
        expect(groundAt(inp, 10, 31.4).pathVariant).toBeLessThan(0.2);
        const cross = groundAt(inputs(field(() => 3), { paths }), 30, 30);
        expect(cross.pathVariant).toBeGreaterThan(0.9);
    });

    it('el sendero manda sobre la arena', () => {
        const paths = [{ points: [{ x: 0, y: 30 }, { x: 64, y: 30 }], width: 3 }] as unknown as GroundInputs['paths'];
        const w = groundAt(inputs(field((x) => x * 0.1), { seaLevel: 0, paths }), 8, 30).weights;
        expect(w[PATH]).toBeGreaterThan(0.9);
        expect(w[SAND]).toBeLessThan(0.1);
    });

    it('la hojarasca no pasa del borde de la página (sin costura)', () => {
        const byKind = new Map([
            ['corotu', [{ x: 2, z: 60, scale: 1 }, { x: 64, z: 64, scale: 1 }]],
            ['palma_real', [{ x: 60, z: 60, scale: 1 }]],
        ]);
        const out = litterFromTrees(byKind, 0, 0, 128);
        expect(out).toHaveLength(2);
        expect(out[0]!.radius).toBeCloseTo(2); // a 2 m del borde
        expect(out[1]!.radius).toBeCloseTo(4.5);
    });

    it('los umbrales son coherentes', () => {
        expect(GROUND_RULES.wetNone).toBeLessThan(GROUND_RULES.sandFull);
        expect(GROUND_RULES.sandFull).toBeLessThan(GROUND_RULES.sandNone);
    });
});

describe('TEX-INT-01: texturas y shader', () => {
    it('cada capa del array tiene su archivo en assets/textures/suelo', () => {
        const dir = path.resolve(__dirname, '../../assets/textures/suelo');
        const files = new Set(fs.readdirSync(dir).filter((f) => f.endsWith('.png')).map((f) => f.replace('.png', '')));
        for (const f of GROUND_LAYER_FILES) expect(files.has(f), f).toBe(true);
        expect(GROUND_LAYER_FILES).toHaveLength(GROUND_LAYERS.length);
        expect(GROUND_LAYERS).toHaveLength(GROUND_TEXTURE_FAMILIES.length * 3);
    });

    it('el suelo no lleva textura de pasto: la zona de pasto es tierra (creador, 2026-12-09)', () => {
        expect(GROUND_LAYER_FILES.some((f) => f.startsWith('pasto'))).toBe(false);
        expect(GROUND_TEXTURE_FAMILIES).toContain('tierra');
    });

    it('el shader mezcla variantes y normaliza los pesos', () => {
        expect(GROUND_SPLAT_GLSL).toContain('textureGrad');
        expect(GROUND_SPLAT_GLSL).toMatch(/vec3 groundColor\(vec2 xz\)/);
    });
});

describe('TEX-INT-01: calibración de tono', () => {
    it('cada variante acaba con la media de su familia', async () => {
        const { familyGain, applyGain, layerMean } = await import('../../src/render/groundTextures');
        const layer = (r: number, g: number, b: number) => new Uint8Array([r, g, b, 255, r * 0.8, g * 0.8, b * 0.8, 255]);
        for (const px of [layer(172, 78, 48), layer(120, 110, 60)]) {
            applyGain(px, familyGain([layerMean(px)], [150, 128, 102]));
            const m = layerMean(px);
            expect(m[0]).toBeCloseTo(150, -1);
            expect(m[1]).toBeCloseTo(128, -1);
            expect(m[2]).toBeCloseTo(102, -1);
            // El detalle (la diferencia entre píxeles) se conserva.
            expect(px[0]!).toBeGreaterThan(px[4]!);
        }
    });
});
