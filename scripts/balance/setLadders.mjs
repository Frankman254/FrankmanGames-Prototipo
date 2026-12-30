// EQ-CONJ-02 (creador, 2026-12-30): «al tener las 3 partes da el bono maximo… si tienes 2 partes ya no da pa y da [la
// mitad]… con 1 pieza no da nada»; «por regla general apartir de 3 piezas ya van dando 1 pa, si es un set grande pueden
// dar pm alcance y mas cosas»; parejas con «algo leve». Cifras propias, todas PROPUESTA.
//
//   node scripts/balance/setLadders.mjs     (añade los escalones a route_*, spec_*, bi_* y tri_*; se puede repetir)
//
// En este juego el equivalente a un PA son 50 de recurso máximo: solo sale con el conjunto completo.
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ELEMENTS = ['earth', 'fire', 'air', 'water', 'frost', 'lightning'];
const mod = (stat, value, op = 'flat') => ({ stat, op, value });
const step = (pieces, ...modifiers) => ({ pieces, modifiers: modifiers.flat() });
const allResist = (v) => ELEMENTS.map((e) => mod(`resist.${e}`, v));

/** Recurso máximo de un conjunto completo según su nivel. */
export const completeResource = (level) => (level < 40 ? 0 : level < 85 ? 25 : 50);
const resource = (level) => (completeResource(level) ? [mod('maxResource', completeResource(level))] : []);
const life = (level) => (level < 60 ? 50 : level < 150 ? 100 : 150);

/** Lo que da cada oficio; se reparte en dos mitades: con una pieza menos se tiene la primera. */
const half = (role, { level, el, primary, extra }) => {
    const hi = level >= 140;
    if (role === 'faena') return [mod('critChance', 0.02), mod('critBonus', hi ? 0.05 : 0.04)];
    if (role === 'camino') return [mod('ward', hi ? 6 : 4), mod(`resist.${el}`, 3)];
    if (role === 'fiesta') return [mod(primary, hi ? 10 : 5), mod(extra, hi ? 4 : 3)];
    return [mod('power', hi ? 10 : 5), mod('elementalDamage', 1)];
};

export function ladder(o) {
    const { role, size, level } = o;
    if (size === 2) {
        // Pareja: solo hay premio completo, y es leve.
        const own = role === 'camino' ? [mod('ward', 5)] : [mod('power', level < 90 ? 10 : 15)];
        return [step(2, own, mod('maxHealth', 100))];
    }
    if (role === 'multi') {
        const { els, primaries } = o;
        const d = level < 180 ? 1 : 2;
        return [
            step(
                2,
                primaries.map((p) => mod(p, 5)),
            ),
            step(
                3,
                els.map((e) => mod(`resist.${e}`, 3)),
            ),
            step(
                4,
                els.map((e) => mod(`damage.${e}`, 1)),
                mod('critChance', 0.01),
            ),
            step(
                5,
                els.map((e) => mod(`damage.${e}`, d)),
                mod('critChance', 0.01),
                resource(level),
            ),
        ];
    }
    if (size === 8)
        return [
            step(2, mod(o.primary, 15)),
            step(4, mod(`damage.${o.el}`, 4), mod('critChance', 0.01)),
            step(6, mod('critBonus', 0.05), allResist(2)),
            step(8, mod('maxResource', 100), mod('maxHealth', 200), mod('ward', 8), mod('moveSpeed', 5, 'percent')),
        ];
    const h = half(role, o);
    if (size === 3) return [step(2, h), step(3, h, resource(level))];
    const first = role === 'power' ? [mod('maxHealth', life(level))] : [mod(o.primary, 5)];
    if (size === 4) return [step(2, first), step(3, h), step(4, h, resource(level))];
    const middle = role === 'camino' ? [mod('maxHealth', life(level))] : [mod(`damage.${o.el}`, 2)];
    return [step(2, first), step(3, middle), step(4, h), step(5, h, resource(level), mod('moveSpeed', 3, 'percent'))];
}

// ---- Escalones que faltaban en las familias que ya existían. Los que tenían no cambian ----
const levelOf = (items, id) =>
    Math.min(
        ...Object.values(items)
            .filter((i) => i.setId === id)
            .map((i) => i.level),
    );

/** Escalones añadidos a un conjunto ya existente. */
function added(id, set, level) {
    const own = [...new Set(set.bonuses.flatMap((b) => b.modifiers.map((m) => m.stat)))]
        .filter((s) => s.startsWith('damage.'))
        .map((s) => s.slice(7));
    const band = level < 50 ? 0 : level < 120 ? 1 : 2;
    if (id.startsWith('route_'))
        return [
            step(6, mod(`resist.${own[0]}`, [2, 3, 5][band]), mod('ward', [1, 3, 5][band])),
            step(8, mod('maxHealth', [25, 100, 200][band]), resource(level)),
        ];
    if (id.startsWith('spec_') && !id.endsWith('_spirit')) {
        const third = id.endsWith('_endurance') ? mod('ward', [2, 5, 10][band]) : mod('maxHealth', [25, 50, 100][band]);
        return [step(3, third), step(4, resource(level))];
    }
    if (/^(bi|tri)_/.test(id))
        return [
            step(
                3,
                own.map((e) => mod(`resist.${e}`, [1, 2, 3][band])),
            ),
            step(4, mod('critBonus', [0.01, 0.02, 0.03][band]), mod('ward', [1, 3, 5][band])),
            step(5, resource(level)),
        ];
    return [];
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const SETS = 'data/rpg/sets.json';
    const ITEMS = 'data/rpg/items.json';
    const doc = JSON.parse(readFileSync(SETS, 'utf8'));
    const itemsDoc = JSON.parse(readFileSync(ITEMS, 'utf8'));
    const { items } = itemsDoc;
    // Resistencia fija en los escudos y en las piezas de aguante desde el nivel 30 (los mid_* ya la traen).
    const [lo, hi] = JSON.parse(readFileSync('data/balance/equipmentCurve.json', 'utf8')).curve.ward;
    for (const [id, i] of Object.entries(items)) {
        const guard = (i.slot === 'offhand' && i.kind === 'shield') || /^spec_\d\d_endurance_(chest|feet)$/.test(id);
        if (!guard || i.level < 30 || id.startsWith('mid_')) continue;
        const at = (k) =>
            Math.max(
                1,
                Math.round((lo[k] + ((hi[k] - lo[k]) * (i.level - 1)) / 199) * (i.slot === 'offhand' ? 0.8 : 1)),
            );
        i.rolls = [...i.rolls.filter((r) => r.stat !== 'ward'), { stat: 'ward', op: 'flat', min: at(0), max: at(2) }];
    }
    writeFileSync(ITEMS, JSON.stringify(itemsDoc, null, 2) + '\n');
    let n = 0;
    for (const [id, set] of Object.entries(doc.sets)) {
        const steps = added(id, set, levelOf(items, id));
        if (!steps.length) continue;
        n++;
        const by = new Map(set.bonuses.map((b) => [b.pieces, b.modifiers]));
        for (const s of steps) {
            if (!s.modifiers.length) continue;
            const stats = new Set(s.modifiers.map((m) => m.stat));
            by.set(s.pieces, [...(by.get(s.pieces) ?? []).filter((m) => !stats.has(m.stat)), ...s.modifiers]);
        }
        set.bonuses = [...by].sort((a, b) => a[0] - b[0]).map(([pieces, modifiers]) => ({ pieces, modifiers }));
    }
    writeFileSync(SETS, JSON.stringify(doc, null, 2) + '\n');
    console.log(`${n} conjuntos con escalones nuevos`);
}
