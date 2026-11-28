#!/usr/bin/env node
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SEX_SUFFIX = { masculino: 'm', femenino: 'f' };

function readJson(root, relativePath, notices) {
    try {
        return JSON.parse(readFileSync(path.join(root, relativePath), 'utf8'));
    } catch (error) {
        notices.push(`${relativePath}: no se pudo leer (${error.message})`);
        return null;
    }
}

function idsFromRecord(document, key, source, notices) {
    const record = document?.[key];
    if (!record || typeof record !== 'object' || Array.isArray(record)) {
        notices.push(`${source}: no contiene el catálogo esperado «${key}»`);
        return [];
    }
    return Object.keys(record);
}

function imageExists(root, relativePath) {
    try {
        return statSync(path.join(root, relativePath)).isFile();
    } catch {
        return false;
    }
}

function family(root, name, source, expected) {
    const images = expected.map((image) => ({
        ...image,
        exists: imageExists(root, image.path),
    }));
    return {
        name,
        source,
        expected: images,
        missing: images.filter((image) => !image.exists),
    };
}

function safeId(id, source, notices) {
    if (typeof id === 'string' && /^[a-z0-9_-]+$/.test(id)) return true;
    notices.push(`${source}: se omitió un ID que no es seguro para una ruta (${String(id)})`);
    return false;
}

export function collectImageCoverage(root = ROOT) {
    const notices = [];
    const classes = readJson(root, 'data/rpg/classes.json', notices);
    const appearance = readJson(root, 'data/appearance.json', notices);
    const npcs = readJson(root, 'data/rpg/npcs.json', notices);
    const enemies = readJson(root, 'data/rpg/enemies.json', notices);
    const zones = readJson(root, 'data/zones.json', notices);

    const heroImages = [];
    for (const classId of idsFromRecord(classes, 'classes', 'data/rpg/classes.json', notices)) {
        if (!safeId(classId, 'data/rpg/classes.json', notices)) continue;
        const genders = appearance?.defaults?.[classId];
        if (!genders || typeof genders !== 'object' || Array.isArray(genders)) {
            notices.push(`data/appearance.json: faltan apariencias para la clase «${classId}»`);
            continue;
        }
        for (const gender of Object.keys(genders)) {
            const suffix = Object.hasOwn(SEX_SUFFIX, gender) ? SEX_SUFFIX[gender] : undefined;
            if (!suffix) {
                notices.push(`data/appearance.json: sexo no reconocido «${gender}» para «${classId}»`);
                continue;
            }
            const id = `${classId}_${suffix}`;
            heroImages.push({ id, path: `assets/portraits/${id}.png` });
        }
    }

    const npcImages = idsFromRecord(npcs, 'npcs', 'data/rpg/npcs.json', notices)
        .filter((id) => safeId(id, 'data/rpg/npcs.json', notices))
        .map((id) => ({ id, path: `assets/portraits/npc_${id}.png` }));
    const enemyImages = idsFromRecord(enemies, 'enemies', 'data/rpg/enemies.json', notices)
        .filter((id) => safeId(id, 'data/rpg/enemies.json', notices))
        .map((id) => ({ id, path: `assets/portraits/enemy_${id}.png` }));

    const zoneIds = Array.isArray(zones?.zones)
        ? zones.zones.map((zone) => zone?.id).filter((id) => safeId(id, 'data/zones.json', notices))
        : (notices.push('data/zones.json: no contiene el catálogo esperado «zones»'), []);
    const loadingImages = zoneIds.map((id) => {
        const file = id === 'crypt' || id === 'cripta' ? 'cripta' : id;
        return { id, path: `assets/art/carga/${file}.jpg` };
    });
    if (!zoneIds.includes('crypt') && !zoneIds.includes('cripta')) {
        loadingImages.push({ id: 'crypt (alias de cripta)', path: 'assets/art/carga/cripta.jpg' });
    }

    return {
        families: [
            family(root, 'Héroes', 'data/rpg/classes.json × data/appearance.json', heroImages),
            family(root, 'PNJ', 'data/rpg/npcs.json', npcImages),
            family(root, 'Enemigos', 'data/rpg/enemies.json', enemyImages),
            family(root, 'Carga', 'data/zones.json y alias crypt de la pantalla de cripta', loadingImages),
            family(root, 'Portada', 'ruta fija usada por la pantalla de título', [
                { id: 'portada', path: 'assets/art/portada/portada.jpg' },
            ]),
        ],
        notices,
    };
}

export function formatImageCoverage(report) {
    const lines = [
        '# Cobertura de imágenes esperadas',
        '',
        'Solo informa: una imagen ausente no produce un error.',
        '',
    ];

    for (const item of report.families) {
        lines.push(`## ${item.name}`);
        lines.push(`Origen de IDs: ${item.source}.`);
        lines.push(
            `Esperadas: ${item.expected.length}; presentes: ${item.expected.length - item.missing.length}; faltantes: ${item.missing.length}.`,
        );
        lines.push('Faltantes:');
        if (item.missing.length === 0) lines.push('- Ninguna.');
        else for (const image of item.missing) lines.push(`- \`${image.path}\` (ID \`${image.id}\`).`);
        lines.push('');
    }

    if (report.notices.length > 0) {
        lines.push('## Avisos de lectura');
        for (const notice of report.notices) lines.push(`- ${notice}`);
        lines.push('');
    }

    return `${lines.join('\n')}\n`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    try {
        process.stdout.write(formatImageCoverage(collectImageCoverage()));
    } catch (error) {
        process.stdout.write(
            `# Cobertura de imágenes esperadas\n\nSolo informa: no se pudo completar la lectura (${error.message}).\n`,
        );
    }
}
