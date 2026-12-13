import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import assetsJson from '../../data/assets.json';
import petsJson from '../../data/rpg/pets.json';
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
    if (!entry) return `${id}: falta la entrada pet.${id} en data/assets.json`;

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
    if (resolved.kind === 'procedural') return `${id}: modelo procedural desconocido "${resolved.model ?? ''}"`;
    return `${id}: sin modelo GLB ni modelo procedural declarado`;
}

function iconProblem(id: string, icon: unknown, root = ROOT): string | null {
    if (typeof icon !== 'string' || !icon.trim()) return `${id}: falta el icono declarado en pets.json`;
    if (!/^[a-z0-9_]+$/.test(id)) return `${id}: id inválido para buscar el icono`;

    const file = `assets/icons/pets/${id}.png`;
    const path = join(root, file);
    if (!existsSync(path) || !statSync(path).isFile()) return `${id}: no existe ${file}`;
    return null;
}

describe('JL-471: cobertura de modelos e iconos de mascotas', () => {
    it('cada mascota tiene un modelo existente y un icono PNG existente', () => {
        const pets = (petsJson as unknown as { pets: Record<string, { icon?: unknown }> }).pets;
        const catalog = assetsJson as unknown as AssetCatalog;
        const ids = Object.keys(pets).filter((id) => !id.startsWith('_'));
        const problems = ids.flatMap((id) =>
            [modelProblem(id, catalog.assets[`pet.${id}`], catalog.templates), iconProblem(id, pets[id]?.icon)].filter(
                (problem): problem is string => problem !== null,
            ),
        );

        expect(ids.length).toBeGreaterThan(0);
        expect(problems, `Modelos e iconos de mascotas sin resolver: ${problems.join('; ')}`).toEqual([]);
    });

    it('detecta modelos e iconos ausentes y referencias inválidas', () => {
        expect(modelProblem('muestra', undefined, {})).toContain('falta la entrada pet.muestra');
        expect(modelProblem('muestra', { template: 'no_existe' }, {})).toContain('plantilla desconocida');
        expect(modelProblem('muestra', { kind: 'gltf', file: 'assets/models/no_existe.glb' }, {})).toContain(
            'no existe assets/models/no_existe.glb',
        );
        expect(modelProblem('muestra', { kind: 'gltf', file: 'assets/models/../../fuera.glb' }, {})).toContain(
            'archivo GLB inválido',
        );
        expect(modelProblem('muestra', { kind: 'procedural', model: 'wolf' }, {})).toBeNull();
        expect(modelProblem('muestra', { kind: 'procedural', model: 'desconocido' }, {})).toContain(
            'modelo procedural desconocido',
        );
        expect(iconProblem('pet_ausente', '🐾')).toContain('no existe assets/icons/pets/pet_ausente.png');
        expect(iconProblem('../../fuera', '🐾')).toContain('id inválido');
        expect(iconProblem('pet_sin_icono', '  ')).toContain('falta el icono declarado');
    });
});
