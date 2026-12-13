import { spawnSync } from 'node:child_process';
import { execPath } from 'node:process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const script = path.join(root, 'scripts/art/coberturaImagenes.mjs');

describe('cobertura de imágenes', () => {
    it('informa las cinco familias y no falla cuando faltan imágenes', () => {
        const result = spawnSync(execPath, [script], { cwd: root, encoding: 'utf8' });

        expect(result.error).toBeUndefined();
        expect(result.status).toBe(0);
        expect(result.stderr).toBe('');
        for (const family of ['Héroes', 'PNJ', 'Enemigos', 'Carga', 'Portada'])
            expect(result.stdout).toContain(`## ${family}`);
        expect(result.stdout).toContain('Faltantes:');
    });
});
