// Textos y modelos de tooltip; los valores localizados usan el idioma actual.
import { coins, tr, trf } from '../../i18n';
import { PRIMARY_STATS, TWO_HANDED_KINDS } from '../../rpg/contracts';
import { rankDistance, statusAtRank } from '../../rpg/effects';
import { setCounts, setSize, setTiers } from '../../rpg/items';
import { scaleAreaDef, spellCooldown, spellCost } from '../../rpg/spells';
import { CRIT_COLOR, ELEMENT_COLOR, itemIcon, spellIcon } from './icons';
import type {
    ContentDb,
    Element,
    EquipSlot,
    EquipmentView,
    ItemCategory,
    ItemInstance,
    ItemKind,
    Rarity,
    SpellDef,
    StatDelta,
    StatId,
    StatModifier,
    StatusDef,
} from '../../rpg/contracts';

export const RARITY_LABEL: Record<Rarity, string> = {
    common: 'Común',
    uncommon: 'Poco común',
    rare: 'Raro',
    epic: 'Épico',
    legendary: 'Legendario',
};

export const ELEMENT_LABEL: Record<Element, string> = {
    earth: 'tierra',
    fire: 'fuego',
    air: 'aire',
    water: 'agua',
    frost: 'hielo',
    lightning: 'rayo',
};

export const SLOT_LABEL: Record<EquipSlot, string> = {
    weapon: 'Arma',
    offhand: 'Mano izquierda',
    head: 'Cabeza',
    chest: 'Torso',
    hands: 'Manos',
    feet: 'Pies',
    ring1: 'Anillo',
    ring2: 'Anillo',
    mount: 'Montura',
    huaca1: 'Huaca',
    huaca2: 'Huaca',
    huaca3: 'Huaca',
    huaca4: 'Huaca',
    huaca5: 'Huaca',
    huaca6: 'Huaca',
    amulet: 'Amuleto',
    back: 'Espalda',
    waist: 'Cintura',
};

/** `equipo-objetos`: nombre de cada tipo de objeto (tooltips y filtros). */
export const KIND_LABEL: Record<ItemKind, string> = {
    sword: 'Espada',
    dagger: 'Daga',
    axe: 'Hacha',
    mace: 'Maza',
    wand: 'Varita',
    orb: 'Orbe',
    greatsword: 'Mandoble',
    hammer: 'Martillo',
    spear: 'Lanza',
    bow: 'Arco',
    crossbow: 'Ballesta',
    staff: 'Bastón',
    shield: 'Escudo',
    buckler: 'Rodela',
    helmet: 'Yelmo',
    hat: 'Sombrero',
    hood: 'Capucha',
    armor: 'Armadura',
    robe: 'Túnica',
    cape: 'Capa',
    belt: 'Cinturón',
    gloves: 'Guantes',
    bracers: 'Brazales',
    boots: 'Botas',
    sandals: 'Sandalias',
    ring: 'Anillo',
    amulet: 'Amuleto',
    huaca: 'Huaca',
    potion: 'Poción',
    elixir: 'Elixir',
    food: 'Comida',
    fish: 'Pescado',
    scroll: 'Pergamino',
    charm: 'Amuleto de mascota',
    mount: 'Montura',
    material: 'Material',
    ore: 'Mineral',
    hide: 'Piel',
    fang: 'Colmillo',
    essence: 'Esencia',
    gem: 'Gema',
    key: 'Llave',
    junk: 'Trasto',
};

export const CATEGORY_LABEL: Record<ItemCategory, string> = {
    weapon: 'Arma',
    armor: 'Armadura',
    jewel: 'Joya',
    consumable: 'Consumible',
    scroll: 'Pergamino',
    petCharm: 'Amuleto de mascota',
    material: 'Material',
    quest: 'Misión',
};

const BASE_LABEL: Record<string, string> = {
    strength: 'Fuerza',
    agility: 'Agilidad',
    intellect: 'Intelecto',
    calm: 'Calma',
    flow: 'Caudal',
    will: 'Voluntad',
    vitality: 'Vitalidad',
    spirit: 'Espíritu',
    maxHealth: 'Vida máxima',
    maxResource: 'Recurso máximo',
    healthRegen: 'Regeneración de vida',
    resourceRegen: 'Regeneración de recurso',
    power: 'Potencia',
    damagePercent: 'Daño',
    weaponPower: 'Potencia con armas',
    experienceGain: 'Aprendizaje',
    critChance: 'Probabilidad de crítico',
    critBonus: 'Daño crítico',
    moveSpeed: 'Velocidad',
    cooldownReduction: 'Reducción de enfriamiento',
    pickupRadius: 'Radio de recogida',
    slowResist: 'Resistencia a los controles',
    carryCapacity: 'Bono de capacidad (Briznas)',
    tackle: 'Placaje',
    escape: 'Huida',
    healingPower: 'Poder de curación',
    flatHealing: 'Curas fijas',
    discovery: 'Hallazgo',
    castStability: 'Concentración',
    elementalDamage: 'Daño a todos los elementos',
    ward: 'Resistencia fija',
};

/** «1 brizna», «2,5 briznas». */
export function weightText(n: number, unit = 'briznas'): string {
    return `${trim(n, 2)} ${n === 1 && unit === 'briznas' ? 'brizna' : unit}`;
}

export function statLabel(stat: StatId): string {
    const [head, el] = stat.split('.') as [string, Element | undefined];
    if (el && head === 'damage') return `Daño de ${ELEMENT_LABEL[el]}`;
    if (el && head === 'resist') return `Resistencia a ${ELEMENT_LABEL[el]}`;
    return BASE_LABEL[stat] ?? stat;
}

/** Color semántico de una línea: elemento cuando existe y color estable para el resto. */
export function statColor(stat: StatId): string {
    const [, element] = stat.split('.') as [string, Element | undefined];
    if (element) return ELEMENT_COLOR[element];
    const primary: Partial<Record<StatId, string>> = {
        strength: ELEMENT_COLOR.earth,
        intellect: ELEMENT_COLOR.fire,
        agility: ELEMENT_COLOR.air,
        flow: ELEMENT_COLOR.water,
        calm: ELEMENT_COLOR.frost,
        will: ELEMENT_COLOR.lightning,
        vitality: '#e77c78',
        spirit: '#b798e8',
        maxHealth: '#e77c78',
        maxResource: '#69b7ef',
        power: '#e0b45b',
        experienceGain: '#d9c86c',
        critChance: CRIT_COLOR,
        critBonus: CRIT_COLOR,
        tackle: '#d39a68',
        escape: '#79c9a4',
    };
    return primary[stat] ?? '#d8d0bf';
}

/** Estadísticas que se guardan como fracción 0..1 y se muestran en %. */
const FRACTION_STATS = new Set<StatId>(['critChance', 'critBonus', 'cooldownReduction']);
/** Estadísticas cuyo valor ya es un porcentaje. */
const PERCENT_STATS = new Set<string>([
    'damagePercent',
    'weaponPower',
    'experienceGain',
    'slowResist',
    'healingPower',
    'castStability',
]);

const trim = (n: number, digits: number): string => {
    const s = n.toFixed(digits);
    return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
};

/** Valor total de una estadística como se lee en la hoja ("12", "8 %", "5,2 m/s"). */
export function formatStatValue(stat: StatId, value: number): string {
    if (FRACTION_STATS.has(stat)) return `${trim(value * 100, 1)} %`.replace('.', ',');
    if (PERCENT_STATS.has(stat) || stat.startsWith('resist.')) return `${trim(value, 1)} %`.replace('.', ',');
    if (stat === 'moveSpeed') return `${trim(value, 2)} m/s`.replace('.', ',');
    if (stat === 'pickupRadius') return `${trim(value, 1)} m`.replace('.', ',');
    if (stat === 'healthRegen' || stat === 'resourceRegen') return `${trim(value, 1)}/s`.replace('.', ',');
    return trim(Math.round(value * 10) / 10, 1).replace('.', ',');
}

/** Sólo el valor con signo: "+3", "+5 %", "+2 %" (crítico). */
export function formatModValue(m: Pick<StatModifier, 'stat' | 'op' | 'value'>): string {
    const sign = m.value >= 0 ? '+' : '−';
    const abs = Math.abs(m.value);
    const v =
        m.op === 'percent'
            ? `${trim(abs, 1)} %`
            : FRACTION_STATS.has(m.stat)
              ? `${trim(abs * 100, 1)} %`
              : PERCENT_STATS.has(m.stat) || m.stat.startsWith('resist.')
                ? `${trim(abs, 1)} %`
                : trim(abs, 2);
    return `${sign}${v.replace('.', ',')}`;
}

/** "+3 Fuerza", "+5 % Velocidad", "+2 % Probabilidad de crítico". */
export function formatModifier(m: Pick<StatModifier, 'stat' | 'op' | 'value'>): string {
    return `${formatModValue(m)} ${tr(statLabel(m.stat))}`;
}

type Bonus = Pick<StatModifier, 'stat' | 'op' | 'value'>;

/**
 * Bonos de conjunto en pocas líneas: la misma cifra en tres o más elementos (o características) va en una sola.
 * `stat` es la característica de la línea si solo hay una, para darle su color.
 */
export function setBonusLines(mods: readonly Bonus[]): { text: string; stat?: StatId }[] {
    const family = (s: StatId): string | null =>
        s.startsWith('resist.')
            ? 'resist'
            : s.startsWith('damage.')
              ? 'damage'
              : (PRIMARY_STATS as readonly string[]).includes(s)
                ? 'primary'
                : null;
    const out: { text: string; stat?: StatId }[] = [];
    const done = new Set<Bonus>();
    for (const m of mods) {
        if (done.has(m)) continue;
        const kind = family(m.stat);
        const same = kind ? mods.filter((o) => family(o.stat) === kind && o.op === m.op && o.value === m.value) : [m];
        if (same.length < 3) {
            out.push({ text: formatModifier(m), stat: m.stat });
            continue;
        }
        for (const o of same) done.add(o);
        const list =
            kind === 'primary'
                ? same.map((o) => tr(statLabel(o.stat))).join(', ')
                : same.length === Object.keys(ELEMENT_LABEL).length
                  ? tr(kind === 'resist' ? 'Resistencia a todos los elementos' : 'Daño a todos los elementos')
                  : trf(kind === 'resist' ? 'Resistencia a {list}' : 'Daño de {list}', {
                        list: same.map((o) => tr(ELEMENT_LABEL[o.stat.split('.')[1] as Element])).join(', '),
                    });
        out.push({ text: `${formatModValue(m)} ${list}` });
    }
    return out;
}

/** Nombre legible de la fuente de un modificador ("item:it4" → nombre del objeto). */
export function sourceLabel(
    source: string,
    content: ContentDb,
    findItem: (uid: string) => ItemInstance | null,
): string {
    const [kind, id = ''] = source.split(':');
    switch (kind) {
        case 'class':
            return 'Clase';
        case 'level':
            return 'Nivel';
        case 'points':
            return 'Puntos repartidos';
        case 'item': {
            const it = findItem(id);
            return it ? (content.items[it.itemId]?.name ?? 'Objeto') : 'Objeto';
        }
        case 'set':
            return content.sets[id]?.name ?? 'Conjunto';
        case 'pet':
            return `Mascota: ${content.pets[id]?.name ?? id}`;
        case 'status':
            return `Estado: ${content.statuses[id]?.name ?? id}`;
        case 'derived':
            return `De ${statLabel(id as StatId).toLowerCase()}`;
        default:
            return source;
    }
}

// ─── Modelo de tooltip ─────────────────────────────────────────────────────

export type TipLine =
    /** `icon`: SVG del objeto o hechizo; con él la cabecera lleva el icono a la izquierda. */
    | { kind: 'title'; text: string; rarity: Rarity; icon?: string }
    | { kind: 'sub'; text: string }
    | { kind: 'stat'; text: string; tone: 'implicit' | 'rolled'; color?: string }
    | { kind: 'text'; text: string; color?: string }
    | { kind: 'set'; text: string; active: boolean; color?: string }
    | { kind: 'compare'; text: string; tone: 'up' | 'down' }
    | { kind: 'hint'; text: string }
    /** Requisito (nivel): en rojo si no se cumple. */
    | { kind: 'req'; text: string; met: boolean }
    /** Dato con su etiqueta en una línea: «Coste  4». */
    | { kind: 'fact'; label: string; value: string; color?: string }
    /** Encabezado de un bloque: «EFECTO». */
    | { kind: 'section'; text: string; color?: string }
    | { kind: 'sep' };

/** Pulso (energía) siempre en enteros, p. ej. «Pulso: 70 / 100». */
export function pulseText(name: string, value: number, max: number): string {
    return tr(`${name}: ${Math.round(value)} / ${Math.round(max)}`);
}

/** ¿Más es peor? Ninguna estadística actual lo es; se deja el gancho por si acaso. */
const LOWER_IS_BETTER = new Set<StatId>();

export function compareLine(d: StatDelta): TipLine {
    const diff = d.after - d.before;
    const better = LOWER_IS_BETTER.has(d.stat) ? diff < 0 : diff > 0;
    const text = `${diff >= 0 ? '▲' : '▼'} ${tr(statLabel(d.stat))}: ${formatStatValue(d.stat, d.before)} → ${formatStatValue(d.stat, d.after)}`;
    return { kind: 'compare', text, tone: better ? 'up' : 'down' };
}

export interface ItemTipContext {
    content: ContentDb;
    equipment: EquipmentView;
    /** Dónde está: en el equipo no se compara consigo mismo. */
    equipped: boolean;
    compare: StatDelta[];
    sellValue: number;
    playerLevel: number;
    /** Sustituye la línea de valor de venta (p. ej. el precio en una tienda). */
    priceLine?: string;
    /** En la tienda: sin comparación ni consejos de la mochila. */
    inShop?: boolean;
    /** `equipo-objetos`: comparación si va en la mano izquierda (armas de una mano). */
    compareOffhand?: StatDelta[];
    /** Alt/⌥ pulsado: muestra la horquilla posible de cada tirada. */
    showRollRanges?: boolean;
}

export function itemTooltip(it: ItemInstance, ctx: ItemTipContext): TipLine[] {
    const def = ctx.content.items[it.itemId];
    if (!def) return [{ kind: 'title', text: it.itemId, rarity: 'common' }];
    const lines: TipLine[] = [{ kind: 'title', text: def.name, rarity: def.rarity, icon: itemIcon(def) }];
    const weight = def.weight ?? ctx.content.progression.defaultItemWeight ?? 1;
    const where = def.slot
        ? def.slot === 'ring'
            ? 'Anillo'
            : def.slot === 'huaca'
              ? 'Huaca'
              : SLOT_LABEL[def.slot]
        : CATEGORY_LABEL[def.category];
    const kind = def.kind ? KIND_LABEL[def.kind] : null;
    const what = kind && kind !== where ? `${kind} · ${where}` : where;
    lines.push({
        kind: 'sub',
        text: `${RARITY_LABEL[def.rarity]} · ${what}${def.level > 1 ? ` · nivel ${def.level}` : ''}`,
    });
    lines.push(
        { kind: 'sep' },
        {
            kind: 'fact',
            label: 'Peso',
            value: `${weightText(weight, ctx.content.progression.weightUnit)} · ${trim(weight * it.quantity, 2)} en esta pila`,
        },
    );
    if (def.level > ctx.playerLevel) lines.push({ kind: 'hint', text: `Requiere nivel ${def.level}` });
    if (def.weapon) {
        const w = def.weapon;
        lines.push({
            kind: 'text',
            text: `Daño ${w.min}–${w.max} de ${ELEMENT_LABEL[w.element]} · ${trim(w.speed, 2).replace('.', ',')} golpes/s · alcance ${trim(w.range, 1).replace('.', ',')} m`,
        });
        lines.push({ kind: 'hint', text: handsText(def) });
    }
    if (def.implicit.length || it.rolled.length || it.bonus?.length) lines.push({ kind: 'sep' });
    for (const m of def.implicit)
        lines.push({ kind: 'stat', text: formatModifier(m), tone: 'implicit', color: statColor(m.stat) });
    it.rolled.forEach((m, i) => {
        const r = def.rolls[i];
        const range = r && ctx.showRollRanges ? ` (${formatRollRange(r)})` : '';
        lines.push({ kind: 'stat', text: formatModifier(m) + range, tone: 'rolled', color: statColor(m.stat) });
    });
    for (const m of it.bonus ?? [])
        lines.push({ kind: 'stat', text: `${formatModifier(m)} (mejora)`, tone: 'rolled', color: statColor(m.stat) });
    if (def.rolls.length && !ctx.showRollRanges)
        lines.push({ kind: 'hint', text: 'Mantén Alt / ⌥ Option para ver los rangos posibles' });
    if (def.use) {
        lines.push({ kind: 'sep' });
        lines.push({ kind: 'text', text: useText(def.use, ctx.content, ctx.content.energy?.items[def.id]) });
        const taught = def.use.kind === 'learnSpell' ? ctx.content.spells[def.use.spellId] : undefined;
        const need = taught?.unlockLevel ?? 1;
        if (need > 1)
            lines.push({
                kind: 'req',
                text: `Se aprende a cualquier nivel; va a la barra desde el nivel ${need}`,
                met: ctx.playerLevel >= need,
            });
    }
    if (def.setId) {
        const set = ctx.content.sets[def.setId];
        if (set) {
            const worn = setCounts(ctx.content, ctx.equipment).get(def.setId) ?? 0;
            const total = setSize(ctx.content, def.setId);
            lines.push({ kind: 'sep' });
            lines.push({ kind: 'set', text: `${set.name} (${worn}/${total})`, active: worn > 0 });
            for (const b of setTiers(set, worn)) {
                const { active } = b;
                lines.push({ kind: 'set', text: `(${b.pieces} piezas)`, active });
                for (const { text, stat } of setBonusLines(b.modifiers))
                    lines.push({
                        kind: 'set',
                        text: `  ${text}`,
                        active,
                        color: active && stat ? statColor(stat) : undefined,
                    });
            }
        }
    }
    lines.push({ kind: 'sep' });
    lines.push({ kind: 'text', text: def.description });
    if (def.slot && !ctx.equipped && !ctx.inShop) {
        if (ctx.compare.length) {
            lines.push({ kind: 'sep' });
            lines.push({
                kind: 'sub',
                text: ctx.compareOffhand ? 'Si lo equipas en la mano derecha:' : 'Si lo equipas:',
            });
            for (const d of ctx.compare) lines.push(compareLine(d));
        } else {
            lines.push({ kind: 'hint', text: 'Sin cambios respecto a lo equipado' });
        }
        if (ctx.compareOffhand?.length) {
            lines.push({ kind: 'sub', text: 'En la mano izquierda (dos armas):' });
            for (const d of ctx.compareOffhand) lines.push(compareLine(d));
        }
    }
    const qty = it.quantity > 1 ? ` (×${it.quantity})` : '';
    lines.push({ kind: 'hint', text: ctx.priceLine ?? `Valor de venta: ${coins(ctx.sellValue)}${qty}` });
    if (!ctx.inShop) lines.push({ kind: 'hint', text: hintFor(def.category, ctx.equipped) });
    return lines;
}

/** Regla de manos de un arma (`equipo-objetos`). */
export function handsText(def: Pick<ContentDb['items'][string], 'hands' | 'kind' | 'weapon'>): string {
    const two = (def.hands ?? (def.kind && TWO_HANDED_KINDS.includes(def.kind) ? 2 : 1)) === 2;
    return two ? 'Dos manos: ocupa también la mano izquierda' : 'Una mano: también va en la mano izquierda (dos armas)';
}

function formatRollRange(r: { stat: StatId; op: 'flat' | 'percent'; min: number; max: number }): string {
    const one = (v: number): string => formatModValue({ stat: r.stat, op: r.op, value: v }).replace(/^\+/, '');
    return `${one(r.min)}–${one(r.max)}`;
}

function hintFor(cat: ItemCategory, equipped: boolean): string {
    if (equipped) return 'Clic derecho: quitar';
    if (cat === 'weapon') return 'Clic derecho: equipar · Mayús + clic derecho: mano izquierda';
    if (cat === 'armor' || cat === 'jewel') return 'Clic derecho: equipar · arrastra fuera para tirar';
    if (cat === 'consumable') return 'Clic derecho: usar';
    if (cat === 'scroll') return 'Clic derecho: aprender';
    if (cat === 'petCharm') return 'Clic derecho: invocar o retirar';
    return 'Arrastra fuera para tirar';
}

function useText(use: NonNullable<ContentDb['items'][string]['use']>, content: ContentDb, pulse = 0): string {
    if (use.kind === 'learnSpell')
        return `Enseña «${content.spells[use.spellId]?.name ?? use.spellId}» (o sube su rango)`;
    if (use.kind === 'summonPet') return `Invoca: ${content.pets[use.petId]?.name ?? use.petId}`;
    if (use.kind === 'unlockFairy') return 'Al usar: un hada guía te acompaña desde ahora';
    if (use.kind === 'makeover')
        return {
            name: 'Al usar: eliges un nombre nuevo',
            colors: 'Al usar: cambias los colores de piel, pelo, ojos y ropa',
            body: 'Al usar: cambias el sexo, la cara, las cejas, el peinado y la figura',
        }[use.part];
    const wait = use.cooldown > 0 ? ` · espera ${trim(use.cooldown, 1)} s` : '';
    if (use.kind === 'recall') return `Al usar: vuelves a tu última Piedra Pintada${wait}`;
    if (use.kind === 'dungeonReturn') return `Al usar: vuelves a la entrada de la mazmorra${wait}`;
    const does = use.effects.map((e) => effectText(e, content, 1));
    if (pulse > 0) does.unshift(`recupera ${pulse} de ${(content.energy?.name ?? 'pulso').toLowerCase()}`);
    return `Al usar: ${does.join('; ')}${wait}`;
}

/**
 * Texto de un efecto. `level` = nivel del lanzador para los efectos con `perLevel` (se suma
 * antes del rango, igual que en `src/rpg/effects.ts`); sin nivel, 0.
 */
export function effectText(
    e: SpellDef['effects'][number],
    content: ContentDb,
    scale: number,
    level = 0,
    rank = 1,
): string {
    const n = (v: number): string => String(Math.round(v * scale));
    const lv = (x: { perLevel?: number }): number => (x.perLevel ?? 0) * level;
    switch (e.type) {
        case 'damage':
            return `${n(e.min + lv(e))}–${n(e.max + lv(e))} de daño de ${ELEMENT_LABEL[e.element]}`;
        case 'heal':
            return `cura ${n(e.min + lv(e))}–${n(e.max + lv(e))}`;
        case 'status': {
            const s = content.statuses[e.statusId];
            const chance = e.chance !== undefined && e.chance < 1 ? ` (${Math.round(e.chance * 100)} %)` : '';
            const dur = e.duration ?? s?.duration;
            return `${s?.name ?? e.statusId}${dur ? ` ${trim(dur, 1)} s` : ''}${chance}`;
        }
        case 'shield':
            return `escudo de ${n(e.amount + lv(e))} durante ${trim(e.duration, 1)} s`;
        case 'knockback':
            return `empuja ${trim(rankDistance(e, rank), 1)} m${e.fromCenter ? ' desde el centro' : ''}`;
        case 'dash':
            return `carga ${trim(rankDistance(e, rank), 1)} m`;
        case 'teleport':
            return `teletransporte hasta ${trim(e.maxDistance, 1)} m`;
        case 'restoreResource':
            return e.percent
                ? `recupera ${n(e.amount)} + ${trim(e.percent, 1)} % del recurso máximo`
                : `recupera ${n(e.amount)} de recurso`;
        case 'summon': {
            const who = content.pets[e.archetype]?.name ?? `aliado${e.count > 1 ? 's' : ''}`;
            return `invoca ${e.count > 1 ? `${e.count} × ` : ''}${who} durante ${trim(e.duration, 1)} s`;
        }
        case 'zone':
            // Sin efectos por pulso (nubes que desorientan): lo que pasa dentro lo dice la descripción.
            if (e.veil)
                return `nube de ${trim(e.radius, 1)} m durante ${trim(e.duration, 1)} s que oculta a quien está dentro`;
            if (!e.effects.length) return `zona de ${trim(e.radius, 1)} m durante ${trim(e.duration, 1)} s`;
            return `zona de ${trim(e.radius, 1)} m durante ${trim(e.duration, 1)} s; cada ${trim(e.every, 1)} s: ${e.effects.map((x) => effectText(x, content, scale, level, rank)).join(', ')}`;
        case 'blink':
            return `aparece en el punto elegido (hasta ${trim(e.maxDistance, 1)} m)`;
        case 'swap':
            return 'cambia el sitio con el objetivo';
        case 'pull':
            return `atrae ${trim(rankDistance(e, rank), 1)} m${e.toCenter ? ' hacia el centro' : ''}`;
        case 'recoil':
            return `salta ${trim(rankDistance(e, rank), 1)} m hacia atrás`;
        case 'wall':
            return `deja un muro de hielo de ${trim(e.length, 1)} × ${trim(e.thickness, 1)} m durante ${trim(e.duration, 1)} s`;
        case 'trap':
            return `trampa invisible (${trim(e.radius, 1)} m, ${trim(e.duration, 0)} s)${e.effects.length ? `; al pisarla: ${e.effects.map((x) => effectText(x, content, scale, level, rank)).join(', ')}` : ''}`;
        case 'reveal':
            return `revela las trampas a ${trim(e.radius, 1)} m durante ${trim(e.duration, 1)} s`;
        case 'chain': {
            const statusText = e.onlyStatus ? ` (solo ${content.statuses[e.onlyStatus]?.name ?? e.onlyStatus})` : '';
            const falloff = e.falloffPercent ? ` (−${e.falloffPercent} % por salto)` : '';
            const grow = e.damagePerJump ? ` (+${n(e.damagePerJump)} de daño base por salto)` : '';
            return `salta a ${e.jumps} objetivo${e.jumps > 1 ? 's' : ''} dentro de ${trim(e.radius, 1)} m${statusText}${falloff}${grow}`;
        }
        case 'bonusVsStatus': {
            const s = content.statuses[e.statusId];
            const consumeText = e.consume ? ' (gasta el estado)' : '';
            return `+${n(e.bonusDamage)} de daño a ${s?.name ?? e.statusId}${consumeText}`;
        }
        case 'selfStack':
            return `carga +${e.percent} % por lanzamiento (máx. ${e.max}, ${trim(e.duration, 0)} s)`;
        case 'power':
            return `+${n(e.value)} % de daño durante ${trim(e.duration, 1)} s`;
        case 'critChance':
            return `+${n(e.value)} % de crítico durante ${trim(e.duration, 1)} s`;
        case 'critDamage':
            // `value` es fracción del multiplicador (0,15 = +15 % de daño crítico).
            return `+${n(e.value * 100)} % de daño crítico durante ${trim(e.duration, 1)} s`;
        case 'fixedDamage':
            return `+${n(e.value + lv(e))} de daño fijo a todo elemento durante ${trim(e.duration, 1)} s`;
        case 'pushDamage':
            return `+${n(e.value + lv(e))} de daño por metro de choque durante ${trim(e.duration, 1)} s`;
        case 'dispel': {
            const que = e.statusId
                ? (content.statuses[e.statusId]?.name ?? e.statusId)
                : e.kind === 'buff'
                  ? 'los beneficios'
                  : e.kind === 'debuff'
                    ? 'las maldiciones'
                    : 'los efectos negativos';
            return `disipa ${que}`;
        }
        case 'shareDamage':
            return `un aliado comparte ${n(e.percent * 100)} % del daño durante ${trim(e.duration, 1)} s`;
        default: {
            const _fin: never = e;
            return `efecto ${_fin}`;
        }
    }
}

/** Lo que hace un estado además de sus estadísticas, siempre con su cifra. */
function statusMechanics(
    s: StatusDef,
    content: ContentDb,
    scale: number,
    /** Lo que cura cada pulso con las características del jugador. */
    pulse?: { min: number; max: number },
    level = 0,
): string[] {
    const out: string[] = [];
    if (s.counter) out.push(trf('Devuelve {n} % del daño cuerpo a cuerpo recibido', { n: trim(s.counter.percent, 1) }));
    if (s.tick)
        out.push(
            trf('Cada {every} s: {effect}', {
                every: trim(s.tick.every, 1),
                effect: tr(
                    pulse && s.tick.effect.type === 'heal'
                        ? `cura ${pulse.min}–${pulse.max}`
                        : effectText(s.tick.effect, content, scale, level),
                ),
            }) + (s.maxStacks > 1 ? ` ${trf('(se acumula {n} veces)', { n: s.maxStacks })}` : ''),
        );
    if (s.control === 'stun') out.push(tr('No puede moverse ni lanzar'));
    if (s.control === 'root') out.push(tr('No puede moverse'));
    if (s.control === 'silence') out.push(tr('No puede lanzar hechizos'));
    if (s.immune)
        out.push(
            s.vs === 'ranged'
                ? tr('Inmune a los hechizos a distancia')
                : s.vs === 'melee'
                  ? tr('Inmune a los golpes cuerpo a cuerpo')
                  : tr('Inmune a daño, perjuicios y empujones'),
        );
    if (s.reflect) out.push(tr('Devuelve el 100 % de los hechizos de un objetivo'));
    if (s.conceal)
        out.push(trf('Los enemigos no te ven; atacar te delata {n} s', { n: trim(s.conceal.revealSeconds, 1) }));
    if (s.rewind) out.push(tr('Al acabar, vuelves al sitio y a la vida que tenías'));
    const hd = s.hinder;
    if (hd?.cooldownSlow)
        out.push(trf('Sus enfriamientos van un {n} % más lentos', { n: trim(hd.cooldownSlow * 100, 0) }));
    if (hd?.castDelay)
        out.push(
            trf('Su próximo hechizo tarda {n} s más o falla ({p} %)', {
                n: trim(hd.castDelay, 1),
                p: trim((hd.failChance ?? 0) * 100, 0),
            }),
        );
    if (hd?.family === 'disorient') out.push(tr('No puede usar hechizos de desplazamiento'));
    return out;
}

/**
 * Sub-líneas de un estado: duración, cada estadística y lo que hace. Salen de `statusAtRank`, la
 * misma cuenta que usa el combate, así que la ficha no puede prometer otra cosa.
 */
export function statusDetailLines(
    e: Extract<SpellDef['effects'][number], { type: 'status' }>,
    content: ContentDb,
    scale: number,
    rank = 1,
    crit = false,
    pulse?: { min: number; max: number },
    level = 0,
): TipLine[] {
    const def = content.statuses[e.statusId];
    if (!def) return [];
    const { status: s, duration } = statusAtRank(e, def, rank, scale, crit);
    const color = crit ? CRIT_COLOR : s.kind === 'buff' ? '#9fe0a0' : '#f08a3c';
    const texts = [
        ...(duration > 0 ? [`${tr('Duración:')} ${trim(duration, 1)} s`] : []),
        ...s.modifiers.map((m) => formatModifier(m)),
        ...statusMechanics(s, content, 1, pulse, level),
        ...(pulse && s.tick?.effect.type === 'heal'
            ? [
                  trf('En total: {range} de vida por lanzamiento', {
                      range: [pulse.min, pulse.max].map((n) => Math.round((n * duration) / s.tick!.every)).join('–'),
                  }),
              ]
            : []),
    ];
    return texts.map((t) => ({ kind: 'stat', text: `  ${t}`, tone: 'implicit', color }));
}

export function areaText(a: SpellDef['area']): string {
    switch (a.type) {
        case 'self':
            return 'Sobre ti';
        case 'single':
            return 'Un objetivo';
        case 'circle':
            return `Círculo de ${trim(a.radius, 1)} m${a.atTarget ? ' en el objetivo' : ' a tu alrededor'}`;
        case 'cone':
            return `Cono de ${trim(a.length, 1)} m (${a.angleDeg}°)`;
        case 'line':
            return `Línea de ${trim(a.length, 1)} m`;
        case 'cross':
            return `Cruz de ${trim(a.arm * 2, 1)} m en el objetivo`;
        case 'square':
            return `Cuadrado de ${trim(a.size, 1)} m${a.atTarget ? ' en el objetivo' : ' a tu alrededor'}`;
        case 'star':
            return `Estrella de ${trim(a.arm * 2, 1)} m${a.atTarget ? ' en el objetivo' : ' a tu alrededor'}`;
    }
}

/** ¿El alcance limita dónde se lanza? Sí en objetivos y puntos elegidos; no en lo que sale del lanzador. */
export function rangeMatters(a: SpellDef['area']): boolean {
    if (a.type === 'single' || a.type === 'cross') return true;
    if (a.type === 'star') return a.atTarget !== false;
    return (a.type === 'circle' || a.type === 'square') && !!a.atTarget;
}

/**
 * Requisito de nivel de un hechizo para la barra. `known` = ya aprendido;
 * `classId` = clase del jugador (los de su clase se aprenden solos).
 */
export function spellLevelLines(sp: SpellDef, player: { level: number; classId: string }, known: boolean): TipLine[] {
    const need = sp.unlockLevel ?? 1;
    if (need <= 1) return [];
    const met = player.level >= need;
    const lines: TipLine[] = [{ kind: 'req', text: `Requiere nivel ${need} para ponerlo en la barra`, met }];
    if (met) return lines;
    if (known) lines.push({ kind: 'hint', text: `Ya lo conoces: podrás equiparlo al llegar al nivel ${need}.` });
    else if (sp.classId === player.classId)
        lines.push({ kind: 'hint', text: `Lo aprenderás solo al alcanzar el nivel ${need}.` });
    else
        lines.push({
            kind: 'hint',
            text: `Su pergamino se puede aprender antes; irá a la barra desde el nivel ${need}.`,
        });
    return lines;
}

/** Golpes directos de un hechizo; el de una trampa también es suyo. */
const hitsOf = (sp: SpellDef) =>
    sp.effects
        .flatMap((e) => (e.type === 'trap' ? e.effects : [e]))
        .filter((e): e is Extract<SpellDef['effects'][number], { type: 'damage' }> => e.type === 'damage');

/** «fuego» o «fuego y tierra». */
export const elementsText = (elements: readonly Element[]): string =>
    elements.map((e) => ELEMENT_LABEL[e] as string).reduce((a, b) => (a ? `${a} y ${b}` : b), '');

/** Elementos con los que pega un hechizo, el principal primero. */
export const spellElements = (sp: SpellDef): Element[] => [
    ...new Set<Element>([sp.element, ...hitsOf(sp).map((e) => e.element)]),
];

/** Lo que tus características añaden al golpe medio, ya calculado (creador, 2026-12-29: «lo que da ya calculado sin %»). */
function statsShare(total: { min: number; max: number }, base: { min: number; max: number }): TipLine | null {
    const plus = Math.round((total.min + total.max - base.min - base.max) / 2);
    if (plus <= 0) return null;
    return {
        kind: 'stat',
        text: `  ${trf('+{n} por tus características', { n: plus })}`,
        tone: 'implicit',
        color: '#a89c86',
    };
}

export function spellTooltip(
    sp: SpellDef,
    rank: number,
    content: ContentDb,
    resourceName: string,
    player?: {
        level: number;
        classId: string;
        known: boolean;
        critChance?: number;
        /** Daño con las características del jugador, antes de las resistencias del objetivo. */
        final?: { min: number; max: number; critMin?: number; critMax?: number };
        /** Lo que cura de verdad con las características del jugador. */
        heal?: { min: number; max: number };
        /** Lo que cura cada pulso de su cura continua. */
        pulse?: { min: number; max: number };
    },
): TipLine[] {
    const extra = Math.max(0, rank - 1);
    const scale = 1 + (extra * sp.perRank.effectPercent) / 100;
    const areaScale = sp.perRank.areaPercent ? 1 + (extra * sp.perRank.areaPercent) / 100 : 1;
    const scaledArea = scaleAreaDef(sp.area, areaScale);
    const level = player?.level ?? 1;
    const cost = spellCost(content, sp, rank, level);
    const origin = sp.classId ? (content.classes[sp.classId]?.name ?? sp.classId) : 'Universal';
    const lines: TipLine[] = [
        { kind: 'title', text: sp.name, rarity: sp.classId ? 'rare' : 'uncommon', icon: spellIcon(sp) },
        { kind: 'sub', text: `Rango ${rank}/${sp.maxRank} · ${origin} · ${elementsText(spellElements(sp))}` },
        { kind: 'sep' },
        { kind: 'fact', label: 'Coste', value: `${cost} de ${resourceName.toLowerCase()}` },
        {
            kind: 'fact',
            label: 'Enfriamiento',
            value: sp.cooldown ? `${trim(spellCooldown(sp, rank), 2)} s` : 'ninguno',
        },
    ];
    // Lo que sale del lanzador (cono, línea) llega hasta donde dice su zona: ahí el alcance no manda.
    if (sp.range && rangeMatters(sp.area))
        lines.push({ kind: 'fact', label: 'Alcance', value: `${trim(sp.range, 1)} m` });
    if (sp.castTime) lines.push({ kind: 'fact', label: 'Lanzamiento', value: `${trim(sp.castTime, 2)} s` });
    // GCD-01 opción A (creador 2026-11-24): se lanza encima de otro hechizo.
    if (sp.offGlobalCooldown) lines.push({ kind: 'fact', label: 'Ritmo', value: 'libre: no frena a los demás' });
    lines.push({ kind: 'fact', label: 'Zona', value: areaText(scaledArea) });
    // --- Descripción narrativa (sin cifras) ---
    lines.push({ kind: 'sep' }, { kind: 'text', text: sp.description });
    // --- EFECTOS NORMALES ---
    lines.push({ kind: 'section', text: 'EFECTO' });
    // El daño del hechizo y el que se hace de verdad son cifras distintas: se enseñan las dos, con
    // su nombre (creador, 2026-12-24: «si esos daños … son el daño base o es el final»).
    const final = player?.final;
    const healed = player?.heal;
    const baseOf = (e: { min: number; max: number; perLevel?: number }): { min: number; max: number } => ({
        min: (e.min + (e.perLevel ?? 0) * level) * scale,
        max: (e.max + (e.perLevel ?? 0) * level) * scale,
    });
    const sum = (list: { min: number; max: number }[]): { min: number; max: number } =>
        list.reduce((a, x) => ({ min: a.min + x.min, max: a.max + x.max }), { min: 0, max: 0 });
    const hitElements = tr(elementsText([...new Set(hitsOf(sp).map((e) => e.element))]));
    if (final) {
        lines.push({
            kind: 'stat',
            text: trf('Daño final: {range} de {element}', {
                range: `${final.min}–${final.max}`,
                element: hitElements,
            }),
            tone: 'rolled',
            color: '#ffe9b0',
        });
        const share = statsShare(final, sum(hitsOf(sp).map(baseOf)));
        if (share) lines.push(share);
    }
    // Todos los golpes de un hechizo que roba vida roban la misma parte.
    const steal = hitsOf(sp).find((e) => e.lifesteal)?.lifesteal ?? 0;
    const stealLine = (min: number, max: number): string =>
        trf(
            steal >= 1
                ? 'Roba vida: te cura {range} (todo lo que pega)'
                : 'Roba vida: te cura {range} ({p} % de lo que pega)',
            {
                range: `${Math.floor(min * steal)}–${Math.floor(max * steal)}`,
                p: trim(steal * 100, 0),
            },
        );
    if (steal) {
        const hit = final ?? sum(hitsOf(sp).map(baseOf));
        lines.push({ kind: 'stat', text: stealLine(hit.min, hit.max), tone: 'rolled', color: '#9fe0a0' });
    }
    if (healed) {
        lines.push({
            kind: 'stat',
            text: trf('Curación final: {range}', { range: `${healed.min}–${healed.max}` }),
            tone: 'rolled',
            color: '#9fe0a0',
        });
        const share = statsShare(healed, sum(sp.effects.flatMap((e) => (e.type === 'heal' ? [baseOf(e)] : []))));
        if (share) lines.push(share);
    }
    // El golpe de una trampa va en su propia línea, con su elemento y su color (creador, 2026-12-30:
    // «veo trampa de brasa que no dice a que elemento pega»); la de la trampa se queda con el resto.
    const shown = sp.effects.flatMap((e): SpellDef['effects'] =>
        e.type === 'trap'
            ? [
                  ...e.effects.filter((x) => x.type === 'damage'),
                  { ...e, effects: e.effects.filter((x) => x.type !== 'damage') },
              ]
            : [e],
    );
    for (const e of shown) {
        const pulse = e.type === 'zone' ? e.effects.find((x) => x.type === 'damage') : undefined;
        const color =
            e.type === 'damage'
                ? ELEMENT_COLOR[e.element]
                : pulse?.type === 'damage'
                  ? ELEMENT_COLOR[pulse.element]
                  : e.type === 'heal'
                    ? '#9fe0a0'
                    : undefined;
        const range = (x: { min: number; max: number }): string => `${Math.round(x.min)}–${Math.round(x.max)}`;
        const text =
            final && e.type === 'damage'
                ? trf('Daño base: {range} de {element}', {
                      range: range(baseOf(e)),
                      element: tr(ELEMENT_LABEL[e.element]),
                  })
                : healed && e.type === 'heal'
                  ? trf('Curación base: {range}', { range: range(baseOf(e)) })
                  : capitalize(effectText(e, content, scale, level, rank));
        lines.push({ kind: 'stat', text, tone: 'implicit', color });
        // Sub-desglose limpio para estados: duración, cada mod, narrativa
        if (e.type === 'status') lines.push(...statusDetailLines(e, content, scale, rank, false, player?.pulse, level));
    }
    // --- GOLPE CRÍTICO ---
    if (sp.critChance > 0) {
        const baseChance = sp.critChance;
        const globalCrit = player?.critChance ?? 0;
        const totalChance = Math.min(1, Math.max(0, baseChance + globalCrit));
        const mult = 1 + (sp.critBonus > 0 ? sp.critBonus : 0.5);
        lines.push({
            kind: 'section',
            text: `GOLPE CRÍTICO: ${trim(totalChance * 100, 0)} %`,
            color: CRIT_COLOR,
        });
        if (final?.critMin !== undefined)
            lines.push({
                kind: 'stat',
                text: trf('Daño final: {range} de {element}', {
                    range: `${final.critMin}–${final.critMax}`,
                    element: hitElements,
                }),
                tone: 'rolled',
                color: CRIT_COLOR,
            });
        if (steal && final?.critMin !== undefined)
            lines.push({
                kind: 'stat',
                text: stealLine(final.critMin, final.critMax ?? final.critMin),
                tone: 'rolled',
                color: '#9fe0a0',
            });
        for (const e of sp.effects) {
            if (e.type === 'damage') {
                // Con el daño final a la vista, repetir el base con crítico solo confunde.
                if (final) continue;
                const cmin = Math.round((e.min + (e.perLevel ?? 0) * level) * scale * mult);
                const cmax = Math.round((e.max + (e.perLevel ?? 0) * level) * scale * mult);
                lines.push({
                    kind: 'stat',
                    text: `${cmin}–${cmax} de daño de ${ELEMENT_LABEL[e.element]}`,
                    tone: 'rolled',
                    color: CRIT_COLOR,
                });
            } else if (e.type === 'heal') {
                // Las curas que ya enseñan su cifra final no repiten la base.
                if (healed) continue;
                const cmin = Math.round((e.min + (e.perLevel ?? 0) * level) * scale * mult);
                const cmax = Math.round((e.max + (e.perLevel ?? 0) * level) * scale * mult);
                lines.push({
                    kind: 'stat',
                    text: `Cura ${cmin}–${cmax}`,
                    tone: 'rolled',
                    color: CRIT_COLOR,
                });
            } else if (e.type === 'status') {
                const s = content.statuses[e.statusId];
                const chance = e.chance !== undefined && e.chance < 1 ? ` (${Math.round(e.chance * 100)} %)` : '';
                lines.push({
                    kind: 'stat',
                    text: `${s?.name ?? e.statusId}${chance}`,
                    tone: 'rolled',
                    color: CRIT_COLOR,
                });
                lines.push(...statusDetailLines(e, content, scale, rank, true, player?.pulse, level));
            } else if (e.type === 'shield') {
                const amt = Math.round((e.amount + (e.perLevel ?? 0) * level) * scale * 1.5);
                const dur = Math.round(e.duration * 1.5);
                lines.push({
                    kind: 'stat',
                    text: `Escudo de ${amt} durante ${trim(dur, 1)} s`,
                    tone: 'rolled',
                    color: CRIT_COLOR,
                });
            }
        }
    }
    if (player) {
        const req = spellLevelLines(sp, player, player.known);
        if (req.length) lines.push({ kind: 'sep' }, ...req);
    }
    if (rank < sp.maxRank) {
        const nextParts = [];
        // Los que llevan cifras por rango no siguen el porcentaje: se comparan en la tabla de rangos.
        if (sp.effects.some((e) => e.type !== 'status' || !(e.rankModifiers || e.rankCounter)))
            nextParts.push(`+${sp.perRank.effectPercent} % efectos`);
        nextParts.push(`coste ${spellCost(content, sp, rank + 1, level)}`);
        if (sp.perRank.cooldownPercent && sp.cooldown)
            nextParts.push(`espera ${trim(spellCooldown(sp, rank + 1), 2)} s`);
        lines.push({ kind: 'hint', text: `Siguiente rango: ${nextParts.join(', ')}` });
    }
    return lines;
}

export const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
