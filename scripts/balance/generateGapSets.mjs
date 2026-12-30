// EQ-HUECOS-01 (creador, 2026-12-30: «Sí, créalos»): los conjuntos y niveles que faltaban en el catálogo.
// Todo es PROPUESTA: cifras a prueba y nombres provisionales.
//
//   node scripts/balance/generateGapSets.mjs
//
// Solo añade o rehace SUS piezas (prefijos mid_, pot_, tetra_, penta_ y RESOURCE_PIECES). Las cifras salen de
// interpolar las bandas vecinas (`route_*` y las armas de metal), que no se tocan. Se puede ejecutar varias veces.
import { readFileSync, writeFileSync } from 'node:fs';
import { ladder } from './setLadders.mjs';

const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const ITEMS = 'data/rpg/items.json';
const SETS = 'data/rpg/sets.json';
const MERCHANTS = 'data/rpg/merchants.json';
const LOOT = 'data/rpg/loot.json';
const EN = 'data/i18n/en.content.json';
const ART = 'data/rpg/itemArt.json';
/** Huecos que se ven puestos en el héroe: toman prestado también el modelo 3D. */
const WORN_SLOTS = new Set(['weapon', 'offhand', 'head', 'back', 'chest', 'waist', 'hands', 'feet', 'amulet']);

const itemsDoc = read(ITEMS);
const setsDoc = read(SETS);
const merchantsDoc = read(MERCHANTS);
const en = read(EN);
const items = itemsDoc.items;
const sets = setsDoc.sets;
const RESOURCE_PIECES = ['aguatero_belt', 'campanario_cape'];
const mine = (id) => /^(mid|pot|tetra|penta)_\d{3}_/.test(id) || RESOURCE_PIECES.includes(id);
for (const id of Object.keys(items)) if (mine(id)) delete items[id];
for (const id of Object.keys(sets)) if (mine(`${id}_`) || mine(id)) delete sets[id];

const texts = {};
const art = {};
const CURVE = read('data/balance/equipmentCurve.json');
const PRIMARIES = ['strength', 'intellect', 'agility', 'flow', 'calm', 'will'];
/** Baja al escalón redondo anterior lo que el redondeo dejó por encima de la curva del creador (EQ-07). */
function underCurve(item) {
    const share = CURVE.elementShare[Math.max(1, item.rolls.filter((r) => PRIMARIES.includes(r.stat)).length)];
    for (const r of item.rolls) {
        const primary = PRIMARIES.includes(r.stat);
        const curve = CURVE.curve[primary ? 'primary' : /^damage\.|^elementalDamage$/.test(r.stat) ? 'damage' : r.stat];
        if (!curve || CURVE.fraction.includes(r.stat)) continue;
        const top = Math.round(curve[0][3] + (curve[1][3] - curve[0][3]) * ((item.level - 1) / 199));
        const cap = top * CURVE.slotFactor[item.slot] * (primary ? share : 1);
        if (r.max <= cap) continue;
        const step = cap >= 100 && r.stat === 'maxHealth' ? 10 : cap >= 20 ? 5 : 1;
        r.max = Math.floor(cap / step) * step;
        r.min = Math.min(r.min, r.max);
    }
}
const add = (id, art_, enName, enDescription, item) => {
    underCurve(item);
    items[id] = item;
    art[id] = art_;
    texts[item.name] = enName;
    texts[item.description] = enDescription;
};

// ---- Bandas de referencia ----
const BANDS = ['03', '04', '05', '06', '07', '08', '09', '10'].map((b) => [b, items[`route_${b}_fire_head`].level]);
/** Las dos bandas que rodean un nivel y cuánto se acerca a la de arriba (por encima de la última, se prolonga). */
function around(level) {
    const i = Math.min(
        BANDS.length - 2,
        BANDS.findIndex(([, l], n) => n < BANDS.length - 1 && level <= BANDS[n + 1][1]) >>> 0,
    );
    const [lo, l0] = BANDS[i];
    const [hi, l1] = BANDS[i + 1];
    return { lo, hi, t: (level - l0) / (l1 - l0) };
}
/** Redondeo del creador: de 20 en adelante de 5 en 5; la vida desde 100, de 10 en 10. */
function nice(stat, v) {
    if (stat === 'critChance' || stat === 'critBonus') return Math.round(v * 100) / 100;
    if (stat === 'maxHealth' && v >= 97.5) return Math.round(v / 10) * 10;
    return v >= 19.5 ? Math.round(v / 5) * 5 : Math.round(v);
}
const roll = (stat, min, max) => {
    const a = nice(stat, min);
    const b = nice(stat, max);
    return { stat, op: 'flat', min: Math.min(a, b), max: b };
};
/** Tirada de una pieza de ruta llevada a un nivel intermedio. */
function routeRoll(level, el, slot, stat) {
    const { lo, hi, t } = around(level);
    const at = (b) => items[`route_${b}_${el}_${slot}`].rolls.find((r) => r.stat === stat);
    const b = at(hi);
    if (!b) return null;
    const a = at(lo) ?? b;
    return { min: a.min + (b.min - a.min) * t, max: a.max + (b.max - a.max) * t };
}
const lerp = (level, field, id) => {
    const { lo, hi, t } = around(level);
    const [a, b] = [items[id(lo)][field], items[id(hi)][field]];
    return Math.round(a + (b - a) * t);
};
const rarityAt = (level) => (level < 100 ? 'rare' : level < 170 ? 'epic' : 'legendary');
const nearest = (level) => BANDS.reduce((a, b) => (Math.abs(b[1] - level) < Math.abs(a[1] - level) ? b : a))[0];

const ELEMENTS = {
    earth: { primary: 'strength', extra: 'tackle', title: 'Tierra Labrada' },
    fire: { primary: 'intellect', extra: 'healingPower', title: 'Fogón Vivo' },
    air: { primary: 'agility', extra: 'escape', title: 'Brisa Alta' },
    water: { primary: 'flow', extra: 'discovery', title: 'Marea Clara' },
    frost: { primary: 'calm', extra: 'slowResist', title: 'Sereno Frío' },
    lightning: { primary: 'will', extra: 'castStability', title: 'Relámpago Lejano' },
};
const SLOTS = ['head', 'chest', 'hands', 'feet', 'ring', 'amulet', 'waist', 'back'];
const ARMOR = ['head', 'chest', 'hands', 'feet'];
const pieceBase = (level, slot, setId) => {
    const model = items[`route_10_fire_${slot}`];
    return (name, description, rolls) => ({
        weight: model.weight,
        name,
        description,
        icon: model.icon,
        kind: model.kind,
        category: model.category,
        slot: model.slot,
        rarity: rarityAt(level),
        level,
        value: lerp(level, 'value', (b) => `route_${b}_fire_${slot}`),
        maxStack: 1,
        ...(setId ? { setId } : {}),
        implicit: [],
        rolls,
        dropWeight: Math.max(
            2,
            lerp(level, 'dropWeight', (b) => `route_${b}_fire_${slot}`),
        ),
    });
};
const mod = (stat, value) => ({ stat, op: 'flat', value });
/** Tirada secundaria de una pieza, en mitad de su curva (`fraction` se guarda en tanto por uno). */
const secondary = (stat, level, slot, key = stat, share = 0.8) => {
    const [lo, hi] = CURVE.curve[key];
    const at = (i) => (lo[i] + ((hi[i] - lo[i]) * (level - 1)) / 199) * CURVE.slotFactor[slot] * share;
    const k = CURVE.fraction.includes(stat) ? 100 : 1;
    const min = Math.max(1, Math.round(at(0)));
    return { stat, op: 'flat', min: min / k, max: Math.max(min, Math.round(at(2))) / k };
};

// Creador, 2026-12-30: conjuntos de 2, 3, 4, 5 y 8 piezas que se combinan (hasta tres a la vez), con el arma dentro de
// algunos. Cada bloque reparte sus huecos de otra manera, para que haya que elegir.
const PLANS = {
    105: [
        ['faena', ['weapon', 'hands', 'ring']],
        ['camino', ['chest', 'waist', 'feet']],
        ['fiesta', ['head', 'amulet', 'back']],
    ],
    125: [
        ['camino', ['head', 'chest', 'hands', 'feet', 'back']],
        ['fiesta', ['ring', 'amulet', 'waist']],
    ],
    145: [
        ['faena', ['weapon', 'head', 'hands', 'feet']],
        ['camino', ['chest', 'waist', 'back']],
        ['fiesta', ['ring', 'amulet']],
    ],
    165: [
        ['faena', ['weapon', 'hands', 'waist', 'feet', 'back']],
        ['camino', ['head', 'chest']],
        ['fiesta', ['ring', 'amulet']],
    ],
    185: [['gala', SLOTS]],
};
const ROLE_NAMES = {
    faena: ['faena', 'work'],
    camino: ['camino', 'road'],
    fiesta: ['fiesta', 'feast'],
    gala: ['gala', 'gala'],
};
/** Resistencia de paso: los dos elementos que siguen al propio. */
const others = (el) => {
    const all = Object.keys(ELEMENTS);
    const i = all.indexOf(el);
    return [all[(i + 1) % 6], all[(i + 2) % 6]];
};

// ---- 1. Bloques intermedios: seis elementos × ocho huecos, más armas y escudo ----
const BLOCKS = [
    {
        level: 105,
        place: 'Valle de Antón',
        placeEn: 'Antón Valley',
        flavor: ['Se curtió en la neblina del cráter. Todavía gotea.', 'Cured in the crater mist. It still drips.'],
        metal: ['tumbaga', 'Tumbaga'],
        weaponFlavor: [
            'Mitad oro, mitad cobre, y no se avergüenza de ninguna.',
            'Half gold, half copper, ashamed of neither.',
        ],
        from: ['marea', 'ambar', -0.5],
    },
    {
        level: 125,
        place: 'Isla Iguana',
        placeEn: 'Iguana Island',
        flavor: [
            'Las fragatas se robaron el primer juego. Este es el segundo.',
            'Frigatebirds stole the first set. This is the second.',
        ],
        metal: ['jaspe', 'Jasper'],
        weaponFlavor: [
            'Piedra que pulió el río. El herrero solo puso el mango.',
            'River-polished stone. The smith only added the grip.',
        ],
        from: ['marea', 'ambar', 0.5],
    },
    {
        level: 145,
        place: 'Cerro Hoya',
        placeEn: 'Hoya Peak',
        flavor: [
            'Subió al cerro sin estrenar y bajó con historia.',
            'It went up the mountain new and came down with a story.',
        ],
        metal: ['azabache', 'Jet'],
        weaponFlavor: [
            'Adentro lleva una noche sin luna. Por eso no hace ruido.',
            'There is a moonless night inside. That is why it makes no noise.',
        ],
        from: ['ambar', 'carbon', 0.5],
    },
    {
        level: 165,
        place: 'Río Sambú',
        placeEn: 'Sambú River',
        flavor: ['Vino en piragua, bajo hojas de plátano.', 'It came by dugout, under plantain leaves.'],
        metal: ['amatista', 'Amethyst'],
        weaponFlavor: [
            'Alguien partió una piedra del camino y adentro estaba esto.',
            'Someone cracked a stone on the trail and this was inside.',
        ],
        from: ['carbon', 'niquel', 0.5],
    },
    {
        level: 185,
        place: 'Punta Burica',
        placeEn: 'Burica Point',
        flavor: [
            'Viene de donde se acaba el camino y la gente sigue.',
            'It comes from where the road ends and people keep walking.',
        ],
        metal: ['ónix', 'Onyx'],
        weaponFlavor: [
            'Si ves tu reflejo, estás demasiado cerca.',
            'If you can see your reflection, you are too close.',
        ],
        from: ['niquel', 'renio', 0.5],
    },
];
const WEAPONS = [
    'sword',
    'axe',
    'mace',
    'greatsword',
    'hammer',
    'spear',
    'dagger',
    'bow',
    'crossbow',
    'staff',
    'wand',
    'orb',
    'shield',
];
// Cambian espíritu y algo de vida por crítico: por eso no son «la misma ruta, un poco más arriba».
const MID_HEALTH = 0.85;
// Crítico en una sola pieza, en mitad de la curva del creador (EQ-07: al 200, «mín. 3–5 % / máx. 6–10 %»).
const critRoll = (level, slot) => {
    const [lo, hi] = CURVE.curve.critChance;
    const at = (i) => ((lo[i] + lo[i + 1]) / 2) * (1 - level / 200) + ((hi[i] + hi[i + 1]) / 2) * (level / 200);
    const k = CURVE.slotFactor[slot] / 100;
    return roll('critChance', at(0) * k, at(2) * k);
};
for (const b of BLOCKS) {
    const setBand = nearest(b.level);
    for (const [el, e] of Object.entries(ELEMENTS)) {
        const base = `mid_${b.level}_${el}`;
        const roleOf = (slot) => PLANS[b.level].find(([, slots]) => slots.includes(slot))[0];
        for (const slot of SLOTS) {
            const r = (stat, k = 1) => {
                const x = routeRoll(b.level, el, slot, stat);
                return x ? [roll(stat, x.min * k, x.max * k)] : [];
            };
            const model = items[`route_08_${el}_${slot}`];
            const name = model.name.replace('Perlas de Coiba', b.place);
            add(
                `${base}_${slot}`,
                `route_${setBand}_${el}_${slot}`,
                en[model.name].replace('Coiba Pearls', b.placeEn),
                b.flavor[1],
                pieceBase(b.level, slot, `${base}_${roleOf(slot)}`)(name, b.flavor[0], [
                    ...r(e.primary),
                    ...r('maxHealth', MID_HEALTH),
                    ...(slot === 'hands' ? [critRoll(b.level, slot)] : []),
                    ...r(e.extra),
                    ...r(`damage.${el}`),
                    ...r(`resist.${el}`),
                    ...(slot === 'amulet' ? [secondary('critBonus', b.level, slot)] : []),
                    ...(slot === 'waist' || slot === 'chest' ? [secondary('ward', b.level, slot)] : []),
                    ...(slot === 'back'
                        ? others(el).map((o) => secondary(`resist.${o}`, b.level, slot, 'resist', 0.5))
                        : []),
                ]),
            );
        }
        for (const [role, slots] of PLANS[b.level]) {
            const [es, english] = ROLE_NAMES[role];
            const setName = `de ${b.place}: ${e.title} (${es})`;
            texts[setName] = `${en[sets[`route_08_${el}`].name].replace('Coiba Pearls', b.placeEn)} (${english})`;
            sets[`${base}_${role}`] = {
                name: setName,
                bonuses: ladder({ role, size: slots.length, level: b.level, el, primary: e.primary, extra: e.extra }),
            };
        }
    }
    const [lo, hi, t] = b.from;
    for (const w of WEAPONS) {
        const [x, y] = [items[`${lo}_${w}`], items[`${hi}_${w}`]];
        const mix = (p, q) => p + (q - p) * t;
        const rolls = y.rolls
            .filter((r) => r.stat !== 'ward')
            .map((r) => {
                const a = x.rolls.find((k) => k.stat === r.stat) ?? r;
                return roll(r.stat, mix(a.min, r.min), mix(a.max, r.max));
            });
        const weapon = y.weapon && {
            ...y.weapon,
            min: Math.round(mix(x.weapon.min, y.weapon.min)),
            max: Math.round(mix(x.weapon.max, y.weapon.max)),
        };
        const loMetal = x.name.split(' de ').pop();
        const model = structuredClone(x);
        delete model.weapon;
        add(`mid_${b.level}_${w}`, `${lo}_${w}`, `${en[x.name].split(' of ')[0]} of ${b.metal[1]}`, b.weaponFlavor[1], {
            ...model,
            name: x.name.replace(loMetal, b.metal[0]),
            description: b.weaponFlavor[0],
            rarity: rarityAt(b.level),
            level: b.level,
            value: Math.round(mix(x.value, y.value)),
            implicit: x.implicit.map((m) => ({
                ...m,
                value: nice(m.stat, mix(m.value, y.implicit.find((k) => k.stat === m.stat)?.value ?? m.value)),
            })),
            rolls: w === 'shield' ? [...rolls, secondary('ward', b.level, 'offhand', 'ward', 1)] : rolls,
            ...(weapon ? { weapon } : {}),
            // El arma del elemento cuenta para el conjunto de faena; el jugador elige cuál de ellas lleva.
            ...(weapon && PLANS[b.level].some(([, slots]) => slots.includes('weapon'))
                ? { setId: `mid_${b.level}_${weapon.element}_faena` }
                : {}),
        });
    }
}

// ---- 2. Potencia: sirve a cualquier elemento, con daño a todos (EQ-07) ----
// Ocupan anillo, amuleto, cinturón y capa para poder combinarse con las armaduras de Ánimo, Precisión o de varios elementos.
// Con 0,85 la mezcla Precisión + Potencia pegaba hasta un 33 % más que la mejor de antes.
const POWER_SHARE = 0.5;
const POWER_DAMAGE = 0.5;
const POWER_SETS = [
    [
        65,
        'del Trapiche Viejo',
        'of the Old Sugar Mill',
        'Huele a guarapo. Trae fuerza para lo que toque.',
        'It smells of cane juice. Strength for whatever comes.',
    ],
    [
        85,
        'de la Caldera',
        'of the Cauldron',
        'Hirvió una semana entera y salió con carácter.',
        'It boiled for a whole week and came out with character.',
    ],
    [
        105,
        'del Tambor Mayor',
        'of the Lead Drum',
        'Cuando suena este, los demás esperan.',
        'When this one sounds, the others wait.',
    ],
    [
        125,
        'de la Fragua Honda',
        'of the Deep Forge',
        'Salió de una fragua bajo tierra, para no despertar al pueblo.',
        'Forged underground so as not to wake the town.',
    ],
    [
        145,
        'de la Marejada',
        'of the Heavy Swell',
        'Empuja primero y pregunta después.',
        'It pushes first and asks later.',
    ],
    [
        165,
        'del Cerro Tute',
        'of Tute Hill',
        'El viento de allá arriba no discute con nadie.',
        'The wind up there argues with nobody.',
    ],
    [
        185,
        'de Punta Mala',
        'of Punta Mala',
        'Los barcos le dan la vuelta al lugar. Tú lo llevas encima.',
        'Ships steer around it. You wear it.',
    ],
];
const POWER_SLOTS = [
    ['ring', 'Anillo', 'Ring'],
    ['amulet', 'Amuleto', 'Amulet'],
    ['waist', 'Cinturón', 'Belt'],
    ['back', 'Capa', 'Cape'],
];
/** Media de la primaria de los seis elementos en un hueco. */
const meanPrimary = (level, slot) => {
    const all = Object.entries(ELEMENTS).map(([el, e]) => routeRoll(level, el, slot, e.primary));
    const mean = (k) => all.reduce((s, r) => s + r[k], 0) / all.length;
    return { min: mean('min'), max: mean('max') };
};
for (const [level, name, nameEn, es, english] of POWER_SETS) {
    const base = `pot_${String(level).padStart(3, '0')}_power`;
    // Unos niveles van en dos parejas que se combinan con lo que sea; otros, en un juego de cuatro.
    const pairs = [65, 105, 145].includes(level);
    const setOf = (slot) => (pairs ? `${base}_${slot === 'ring' || slot === 'amulet' ? 'alhaja' : 'abrigo'}` : base);
    for (const [slot, word, wordEn] of POWER_SLOTS) {
        const p = meanPrimary(level, slot);
        const dmg = routeRoll(level, 'fire', slot, 'damage.fire');
        const hp = routeRoll(level, 'fire', slot, 'maxHealth');
        add(
            `${base}_${slot}`,
            `route_${nearest(level)}_fire_${slot}`,
            `${wordEn} ${nameEn}`,
            english,
            pieceBase(level, slot, setOf(slot))(`${word} ${name}`, es, [
                roll('power', p.min * POWER_SHARE, p.max * POWER_SHARE),
                roll('maxHealth', hp.min, hp.max),
                roll('elementalDamage', dmg.min * POWER_DAMAGE, dmg.max * POWER_DAMAGE),
                ...(slot === 'amulet' ? [critRoll(level, slot)] : []),
                ...(slot === 'waist' || slot === 'back' ? [roll('spirit', level / 8, level / 4)] : []),
                ...(slot === 'waist' ? [secondary('ward', level, slot)] : []),
                ...(slot === 'back'
                    ? Object.keys(ELEMENTS).map((o) => secondary(`resist.${o}`, level, slot, 'resist', 0.3))
                    : []),
            ]),
        );
    }
    const kits = pairs
        ? [
              [`${base}_alhaja`, `${name} (alhajas)`, `${nameEn} (jewels)`],
              [`${base}_abrigo`, `${name} (abrigo)`, `${nameEn} (cloak and belt)`],
          ]
        : [[base, name, nameEn]];
    for (const [id, kitName, kitNameEn] of kits) {
        texts[kitName] = kitNameEn;
        sets[id] = { name: kitName, bonuses: ladder({ role: 'power', size: pairs ? 2 : 4, level }) };
    }
}

// ---- 3. Cuatro y cinco elementos: se cede primaria, no daño fijo ni vida (EQ-07) ----
const MULTI = [
    [
        'tetra_160_vientos',
        160,
        ['earth', 'fire', 'air', 'water'],
        'de los Cuatro Vientos',
        'of the Four Winds',
        'Cada costura mira a un lado distinto. Ninguna se equivoca.',
        'Every seam faces a different way. None of them is wrong.',
    ],
    [
        'penta_160_quebradas',
        160,
        ['fire', 'air', 'water', 'frost', 'lightning'],
        'de las Cinco Quebradas',
        'of the Five Creeks',
        'Cinco aguas pasaron por aquí y cada una dejó algo.',
        'Five waters ran through here and each left something behind.',
    ],
    [
        'tetra_200_esquinas',
        200,
        ['air', 'water', 'frost', 'lightning'],
        'de las Cuatro Esquinas',
        'of the Four Corners',
        'En cada esquina del istmo hay alguien que jura que es obra suya.',
        'On every corner of the isthmus someone swears it is their work.',
    ],
    [
        'penta_200_tambores',
        200,
        ['earth', 'fire', 'air', 'water', 'lightning'],
        'de los Cinco Tambores',
        'of the Five Drums',
        'Cada tambor lleva su ritmo. Puestos juntos, son una fiesta.',
        'Each drum keeps its own beat. Together they are a party.',
    ],
];
const MULTI_SLOTS = [
    ['head', 'Sombrero', 'Hat'],
    ['chest', 'Casaca', 'Coat'],
    ['hands', 'Guantes', 'Gloves'],
    ['feet', 'Botas', 'Boots'],
    ['back', 'Capa', 'Cape'],
];
for (const [setId, level, els, name, nameEn, es, english] of MULTI) {
    const share = CURVE.elementShare[els.length];
    for (const [slot, word, wordEn] of MULTI_SLOTS) {
        const hp = routeRoll(level, els[0], slot, 'maxHealth');
        add(
            `${setId}_${slot}`,
            `${level < 180 ? 'tri_tres_corrientes' : 'tri_dos_mares'}_${slot}`,
            `${wordEn} ${nameEn}`,
            english,
            {
                ...pieceBase(level, slot, setId)(`${word} ${name}`, es, [
                    ...els.map((el) => {
                        const r = routeRoll(level, el, slot, ELEMENTS[el].primary);
                        return roll(ELEMENTS[el].primary, r.min * share, r.max * share);
                    }),
                    roll('maxHealth', hp.min, hp.max),
                    ...els.map((el) => {
                        const r = routeRoll(level, el, slot, `damage.${el}`);
                        return roll(`damage.${el}`, r.min, r.max);
                    }),
                    // EQ-07: toda pieza de agua da Hallazgo.
                    ...els
                        .filter((el) => el === 'water')
                        .map(() => {
                            const r = routeRoll(level, 'water', slot, 'discovery');
                            return roll('discovery', r.min, r.max);
                        }),
                    ...(slot === 'chest' ? [secondary('ward', level, slot)] : []),
                    ...(slot === 'hands' ? [critRoll(level, slot)] : []),
                ]),
                rarity: 'legendary',
            },
        );
    }
    texts[name] = nameEn;
    sets[setId] = {
        name,
        bonuses: ladder({ role: 'multi', size: 5, level, els, primaries: els.map((el) => ELEMENTS[el].primary) }),
    };
}

// ---- 4. Recurso máximo: cinturón y capa. Ceden potencia y no dan daño fijo ----
const RESOURCE = [
    [
        'aguatero_belt',
        125,
        'waist',
        50,
        'Faja del aguatero',
        "Water Carrier's Sash",
        'Dos calabazos llenos y uno más, por si acaso.',
        'Two full gourds and one more, just in case.',
    ],
    [
        'campanario_cape',
        185,
        'back',
        100,
        'Capa del campanario',
        'Belfry Cape',
        'Guarda el aire de la última campanada.',
        'It holds the air of the last toll.',
    ],
];
for (const [id, level, slot, resource, name, nameEn, es, english] of RESOURCE) {
    const p = meanPrimary(level, slot);
    const hp = routeRoll(level, 'fire', slot, 'maxHealth');
    add(id, `route_${nearest(level)}_water_${slot}`, nameEn, english, {
        ...pieceBase(level, slot)(name, es, [
            roll('power', p.min * POWER_SHARE * 0.6, p.max * POWER_SHARE * 0.6),
            roll('maxHealth', hp.min * MID_HEALTH, hp.max * MID_HEALTH),
        ]),
        rarity: 'legendary',
        implicit: [mod('maxResource', resource)],
        dropWeight: 2,
    });
}

// ---- Tienda: el herrero vende todo lo de nivel, como con las demás familias ----
const newIds = Object.keys(items).filter(mine);
for (const m of ['smith', 'dev_buhonero']) {
    const shop = merchantsDoc.merchants[m];
    shop.stock = [
        ...shop.stock.filter((s) => !mine(s.itemId)),
        ...newIds.map((itemId) => ({ itemId, quantity: null })),
    ];
}

// ---- Botín: la isla de Navidad, única zona de nivel 100+ ----
// `share` = parte del equipo de cada tabla que pasa a ser de los conjuntos nuevos. Los consumibles suben en la misma
// proporción, así que la probabilidad de que caiga una pieza de equipo no cambia.
const CONSUMABLES = { health_potion: 6, supreme_health_potion: 8, resource_tonic: 4, haste_elixir: 2 };
const byPrefix = (...ps) => newIds.filter((id) => ps.some((p) => id.startsWith(p)));
const TABLES = {
    navidad_adornos_jefe: [byPrefix('mid_105', 'pot_085', 'pot_105'), 0.3],
    navidad_espejos: [byPrefix('mid_125', 'mid_145'), 0.3],
    navidad_espejos_jefe: [byPrefix('pot_125', 'pot_145', 'tetra_160', 'penta_160', 'aguatero'), 0.25],
    navidad_cumbre: [byPrefix('mid_165', 'mid_185'), 0.3],
    navidad_cumbre_jefe: [byPrefix('pot_165', 'pot_185', 'tetra_200', 'penta_200', 'campanario'), 0.25],
};
const NOTE = ' EQ-HUECOS-01 (2026-12-30): con los conjuntos nuevos de su nivel; la probabilidad de equipo no cambia.';
let lootText = readFileSync(LOOT, 'utf8');
const inline = (v) =>
    Array.isArray(v)
        ? `[${v.map(inline).join(', ')}]`
        : v && typeof v === 'object'
          ? `{${Object.entries(v)
                .map(([k, x]) => `${JSON.stringify(k)}: ${inline(x)}`)
                .join(', ')}}`
          : JSON.stringify(v);
const lootDoc = JSON.parse(lootText);
for (const [id, [ids, share]] of Object.entries(TABLES)) {
    const table = lootDoc.tables[id];
    const before = inline(table);
    if (!lootText.includes(`"${id}": ${before}`)) throw new Error(`${id}: la tabla ya no está en una sola línea`);
    table._nota = table._nota.replace(NOTE, '') + NOTE;
    const old = table.entries.filter((e) => !mine(e.itemId) && !(e.itemId in CONSUMABLES));
    const effective = (e) => e.weight * items[e.itemId].dropWeight;
    const gear = old.reduce((s, e) => s + effective(e), 0);
    const added = (gear * share) / (1 - share);
    const weight = Number((added / ids.reduce((s, i) => s + items[i].dropWeight, 0)).toFixed(3));
    const fresh = ids.map((itemId) => ({ itemId, weight }));
    const k = (gear + fresh.reduce((s, e) => s + effective(e), 0)) / gear;
    table.entries = [
        ...Object.entries(CONSUMABLES).map(([itemId, w]) => ({ itemId, weight: Number((w * k).toFixed(3)) })),
        ...old,
        ...fresh,
    ];
    lootText = lootText.replace(`"${id}": ${before}`, () => `"${id}": ${inline(table)}`);
}
JSON.parse(lootText);

// ---- Inglés: se añaden las claves que falten y se corrigen las propias ----
let enText = readFileSync(EN, 'utf8');
const missing = [];
for (const [es, english] of Object.entries(texts)) {
    if (en[es] === english) continue;
    if (en[es] !== undefined)
        enText = enText.replace(
            `${JSON.stringify(es)}: ${JSON.stringify(en[es])}`,
            () => `${JSON.stringify(es)}: ${JSON.stringify(english)}`,
        );
    else missing.push(`  ${JSON.stringify(es)}: ${JSON.stringify(english)}`);
}
if (missing.length) enText = enText.replace(/\n\}\n$/, () => `,\n${missing.join(',\n')}\n}\n`);
JSON.parse(enText);

const pretty = (v) => JSON.stringify(v, null, 2) + '\n';
writeFileSync(ITEMS, pretty(itemsDoc));
writeFileSync(SETS, pretty(setsDoc));
writeFileSync(MERCHANTS, pretty(merchantsDoc));
writeFileSync(LOOT, lootText);
writeFileSync(EN, enText);
writeFileSync(
    ART,
    pretty({
        _nota: 'Icono prestado mientras Codex dibuja el propio (CDX-ICO-17): pieza → pieza de la que toma el PNG. Al entregar un PNG propio se borra su línea. «models»: pieza → pieza cuyo modelo 3D se ve puesto; su línea se borra al entregar un modelo propio.',
        art,
        models: Object.fromEntries(Object.entries(art).filter(([id]) => WORN_SLOTS.has(items[id].slot))),
    }),
);
console.log(
    `${newIds.length} piezas, ${Object.keys(sets).filter((id) => mine(`${id}_`) || mine(id)).length} conjuntos, ${missing.length} textos en inglés nuevos`,
);
