// Catálogo de piezas del editor de mapas: lee los GLB de `assets/models/` y escribe
// `data/editor/piezas.json` con nombre en español, categoría, medidas y si se choca con ella.
// Uso: node scripts/catalogoPiezas.mjs   (tras añadir o cambiar un modelo de los de abajo)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const DIR = 'assets/models';

/** Hoja de piezas sueltas (un nodo = una pieza): prefijo que se quita del nombre y categoría. */
const SHEETS = {
    naturaleza_modular: ['natural_', null],
    naturaleza_suelo: ['', 'rocas'],
    piedra_rebanada: ['', 'rocas'],
    flora_rebanada: ['', 'plantas'],
    caminos_rurales: ['camino_', 'caminos'],
    costa_modular: ['costa_', 'costa'],
    escenografia_regional: ['escena_', 'costa'],
    navidad: ['', 'navidad'],
    utileria: ['prop_', 'utileria'],
    utileria_cripta: ['crip_', 'cripta'],
    simbolos_istmo: ['simbolo_', 'simbolos'],
    grama_modular: ['', 'pasto'],
};
const KITS = {
    bodega: 'Bodega',
    bosque: 'Bosque',
    casona: 'Casona',
    huaca: 'Huaca',
    lava: 'Lava',
    losa: 'Losa',
    mina: 'Mina',
    osario: 'Osario',
    pantano: 'Pantano',
    tunel: 'Túnel',
};
/** Modelos enteros: nombre y categoría. */
const WHOLE = {
    casa: ['Casa de quincha', 'casas'],
    casa_dorada: ['Casa dorada', 'casas'],
    casa_creador: ['Casa del creador', 'casas'],
    iglesia: ['Iglesia', 'casas'],
    castillo: ['Castillo', 'casas'],
    faro_iguanera: ['Faro', 'casas'],
    taller_pescadores_iguanera_exterior: ['Taller de pescadores', 'casas'],
    trapiche: ['Trapiche', 'casas'],
    pozo: ['Pozo', 'casas'],
    farola: ['Farola', 'utileria'],
    estandarte: ['Estandarte', 'utileria'],
    estandarte_castillo: ['Estandarte del castillo', 'utileria'],
    cofre: ['Cofre de adorno', 'utileria'],
    saco_practica: ['Saco de práctica', 'utileria'],
    lancha: ['Lancha', 'costa'],
};
/** Árboles partidos en copa y tronco: especie → [archivo, nombre, partes, categoría]. */
const TREES = {
    indio: ['arboles_bosque', 'Indio desnudo', ['copa', 'tronco']],
    panama: ['arboles_bosque', 'Árbol Panamá', ['copa', 'tronco']],
    cocotero: ['arboles_costa', 'Cocotero', ['copa', 'tronco']],
    mangle: ['arboles_costa', 'Mangle', ['copa', 'raices']],
    guacimo: ['arboles_costa', 'Guácimo', ['copa', 'tronco']],
    ceiba: ['arboles_costa', 'Ceiba', ['copa', 'tronco']],
    uvero: ['arboles_costa', 'Uvero de playa', ['copa', 'tronco']],
    almendro_playa: ['arboles_costa', 'Almendro de playa', ['copa', 'tronco']],
    palma_real: ['arboles_costa', 'Palma real', ['copa', 'tronco']],
    palma_abanico: ['arboles_costa', 'Palma de abanico', ['copa', 'tronco']],
    roble: ['vegetacion_codex', 'Roble de sabana', ['copa', 'tronco']],
    cipres: ['vegetacion_codex', 'Ciprés', ['copa', 'tronco']],
    cuipo: ['vegetacion_codex', 'Cuipo', ['copa', 'tronco']],
    platano: ['vegetacion_codex', 'Mata de plátano', ['hojas', 'tallo']],
    cafeto: ['vegetacion_codex', 'Cafeto', ['bayas', 'mata']],
    cana: ['vegetacion_codex', 'Caña', ['mata']],
    arbusto: ['vegetacion_codex', 'Arbusto', ['mata']],
    flor: ['vegetacion_codex', 'Flor silvestre', ['petalos', 'tallo']],
    heliconia: ['vegetacion_codex', 'Heliconia', ['bracteas', 'hojas']],
};
const LOW_PLANTS = new Set(['cafeto', 'cana', 'arbusto', 'flor', 'heliconia']);

/** Nombres que no salen bien de su identificador. */
const NAMES = {
    costa_conchas_grupo: 'Grupo de conchas',
    pasto_mata_a: 'Mata de pasto A',
    pasto_mata_b: 'Mata de pasto B',
    pasto_mata_c: 'Mata de pasto C',
    grama_densa: 'Pasto tupido',
    grama_baja: 'Pasto bajo',
    grama_borde: 'Pasto de orilla',
    natural_arbol_sombra: 'Árbol de sombra',
    natural_mata_flor: 'Mata con flores',
    natural_grupo_rocas: 'Grupo de rocas',
    costa_grupo_rocoso: 'Grupo de rocas de costa',
    costa_huellas_olas: 'Marcas de las olas',
    costa_madera_arrasta: 'Madera a la deriva',
    costa_madera_arrastre_curva: 'Madera a la deriva curva',
    costa_madera_arrastre_raices: 'Madera a la deriva con raíces',
    costa_borde_poza: 'Borde de poza',
    costa_mata_duna_grande: 'Mata de duna grande',
    costa_mata_duna_pequena: 'Mata de duna pequeña',
    costa_monticulo_arena: 'Montículo de arena',
    costa_restos_ramas: 'Restos de ramas',
    costa_roca_con_hendidura: 'Roca con hendidura',
    camino_alcantarilla_piedra: 'Alcantarilla de piedra',
    camino_banco_rustico: 'Banco rústico',
    camino_escalones_tierra: 'Escalones de tierra',
    camino_mojon_piedra: 'Mojón de piedra',
    camino_pila_madera: 'Pila de madera',
    camino_puente_tablas_2m: 'Puente de tablas (2 m)',
    camino_puente_tablas_4m: 'Puente de tablas (4 m)',
    camino_cerca_2m: 'Cerca (2 m)',
    camino_cerca_4m: 'Cerca (4 m)',
    camino_cerca_esquina: 'Esquina de cerca',
    escena_bote_carga: 'Bote de carga',
    escena_bote_pasajeros: 'Bote de pasajeros',
    escena_estandarte_plaza: 'Estandarte de plaza',
    escena_muelle_esquina: 'Esquina de muelle',
    escena_muelle_tramo: 'Tramo de muelle',
    escena_poste_direcciones: 'Poste de direcciones',
    escena_puesto_mercado: 'Puesto de mercado',
    prop_farol_poste: 'Farol en poste',
    prop_poste_camino: 'Poste de camino',
    prop_rancho_paja: 'Rancho de paja',
    crip_altar_huaca: 'Altar de huaca',
    crip_ofrenda_oro: 'Ofrenda de oro',
    crip_pila_agua: 'Pila de agua',
    crip_raices_muro: 'Raíces de muro',
    crip_sarcofago_oro: 'Sarcófago de oro',
    crip_telarana_rincon: 'Telaraña de rincón',
    simbolo_aretes_oro: 'Aretes de oro',
    simbolo_estatua_arpia: 'Estatua de la harpía',
    simbolo_monedas_ficticias: 'Monedas',
    arbol_navidad: 'Árbol de Navidad',
    farol_navidad: 'Farol de Navidad',
    muneco_nieve: 'Muñeco de nieve',
    pino_nevado_lejos: null,
    nacimiento: 'Nacimiento',
    raiz_suelo_a: 'Raíz de suelo A',
    raiz_suelo_b: 'Raíz de suelo B',
    raiz_suelo_c: 'Raíz de suelo C',
    piedras_borde_a: 'Piedras de borde A',
    piedras_borde_b: 'Piedras de borde B',
    piedras_borde_c: 'Piedras de borde C',
    roca_costa_a: 'Roca de costa A',
    roca_costa_b: 'Roca de costa B',
    roca_musgo_a: 'Roca con musgo',
    grupo_rocas_bajo: 'Grupo de rocas bajo',
    tocon_raices: 'Tocón con raíces',
    pena_a: 'Peña A',
    pena_b: 'Peña B',
};
const ACCENTS = {
    caido: 'caído',
    arbol: 'árbol',
    tocon: 'tocón',
    tronco: 'tronco',
    raiz: 'raíz',
    raices: 'raíces',
    pequena: 'pequeña',
    pequeno: 'pequeño',
    cajon: 'cajón',
    tinaja: 'tinaja',
    sarcofago: 'sarcófago',
    velon: 'velón',
    porton: 'portón',
    caida: 'caída',
    rustico: 'rústico',
    angosto: 'angosto',
    almacen: 'almacén',
    telarana: 'telaraña',
    craneo: 'cráneo',
    craneos: 'cráneos',
    rincon: 'rincón',
    jarron: 'jarrón',
    baul: 'baúl',
    carbon: 'carbón',
    liquen: 'liquen',
    hongos: 'hongos',
    cristal: 'cristal',
    vagon: 'vagón',
    lampara: 'lámpara',
    idolo: 'ídolo',
    vasija: 'vasija',
};
const human = (id, prefix) => {
    if (id in NAMES) return NAMES[id];
    const words = id.slice(id.startsWith(prefix) ? prefix.length : 0).split('_');
    const text = words.map((w) => (/^[a-d]$/.test(w) ? w.toUpperCase() : (ACCENTS[w] ?? w))).join(' ');
    return text[0].toUpperCase() + text.slice(1);
};

/** Suelo, luces pequeñas, flores: se camina por encima. Lo demás choca. */
const SOFT =
    /pasto|grama|flor|helecho|matorral|arbusto|heliconia|huella|conchas|restos|piedrita|piedras_borde|raiz_suelo|raices_bajas|roca_plana|puente|muelle|escalones|guirnalda|telarana|monedas|aretes|borde_poza|monticulo|mata_|_suelo_|_subida|_bajada|_remate|_marco|raices_muro|regalo/;

const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const mul = (a, b) => {
    const o = new Array(16).fill(0);
    for (let c = 0; c < 4; c++)
        for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return o;
};
const local = (n) => {
    if (n.matrix) return n.matrix;
    const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1];
    const [sx, sy, sz] = n.scale ?? [1, 1, 1];
    const [tx, ty, tz] = n.translation ?? [0, 0, 0];
    return [
        (1 - 2 * (y * y + z * z)) * sx,
        2 * (x * y + z * w) * sx,
        2 * (x * z - y * w) * sx,
        0,
        2 * (x * y - z * w) * sy,
        (1 - 2 * (x * x + z * z)) * sy,
        2 * (y * z + x * w) * sy,
        0,
        2 * (x * z + y * w) * sz,
        2 * (y * z - x * w) * sz,
        (1 - 2 * (x * x + y * y)) * sz,
        0,
        tx,
        ty,
        tz,
        1,
    ];
};
function readGlb(name) {
    const b = readFileSync(`${DIR}/${name}.glb`);
    return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
}
function bounds(g, roots) {
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    const visit = (i, m) => {
        const n = g.nodes[i];
        const w = mul(m, local(n));
        for (const p of n.mesh === undefined ? [] : g.meshes[n.mesh].primitives) {
            const a = g.accessors[p.attributes.POSITION];
            for (let c = 0; c < 8; c++) {
                const v = [0, 1, 2].map((k) => (c & (1 << k) ? a.max[k] : a.min[k]));
                for (let k = 0; k < 3; k++) {
                    const q = w[k] * v[0] + w[4 + k] * v[1] + w[8 + k] * v[2] + w[12 + k];
                    lo[k] = Math.min(lo[k], q);
                    hi[k] = Math.max(hi[k], q);
                }
            }
        }
        for (const c of n.children ?? []) visit(c, w);
    };
    for (const r of roots) visit(r, identity);
    return { lo, hi };
}
const r2 = (v) => Math.round(v * 100) / 100;
/** Medidas simétricas alrededor del origen, que es por donde se gira la pieza. */
const size = ({ lo, hi }) => ({
    w: r2(2 * Math.max(Math.abs(lo[0]), Math.abs(hi[0]))),
    d: r2(2 * Math.max(Math.abs(lo[2]), Math.abs(hi[2]))),
    h: r2(hi[1]),
});

const pieces = [];
const roots = (g) => g.scenes[g.scene ?? 0].nodes;
for (const [model, [prefix, cat]] of Object.entries(SHEETS)) {
    const g = readGlb(model);
    for (const i of roots(g)) {
        const node = g.nodes[i].name;
        const name = human(node, prefix);
        if (!name) continue;
        const c =
            cat ??
            (/arbol|palma/.test(node)
                ? 'arboles'
                : /roca|tronco/.test(node)
                  ? 'rocas'
                  : /pasto/.test(node)
                    ? 'pasto'
                    : 'plantas');
        const category = /^pasto|^grama/.test(node) ? 'pasto' : c;
        pieces.push({
            id: `${model}/${node}`,
            name,
            category,
            parts: [{ model, node }],
            ...size(bounds(g, [i])),
            solid: !SOFT.test(node),
        });
    }
}
for (const [kit, label] of Object.entries(KITS)) {
    const model = `mazmorra_${kit}`;
    if (!existsSync(`${DIR}/${model}.glb`)) continue;
    const g = readGlb(model);
    for (const i of roots(g)) {
        const node = g.nodes[i].name;
        const short = node.replace(`dz_${kit}_`, '').replace(/^prop_/, '');
        const base = human(short, '').replace('int', 'interior').replace('ext', 'exterior');
        pieces.push({
            id: `${model}/${node}`,
            name: `${label}: ${base[0].toLowerCase()}${base.slice(1)}`,
            category: 'mazmorras',
            parts: [{ model, node }],
            ...size(bounds(g, [i])),
            solid: !SOFT.test(node),
        });
    }
}
for (const [model, [name, category]] of Object.entries(WHOLE)) {
    if (!existsSync(`${DIR}/${model}.glb`)) continue;
    const g = readGlb(model);
    pieces.push({ id: model, name, category, parts: [{ model }], ...size(bounds(g, roots(g))), solid: true });
}
for (const [kind, [model, name, parts]] of Object.entries(TREES)) {
    const g = readGlb(model);
    const nodes = parts.map((p) => `v_${kind}_${p}_detalle`);
    const at = nodes.map((n) => roots(g).find((i) => g.nodes[i].name === n));
    if (at.some((i) => i === undefined)) throw new Error(`${model}: faltan nodos de ${kind}`);
    const low = LOW_PLANTS.has(kind);
    const s = size(bounds(g, at));
    const piece = {
        id: `arbol/${kind}`,
        name,
        category: low ? 'plantas' : 'arboles',
        parts: nodes.map((node) => ({ model, node })),
        ...s,
        solid: !low,
    };
    // Se choca con el tronco, no con la copa.
    if (!low) piece.trunk = r2(Math.min(2.4, Math.max(0.6, s.h * 0.07)));
    pieces.push(piece);
}
for (const p of pieces)
    if (/natural_(arbol|palma)|pino_nevado|arbol_navidad/.test(p.id))
        p.trunk = r2(Math.min(2.4, Math.max(0.6, p.h * 0.07)));
if (new Set(pieces.map((p) => p.id)).size !== pieces.length) throw new Error('piezas repetidas');

mkdirSync('data/editor', { recursive: true });
writeFileSync(
    'data/editor/piezas.json',
    `{\n  "_nota": "Generado por scripts/catalogoPiezas.mjs a partir de assets/models. No editar a mano.",\n  "piezas": [\n${pieces
        .map((p) => `    ${JSON.stringify(p)}`)
        .join(',\n')}\n  ]\n}\n`,
);
console.log(`${pieces.length} piezas`);
