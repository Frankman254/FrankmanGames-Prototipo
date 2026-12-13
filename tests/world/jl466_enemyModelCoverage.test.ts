import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import assetsJson from '../../data/assets.json';
import enemiesJson from '../../data/rpg/enemies.json';
import { PROCEDURAL_MODELS } from '../../src/world/rigs';

const ROOT = join(__dirname, '..', '..');

interface AssetDefinition {
    template?: string;
    kind?: string;
    file?: string;
    model?: string;
}

interface AssetCatalog {
    templates: Record<string, AssetDefinition>;
    assets: Record<string, AssetDefinition>;
}

function modelProblem(
    id: string,
    entry: AssetDefinition | undefined,
    templates: Record<string, AssetDefinition>,
    root = ROOT,
): string | null {
    if (!entry) return `${id}: falta la entrada enemy.${id} en data/assets.json`;

    const template = entry.template ? templates[entry.template] : undefined;
    if (entry.template && !template) return `${id}: plantilla desconocida "${entry.template}"`;

    const resolved = { ...template, ...entry };
    if (resolved.kind === 'gltf') {
        const file = resolved.file;
        if (!file || !/^assets\/models\/.+\.glb$/.test(file) || file.split('/').includes('..')) {
            return `${id}: archivo GLB inválido "${file ?? ''}"`;
        }
        const path = join(root, file);
        if (!existsSync(path) || !statSync(path).isFile()) return `${id}: no existe ${file}`;
        return null;
    }
    if (
        resolved.kind === 'procedural' &&
        typeof resolved.model === 'string' &&
        (PROCEDURAL_MODELS as readonly string[]).includes(resolved.model)
    ) {
        return null;
    }
    if (resolved.kind === 'procedural') return `${id}: respaldo procedural sin modelo declarado`;
    return `${id}: sin modelo GLB ni respaldo declarado`;
}

describe('JL-466: cobertura de modelos de enemigos', () => {
    it('cada enemigo tiene un GLB existente o un respaldo procedural declarado', () => {
        const enemies = (enemiesJson as unknown as { enemies: Record<string, unknown> }).enemies;
        const catalog = assetsJson as unknown as AssetCatalog;
        const ids = Object.keys(enemies).filter((id) => !id.startsWith('_'));
        const problems = ids
            .map((id) => modelProblem(id, catalog.assets[`enemy.${id}`], catalog.templates))
            .filter((problem): problem is string => problem !== null);

        expect(ids.length).toBeGreaterThan(0);
        expect(problems, `Modelos de enemigos sin resolver: ${problems.join('; ')}`).toEqual([]);
    });

    it('acepta un respaldo procedural explícito y rechaza modelos ausentes', () => {
        expect(modelProblem('muestra', { kind: 'procedural', model: 'humanoid' }, {})).toBeNull();
        expect(modelProblem('muestra', { kind: 'procedural', model: 'desconocido' }, {})).toContain(
            'respaldo procedural sin modelo',
        );
        expect(modelProblem('muestra', { kind: 'gltf', file: 'assets/models/no_existe.glb' }, {})).toContain(
            'no existe assets/models/no_existe.glb',
        );
        expect(modelProblem('muestra', { kind: 'gltf', file: 'assets/models/../../fuera.glb' }, {})).toContain(
            'archivo GLB inválido',
        );
        expect(modelProblem('muestra', undefined, {})).toContain('falta la entrada enemy.muestra');
    });
});
