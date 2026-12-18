// PN1-22: la flora que usaba las piezas genéricas de vegetacion.glb tiene sus modelos de Codex.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import vegetation from '../../data/vegetation.json';

const DIR = join(__dirname, '../../assets/models');
const CODEX_FLORA = ['roble', 'cipres', 'platano', 'cafeto', 'cana', 'arbusto', 'flor', 'cuipo', 'heliconia'] as const;

describe('PN1-22 · flora de Codex', () => {
    it('cada pieza del dispersor tiene sus tres portes con color y dentro del presupuesto', async () => {
        const { parseStaticGlb } = await import('../../src/render/staticModels');
        const raw = readFileSync(join(DIR, 'vegetacion_codex.glb'));
        const mesh = parseStaticGlb(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
        const kinds = vegetation.kinds as Record<string, { pieces: Array<{ piece: string }> }>;
        let pieces = 0;
        for (const kind of CODEX_FLORA)
            for (const size of ['_detalle', '_pequeno', '_grande']) {
                let tris = 0;
                for (const { piece } of kinds[kind]!.pieces) {
                    const m = mesh.get(piece + size);
                    expect(m, piece + size).toBeDefined();
                    expect(m!.colors, piece + size).not.toBeNull();
                    tris += m!.indices.length / 3;
                    pieces++;
                }
                expect(tris, kind + size).toBeLessThanOrEqual(5000);
            }
        expect(mesh.size).toBe(pieces);
    });

    it('los troncos con corteza propia traen coordenadas de textura', async () => {
        const { parseStaticGlb } = await import('../../src/render/staticModels');
        const raw = readFileSync(join(DIR, 'vegetacion_codex.glb'));
        const mesh = parseStaticGlb(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
        for (const piece of ['v_roble_tronco', 'v_cipres_tronco', 'v_cuipo_tronco', 'v_platano_tallo'])
            for (const size of ['_detalle', '_pequeno', '_grande']) expect(mesh.get(piece + size)!.uvs, piece + size).not.toBeNull();
    });
});
