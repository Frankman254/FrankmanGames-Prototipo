import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { excludedBuildInput } from '../../scripts/checkPublishable.mjs';
import viteConfig from '../../vite.config';

const root = process.cwd();

describe('RJ-37: exclusión de archivos de trabajo del build', () => {
    it('rechaza entradas de work, reference_assets y arte/omp-*', () => {
        expect(excludedBuildInput(`${resolve(root, 'work/junie-rj37/canary.png')}?import`, root)).toBe('work');
        expect(excludedBuildInput(resolve(root, 'reference_assets/canary.png'), root)).toBe('reference_assets');
        expect(excludedBuildInput(resolve(root, 'arte/omp-blender/canary.blend'), root)).toBe('arte/omp-*');
    });

    it('no confunde nombres parecidos ni arte final con rutas excluidas', () => {
        expect(excludedBuildInput(resolve(root, 'workshop/data.json'), root)).toBeNull();
        expect(excludedBuildInput(resolve(root, 'arte/blender/modelo.blend'), root)).toBeNull();
        expect(excludedBuildInput(resolve(root, 'assets/models/modelo.glb'), root)).toBeNull();
    });

    it('electron-builder solo incluye los artefactos generados y package.json', () => {
        const packageJson = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
        expect(packageJson.build.files).toEqual(['dist/**', 'dist-electron/**', 'package.json']);
    });

    it('Vite activa el guardián de entradas y deshabilita la copia implícita de public/', () => {
        expect(viteConfig.publicDir).toBe(false);
        expect(viteConfig.plugins).toEqual(
            expect.arrayContaining([expect.objectContaining({ name: 'package-input-guard' })]),
        );
    });
});
