import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const viteNode = fileURLToPath(new URL('../../node_modules/vite-node/vite-node.mjs', import.meta.url));
const probe = fileURLToPath(new URL('./loopLimitProbe.ts', import.meta.url));

describe('límites de los bucles de simulación de balance', () => {
    it.each(['farm', 'fish', 'scenario', 'zone', 'fiel'])(
        '%s rechaza un límite infinito',
        (target) => {
            const result = spawnSync(process.execPath, [viteNode, probe, target], {
                cwd: process.cwd(),
                encoding: 'utf8',
                timeout: 10_000,
            });

            expect(result.error, result.stderr).toBeUndefined();
            expect(result.status, result.stderr).toBe(0);
            expect(result.stdout).toContain('Infinite simulation limit rejected');
        },
        15_000,
    );
});
