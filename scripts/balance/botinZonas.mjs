// Piezas de conjunto en las zonas viejas, de Chame a Ancón (creador, 2026-12-31: «Zonas viejas»). Cada zona suelta
// conjuntos de su nivel, y los que no caían en ningún sitio encuentran el suyo. Lo que cada tabla ya soltaba se queda
// con su peso. Cifras: PROPUESTA.   node scripts/balance/botinZonas.mjs   (se puede repetir)
import { readFileSync, writeFileSync } from 'node:fs';

const LOOT = 'data/rpg/loot.json';
const { items } = JSON.parse(readFileSync('data/rpg/items.json', 'utf8'));
let text = readFileSync(LOOT, 'utf8');
const { tables } = JSON.parse(text);

/** Conjuntos que se reparten por nivel; los demás ya tenían su zona. */
const REPARTIR = /^((route|spec|learning)_\d\d|bi_|pot_)/;
/** Decena de nivel de cada zona: solo suelta piezas de su franja, como el resto de su equipo. */
const zonas = {
    chame: 1,
    boquete: 2,
    cerro_punta: 3,
    baru: 4,
    darien: 5,
    bocas: 6,
    perlas: 7,
    fortuna: 8,
    ancon: 9,
};
/** Probabilidad extra, por monstruo, de que caiga alguna de las piezas añadidas. */
const COMUN = 0.1;
const JEFE = 0.35;
const plan = [
    ...Object.entries(zonas).flatMap(([zona, franja]) =>
        ['beast', 'ranged', 'caster', 'elite'].map((k) => [
            `${zona}_${k}`,
            (i) => Math.floor(i.level / 10) === franja && REPARTIR.test(i.setId),
            k === 'elite' ? JEFE : COMUN,
        ]),
    ),
    // Falta «goblin_veteran» (nivel 4): es del grupo con el que se miden los enfriamientos y cambia su sorteo; ver
    // `docs/ACCIONES_CREADOR.md` (2026-12-31).
    // Los de más de 100 que tampoco caían: en la isla de Navidad, junto a los de su nivel.
    ['navidad_espejos', (i) => /^spec_07_/.test(i.setId) || /^learning_07$/.test(i.setId), 0.03],
    ['navidad_espejos_jefe', (i) => /^learning_08$/.test(i.setId), 0.1],
    ['navidad_cumbre', (i) => /^spec_09_/.test(i.setId) || /^learning_09$/.test(i.setId), 0.03],
    ['navidad_cumbre_jefe', (i) => /^route_10_/.test(i.setId) || /^learning_10$/.test(i.setId), 0.2],
];

const heft = (e) => e.weight * (items[e.itemId].dropWeight ?? 0);
for (const [id, belongs, chance] of plan) {
    const t = tables[id];
    const gear = Object.entries(items).filter(([, i]) => i.setId && belongs(i));
    const added = new Set(gear.map(([k]) => k));
    const base = t.entries.filter((e) => !added.has(e.itemId));
    // Con una o dos piezas en la franja (Boquete) no se amontona toda la probabilidad en ellas.
    const perKill = chance * Math.min(1, gear.length / 3);
    const share = (1 - (1 - perKill) ** (1 / t.rolls)) / t.chance;
    const total = (base.reduce((a, e) => a + heft(e), 0) * share) / (1 - share);
    const fresh = gear.map(([itemId, i]) => ({ itemId, weight: +(total / gear.length / i.dropWeight).toFixed(4) }));
    // Se cambia solo su bloque, para no reformatear el resto: las piezas añadidas van al final, una por línea.
    const from = text.indexOf(`\n    "${id}": {`) + 1;
    const eol = text.indexOf('\n', from);
    if (!text.slice(from, eol).endsWith('{')) {
        const comma = text[eol - 1] === ',' ? ',' : '';
        const line = JSON.stringify({ ...t, entries: [...base, ...fresh] });
        text = `${text.slice(0, from)}    "${id}": ${line}${comma}${text.slice(eol)}`;
        continue;
    }
    const to = text.indexOf('\n      ]', from);
    const mine = (l) => added.has(/^ {8}\{ "itemId": "(\w+)", "weight": [\d.]+ \},?$/.exec(l)?.[1]);
    const block = text
        .slice(from, to)
        .split('\n')
        .filter((l) => !mine(l))
        .join('\n')
        .replace(/,$/, '');
    const lines = fresh.map((e) => `        { "itemId": "${e.itemId}", "weight": ${e.weight} }`);
    text = `${text.slice(0, from)}${[block, ...lines].join(',\n')}${text.slice(to)}`;
}
// Ninguna pieza puede quedar dos veces en su tabla.
for (const [id, t] of Object.entries(JSON.parse(text).tables))
    if (new Set(t.entries.map((e) => e.itemId)).size !== t.entries.length && plan.some((p) => p[0] === id))
        throw new Error(`piezas repetidas en ${id}`);
writeFileSync(LOOT, text);
