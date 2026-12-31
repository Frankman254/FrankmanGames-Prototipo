// Botín con piezas de conjunto para los bichos de Navidad y de la cripta que no soltaban ninguna (creador, 2026-12-31:
// «hay bichos en la isla de navidad que no dropean partes de set»). Usa conjuntos que ya existían y no caían en ningún
// sitio. Cifras: PROPUESTA.   node scripts/balance/botinNavidad.mjs   (se puede repetir)
import { readFileSync, writeFileSync } from 'node:fs';

const LOOT = 'data/rpg/loot.json';
const ENEMIES = 'data/rpg/enemies.json';
const { items } = JSON.parse(readFileSync('data/rpg/items.json', 'utf8'));
const doc = JSON.parse(readFileSync(LOOT, 'utf8'));
const own = new Set([
    'navidad_duendes',
    'navidad_duendes_saco',
    'navidad_duendes_jefe',
    'pascua_comparsa',
    'pascua_jefe',
    'cripta_huesos',
]);

const ofSets = (...tests) =>
    Object.entries(items)
        .filter(([, i]) => i.setId && tests.some((t) => t.test(i.setId)))
        .map(([id, i]) => ({ id, dropWeight: i.dropWeight }));
const heft = (e) => e.weight * (items[e.itemId].dropWeight ?? 0);
/** `perKill`: probabilidad de que un monstruo suelte alguna de esas piezas; todas las piezas salen igual. */
function table(note, base, gear, perKill, change = {}) {
    const t = { ...base, ...change };
    // BAL-RECURSO: todos sueltan el tónico de recurso al menos una de cada diez veces, también los jefes.
    const plain = t.entries
        // Las piezas de conjunto que la zona de partida ganó después (`botinZonas.mjs`) no se heredan.
        .filter((e) => !gear.some((g) => g.id === e.itemId) && !items[e.itemId].setId)
        .map((e) => (e.itemId === 'resource_tonic' && perKill > 0.5 ? { ...e, weight: 3 } : e));
    const share = (1 - (1 - perKill) ** (1 / t.rolls)) / t.chance;
    const total = (plain.reduce((a, e) => a + heft(e), 0) * share) / (1 - share);
    const entries = gear.map((g) => ({ itemId: g.id, weight: +(total / gear.length / g.dropWeight).toFixed(3) }));
    return {
        _nota: `PROPUESTA (2026-12-31): ${note}`,
        gold: t.gold,
        rolls: t.rolls,
        chance: t.chance,
        entries: [...plain, ...entries],
    };
}
const T = doc.tables;
const drink = (itemId, weight) => ({ itemId, weight });
const low = [
    drink('minor_health_potion', 2),
    drink('health_potion', 1),
    drink('essence', 1),
    drink('resource_tonic', 9),
];
const duendes = ofSets(/^route_02_/, /^spec_02_/, /^learning_02$/, /^bi_diablico_(sucio|espejo)$/);
const cascabel = ofSets(/^route_03_/, /^spec_03_/, /^learning_03$/, /^bi_diablico_espejo$/);
const pascua = ofSets(/^route_01_/, /^spec_01_/, /^learning_01$/, /^machetero$/);
const tables = {
    navidad_duendes: table('duendes de nivel 45, con conjuntos de nivel 29 a 41.', T.baru_beast, duendes, 0.14),
    navidad_duendes_saco: table('duende cargador, 46; el que más lleva.', T.baru_elite, duendes, 0.25),
    navidad_duendes_jefe: table('Don Cascabelón, 50; conjuntos de nivel 52.', T.baru_elite, cascabel, 0.95, {
        chance: 1,
        gold: { min: 200, max: 350, chance: 1 },
    }),
    pascua_comparsa: table('comparsa de nivel 11 y 12, con conjuntos de nivel 12.', { entries: low }, pascua, 0.14, {
        gold: { min: 12, max: 25, chance: 0.85 },
        rolls: 1,
        chance: 0.4,
    }),
    pascua_jefe: table('Diablo Mayor de la Pascua, 15.', T.chame_elite, pascua, 0.95, { chance: 1 }),
    cripta_huesos: table(
        'bichos de la cripta, 2 y 8.',
        { entries: low },
        ofSets(/^explorer$/, /^storm_apprentice$/),
        0.12,
        { gold: { min: 1, max: 6, chance: 0.6 }, rolls: 1, chance: 0.35 },
    ),
};
const users = {
    nav_duende_monte: 'navidad_duendes',
    nav_duende_honda: 'navidad_duendes',
    nav_duende_saco: 'navidad_duendes_saco',
    don_cascabelon: 'navidad_duendes_jefe',
    pascua_ratero: 'pascua_comparsa',
    pascua_tamborero: 'pascua_comparsa',
    pascua_vejiga: 'pascua_comparsa',
    cripta_guardian: 'pascua_comparsa',
    pascua_mayor: 'pascua_jefe',
    cripta_rata: 'cripta_huesos',
    cripta_bruto: 'cripta_huesos',
};

// Se escribe como texto para no reformatear el resto del archivo: una línea por tabla, al final.
const keep = readFileSync(LOOT, 'utf8')
    .split('\n')
    .filter((l) => !own.has(/^ {4}"(\w+)": \{"_nota"/.exec(l)?.[1]))
    .join('\n');
const end = keep.lastIndexOf('\n  }');
const body = keep.slice(0, end).replace(/,$/, '');
const lines = Object.entries(tables).map(([id, t]) => `    "${id}": ${JSON.stringify(t)}`);
writeFileSync(LOOT, `${body},\n${lines.join(',\n')}${keep.slice(end)}`);

let foes = readFileSync(ENEMIES, 'utf8');
for (const [id, t] of Object.entries(users))
    foes = foes.replace(new RegExp(`("${id}": \\{[^}]*?"lootTable": )"\\w+"`), `$1"${t}"`);
writeFileSync(ENEMIES, foes);
