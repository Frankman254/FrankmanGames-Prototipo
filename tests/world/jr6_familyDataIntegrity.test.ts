import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import assetsJson from '../../data/assets.json';
import enemiesJson from '../../data/enemies.json';
import enContentJson from '../../data/i18n/en.content.json';
import { loadGameData } from '../../src/data';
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

interface FamilyArchetype {
    id: string;
    name: string;
}

type WorldArchetypes = Record<string, { _origen?: unknown }>;

function modelProblem(id: string, catalog: AssetCatalog): string | null {
    const entry = catalog.assets[`enemy.${id}`];
    if (!entry) return `${id}: falta la entrada enemy.${id} en data/assets.json`;

    const template = entry.template ? catalog.templates[entry.template] : undefined;
    if (entry.template && !template) return `${id}: plantilla desconocida "${entry.template}"`;

    const resolved = { ...template, ...entry };
    if (resolved.kind === 'gltf') {
        const file = resolved.file;
        if (!file || !/^assets\/models\/.+\.glb$/.test(file) || file.split('/').includes('..')) {
            return `${id}: archivo GLB inválido "${file ?? ''}"`;
        }
        const path = join(ROOT, file);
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

function familyProblems(
    enemy: FamilyArchetype,
    archetypes: WorldArchetypes,
    translations: Record<string, unknown>,
    catalog: AssetCatalog,
): string[] {
    const problems: string[] = [];
    const origin = archetypes[enemy.id]?._origen;
    if (typeof origin !== 'string' || !origin.trim()) {
        problems.push(`${enemy.id}: falta _origen`);
    } else if (!archetypes[origin]) {
        problems.push(`${enemy.id}: _origen apunta al arquetipo inexistente "${origin}"`);
    }

    const englishName = translations[enemy.name];
    if (typeof englishName !== 'string' || !englishName.trim()) {
        problems.push(`${enemy.id}: falta el nombre en inglés para "${enemy.name}"`);
    }

    const missingModel = modelProblem(enemy.id, catalog);
    if (missingModel) problems.push(missingModel);
    return problems;
}

describe('J-R6: integridad de datos de las familias', () => {
    it('cada arquetipo con family tiene origen, nombre en inglés y modelo declarado', () => {
        const familyArchetypes = Object.values(loadGameData().rpg.enemies).filter((enemy) => enemy.family);
        const archetypes = (enemiesJson as unknown as { archetypes: WorldArchetypes }).archetypes;
        const translations = enContentJson as Record<string, unknown>;
        const catalog = assetsJson as unknown as AssetCatalog;
        const problems = familyArchetypes.flatMap((enemy) => familyProblems(enemy, archetypes, translations, catalog));

        expect(familyArchetypes.length, 'no se encontraron arquetipos con family').toBeGreaterThan(0);
        expect(problems, problems.join('\n')).toEqual([]);
    });

    it('detecta origen, traducción y modelo ausentes', () => {
        const problems = familyProblems(
            { id: 'muestra', name: 'Nombre de muestra' },
            { muestra: {} },
            {},
            { templates: {}, assets: {} },
        );

        expect(problems).toEqual([
            'muestra: falta _origen',
            'muestra: falta el nombre en inglés para "Nombre de muestra"',
            'muestra: falta la entrada enemy.muestra en data/assets.json',
        ]);
    });

    it('detecta un origen que no apunta a un arquetipo existente', () => {
        const problems = familyProblems(
            { id: 'muestra', name: 'Nombre de muestra' },
            { muestra: { _origen: 'origen_inexistente' } },
            { 'Nombre de muestra': 'Sample Name' },
            { templates: {}, assets: {} },
        );

        expect(problems).toContain('muestra: _origen apunta al arquetipo inexistente "origen_inexistente"');
    });
});
