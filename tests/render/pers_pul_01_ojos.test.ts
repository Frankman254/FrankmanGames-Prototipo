// PERS-PUL-01 (b): el iris de los seis héroes VRoid muestra el color elegido y no negro.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { IRIS_GAIN, IRIS_MEDIAN_SRGB, IRIS_SELF_LIGHT, lightIris, paletteGain, srgbToLinear } from '../../src/render/characters/eyeTint';

const HEROES = ['cazador', 'cazador_f', 'centinela', 'centinela_f', 'oraculo', 'oraculo_f'] as const;
const ALPHA_CUTOFF = 0.22;

interface Glb {
    json: {
        materials: Array<{ name: string; alphaCutoff?: number; pbrMetallicRoughness: { baseColorTexture?: { index: number } } }>;
        textures: Array<{ source: number }>;
        images: Array<{ bufferView: number; mimeType: string }>;
        bufferViews: Array<{ byteOffset?: number; byteLength: number }>;
    };
    bin: Buffer;
}

function readGlb(file: string): Glb {
    const b = readFileSync(file);
    const len = b.readUInt32LE(12);
    const json = JSON.parse(b.subarray(20, 20 + len).toString()) as Glb['json'];
    return { json, bin: b.subarray(20 + len + 8) };
}

/** PNG RGBA de 8 bits sin entrelazar: lo justo para leer la textura del iris. */
function decodeRgba(png: Buffer): { w: number; h: number; px: Uint8Array } {
    const w = png.readUInt32BE(16);
    const h = png.readUInt32BE(20);
    expect(png[24]).toBe(8);
    expect(png[25]).toBe(6);
    const idat: Buffer[] = [];
    for (let o = 8; o < png.length; ) {
        const n = png.readUInt32BE(o);
        const type = png.toString('ascii', o + 4, o + 8);
        if (type === 'IDAT') idat.push(png.subarray(o + 8, o + 8 + n));
        o += 12 + n;
    }
    const raw = inflateSync(Buffer.concat(idat));
    const stride = w * 4;
    const px = new Uint8Array(h * stride);
    for (let y = 0; y < h; y++) {
        const f = raw[y * (stride + 1)] ?? 0;
        for (let x = 0; x < stride; x++) {
            const v = raw[y * (stride + 1) + 1 + x] ?? 0;
            const a = x >= 4 ? (px[y * stride + x - 4] ?? 0) : 0;
            const b = y > 0 ? (px[(y - 1) * stride + x] ?? 0) : 0;
            const c = x >= 4 && y > 0 ? (px[(y - 1) * stride + x - 4] ?? 0) : 0;
            let pred = 0;
            if (f === 1) pred = a;
            else if (f === 2) pred = b;
            else if (f === 3) pred = (a + b) >> 1;
            else if (f === 4) {
                const p = a + b - c;
                const pa = Math.abs(p - a);
                const pb = Math.abs(p - b);
                const pc = Math.abs(p - c);
                pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
            }
            px[y * stride + x] = (v + pred) & 255;
        }
    }
    return { w, h, px };
}

/** Mediana del gris de lo que se ve del ojo (alfa sobre el corte de la máscara). */
function irisMedian(hero: string): number {
    const { json, bin } = readGlb(`assets/models/heroes_vroid/${hero}.glb`);
    const mat = json.materials.find((m) => m.name.endsWith(':eyes'));
    expect(mat, `${hero}: material de ojos`).toBeDefined();
    const tex = mat!.pbrMetallicRoughness.baseColorTexture!.index;
    const img = json.images[json.textures[tex]!.source]!;
    const bv = json.bufferViews[img.bufferView]!;
    const png = bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength);
    const { px } = decodeRgba(Buffer.from(png));
    const cut = (mat!.alphaCutoff ?? ALPHA_CUTOFF) * 255;
    const greys: number[] = [];
    for (let i = 0; i < px.length; i += 4)
        if (px[i + 3]! >= cut) greys.push((px[i]! + px[i + 1]! + px[i + 2]!) / 3);
    greys.sort((p, q) => p - q);
    return greys[greys.length >> 1]!;
}

describe('PERS-PUL-01: color del iris de los héroes VRoid', () => {
    const medians = Object.fromEntries(HEROES.map((h) => [h, irisMedian(h)])) as Record<(typeof HEROES)[number], number>;

    it('la textura del iris es el gris oscuro medido (si cambia, hay que volver a medir la ganancia)', () => {
        for (const h of HEROES) {
            const expected = h.endsWith('_f') ? IRIS_MEDIAN_SRGB.female : IRIS_MEDIAN_SRGB.male;
            expect(Math.abs(medians[h] - expected), h).toBeLessThanOrEqual(4);
        }
    });

    it('con la ganancia, el cuerpo del iris sale con el color elegido (≈1 × tinte), no negro', () => {
        for (const h of HEROES) {
            const k = IRIS_GAIN * srgbToLinear(medians[h] / 255);
            expect(k, h).toBeGreaterThan(0.85);
            expect(k, h).toBeLessThan(1.15);
            // Sin ganancia, el iris se quedaba en una novena parte del color: negro a la vista.
            expect(srgbToLinear(medians[h] / 255), h).toBeLessThan(0.15);
        }
    });

    it('la ganancia solo toca la ranura de ojos de los héroes VRoid', () => {
        expect(paletteGain('eyes', 'assets/models/heroes_vroid/cazador_f.glb')).toBe(IRIS_GAIN);
        expect(paletteGain('hair', 'assets/models/heroes_vroid/cazador_f.glb')).toBe(1);
        expect(paletteGain('eyes', 'assets/models/pnj/otro.glb')).toBe(1);
    });

    it('un castaño oscuro de la paleta sigue siendo castaño y no se quema', () => {
        // 3a2416, el castaño de serie: el cuerpo del iris queda en su propio color, por debajo de 1.
        const brown = [0x3a, 0x24, 0x16].map((v) => srgbToLinear(v / 255) * IRIS_GAIN * srgbToLinear(medians.cazador / 255));
        const [r, g, b] = brown as [number, number, number];
        expect(r).toBeGreaterThan(g);
        expect(g).toBeGreaterThan(b);
        expect(Math.max(r, g, b)).toBeLessThan(0.1);
        expect(r).toBeGreaterThan(0.03);
    });

    it('el iris pasa a iluminado y sin metal, con su textura como algo de luz propia', () => {
        const tex = { name: 'iris' };
        const mat = { unlit: true, metallic: 1 as number | null, roughness: null as number | null, albedoTexture: tex, emissiveTexture: null as unknown };
        lightIris(mat);
        expect(mat).toEqual({ unlit: false, metallic: 0, roughness: 1, albedoTexture: tex, emissiveTexture: tex });
        // Luz propia por debajo de la mitad: de noche se ve el color sin brillar como ojos de gato.
        expect(IRIS_SELF_LIGHT).toBeGreaterThan(0);
        expect(IRIS_SELF_LIGHT).toBeLessThan(0.5);
    });
});
