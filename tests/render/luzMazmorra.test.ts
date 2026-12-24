import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import dungeon from '../../data/dungeon.json';
import { MAX_SCENE_LIGHTS } from '../../src/render/sceneLights';

type Rgb = [number, number, number];
const themes = Object.entries(dungeon.themes as unknown as Record<string, { torchColor?: Rgb; floor?: Rgb }>).filter(
    ([, t]) => t && typeof t === 'object',
);

// Creador, 2026-12-24: «las texturas de los pisos no cambian al pasar una fuente de luz clara …
// y las antorchas deben ser un fuego mas claro no tan rojo».
describe('luz de las mazmorras', () => {
    it('ningún fuego es rojo: el verde llega al menos a tres cuartos del rojo', () => {
        const fires: Rgb[] = [dungeon.light.torch.color as Rgb];
        for (const [, t] of themes) if (t.torchColor) fires.push(t.torchColor);
        expect(fires.length).toBeGreaterThan(5);
        for (const [r, g] of fires) expect(g).toBeGreaterThanOrEqual(r * 0.75);
    });

    it('el material congelado admite todas las luces y el color del tema va en él, no en la instancia', () => {
        expect(MAX_SCENE_LIGHTS).toBeGreaterThanOrEqual(10);
        const src = readFileSync('src/render/dungeonView.ts', 'utf8');
        const mat = src.slice(src.indexOf('m.maxSimultaneousLights'));
        expect(mat.indexOf('m.maxSimultaneousLights')).toBeLessThan(mat.indexOf('m.freeze()'));
        expect(src).toContain("mat(scene, 'dFloorMat', th.floor)");
    });
});
