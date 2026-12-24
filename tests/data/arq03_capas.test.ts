// ARQ-03: las capas de datos y lógica no dependen del render ni del DOM.
// `src/data/` validaba los perfiles de spell-fx.json con un tipo importado de
// `src/render/fx/spellProfile.ts`; ahora el tipo vive en `src/data/spellFxTypes.ts`.
// Esta prueba lee los imports reales para que la dependencia no vuelva.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function files(dir: string): string[] {
    return readdirSync(dir).flatMap((n) => {
        const p = join(dir, n);
        return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : [];
    });
}

function imports(path: string): string[] {
    const src = readFileSync(path, 'utf8');
    return [...src.matchAll(/(?:import|export)[^'"]*?from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]!);
}

// `src/camera/types` y `feel` son lógica pura (sin Babylon) que `data/schema.ts` usa como tipo.
const FORBIDDEN = [/\/render\//, /\/ui\//, /\/scenes\//, /^@babylonjs\//];

describe('capas sin render', () => {
    for (const layer of ['src/data', 'src/sim', 'src/rpg']) {
        it(`${layer} no importa render, UI, escenas ni Babylon`, () => {
            const bad: string[] = [];
            for (const f of files(layer))
                for (const i of imports(f)) if (FORBIDDEN.some((re) => re.test(i))) bad.push(`${f} → ${i}`);
            expect(bad).toEqual([]);
        });
    }

    it('src/core no importa nada del juego (ARQ-07)', () => {
        const bad = files('src/core').flatMap((f) => imports(f).filter((i) => !i.startsWith('./')));
        expect(bad).toEqual([]);
    });

    it('el tipo del perfil visual se valida desde data/', () => {
        expect(imports('src/data/spellFxSchema.ts')).toContain('./spellFxTypes');
    });
});
