// Mejores combinaciones de equipo, puntos y hechizos por clase a nivel 100, 150 y 200 (creador, 2026-12-30:
// «arma las mejores combinaciones de las 3 clases para nivel 200 150 y 100»). Busca por ascenso desde los
// conjuntos completos y puntúa el daño que se sostiene 30 s con el recurso que da ese equipo.
//   npx vite-node scripts/balance/mejoresEquipos.ts <clase> <nivel>     → una línea JSON
//   npx vite-node scripts/balance/mejoresEquipos.ts unir <archivos…>    → data/dev/mejores.json
import { readFileSync, writeFileSync } from 'node:fs';
import { Rng } from '../../src/core/rng';
import { Character } from '../../src/rpg/character';
import { allocatedStatCapital } from '../../src/rpg/statCapital';
import {
    HUACA_SLOTS,
    type EffectDef,
    type Element,
    type EquipSlot,
    type ItemDef,
    type ItemInstance,
    type PrimaryStat,
} from '../../src/rpg/contracts';
import { isTwoHanded, kindOf, slotsFor } from '../../src/rpg/items';
import { rankAtLevel } from '../../src/rpg/spellRank';
import { compileSpell } from '../../src/rpg/spells';
import { previewHit } from '../../src/sim/damage';
import { buildData, rawData } from './data';
import { presetPointCosts } from '../../src/dev/presets';

const SECONDS = 30;
/** Ritmo de una persona (creador, 2026-12-31): un hechizo cada 0,9 s, más lo que tarde en prepararse. */
const HAND_SECONDS = 0.9;
/** Los estados que queman tienen un tope de cargas: parte de lo que se relanza se pierde. */
const STACK_SHARE = 0.5;
const WEAPONS: Record<string, string[]> = {
    ember_vanguard: ['sword', 'axe', 'mace', 'greatsword', 'hammer', 'spear'],
    storm_weaver: ['wand', 'orb', 'staff'],
    mangrove_hunter: ['bow', 'crossbow'],
};
const OFFHAND: Record<string, string[]> = {
    ember_vanguard: ['shield', 'buckler', 'sword', 'axe', 'mace'],
    storm_weaver: ['orb', 'wand', 'shield', 'buckler'],
    mangrove_hunter: ['shield', 'buckler'],
};
type Slots = Partial<Record<EquipSlot, string>>;
type Points = Partial<Record<PrimaryStat, number>>;

function search(cls: string, level: number): object {
    const { rpg } = buildData(rawData());
    const ch = Character.create(rpg, cls, 'Prueba', new Rng(1));
    ch.level = level;
    const costs = presetPointCosts(rpg);
    const budget = (level - 1) * rpg.progression.statPointsPerLevel;
    const rules = { elementStat: rpg.rules.elementStat, resistCap: rpg.progression.resistCap };
    const factors = rpg.progression.spellRankFactors!;
    const inst = new Map<string, ItemInstance>();
    for (const d of Object.values(rpg.items)) {
        if (!slotsFor(d).length || d.level > level) continue;
        const it = ch.items.create(d.id, 1);
        it.rolled = d.rolls.map((r) => ({ stat: r.stat, op: r.op, value: r.max }));
        inst.set(d.id, it);
    }
    const usable = [...inst.keys()].map((id) => rpg.items[id]!).filter((d) => d.level >= level * 0.4 || d.slot === 'huaca' || d.slot === 'mount');
    const fits = (d: ItemDef, slot: EquipSlot): boolean =>
        slotsFor(d).includes(slot) &&
        (slot !== 'weapon' || WEAPONS[cls]!.includes(kindOf(d)!)) &&
        (slot !== 'offhand' || OFFHAND[cls]!.includes(kindOf(d)!));

    // Golpes de cada hechizo a su rango: directos, zonas y estados que queman.
    const known = Object.values(rpg.spells).filter((s) => !s.devOnly && (s.classId === cls || s.classId === null) && (s.unlockLevel ?? 1) <= level);
    const spells = known.map((def) => {
        const rank = def.classId ? rankAtLevel(def, level, rpg.progression.maxLevel, factors) : def.maxRank;
        const c = compileSpell(rpg, def, rank, level);
        const hits: { min: number; max: number; element: Element; scaling: number; times: number }[] = [];
        const add = (e: EffectDef, power: number, times: number): void => {
            if (e.type === 'damage') {
                const up = (e.perLevel ?? 0) * level;
                hits.push({ min: (e.min + up) * power, max: (e.max + up) * power, element: e.element, scaling: e.scaling ?? 0, times });
            } else if (e.type === 'zone') for (const x of e.effects) add(x, power, times * Math.max(1, (e.duration / e.every) * 0.5));
            else if (e.type === 'trap') for (const x of e.effects) add(x, power, times);
            else if (e.type === 'status') {
                const st = rpg.statuses[e.statusId];
                if (st?.kind === 'debuff' && st.tick) add(st.tick.effect, 1, STACK_SHARE * times * ((e.duration ?? st.duration) / st.tick.every) * (e.chance ?? 1));
            }
        };
        for (const e of def.effects) add(e, c.power, 1);
        return { id: def.id, c, hits, spread: def.area.type === 'single' ? 1 : 1.5 };
    });
    const evalSheet = (): { score: number; dps: number; use: Map<string, number> } => {
        const attacker = { stats: ch.stats, mainStat: ch.mainStat, affinity: ch.affinity, affinityBonus: ch.affinityBonus };
        const dmg = (h: { min: number; max: number; element: Element; scaling: number }, cc: number, cb: number): number => {
            const p = previewHit({ ...h, critChance: cc, critBonus: cb }, attacker, null, rules);
            return ((p.min + p.max) / 2) * (1 - p.critChance) + ((p.critMin + p.critMax) / 2) * p.critChance;
        };
        const pool = ch.maxResource + ch.stats.get('resourceRegen') * SECONDS;
        const cdr = 1 - Math.min(0.4, ch.stats.get('cooldownReduction'));
        const acts = spells
            .filter((s) => s.hits.length)
            .map((s) => ({
                id: s.id,
                d: s.hits.reduce((a, h) => a + dmg(h, s.c.critChance, s.c.critBonus) * h.times, 0) * s.spread,
                cost: s.c.cost,
                t: Math.max(s.c.globalCooldown, HAND_SECONDS) + s.c.castTime,
                max: s.c.cooldown > 0 ? 1 + SECONDS / (s.c.cooldown * cdr) : Infinity,
            }));
        let best = { total: -1, use: new Map<string, number>() };
        for (let l = 0; l <= 24; l += 2)
            for (const perSecond of [0, 250, 600, 1200, 2000, 3500]) {
                const price = l === 0 ? 0 : 0.4 * 1.28 ** l;
                let time = SECONDS, left = pool, total = 0;
                const use = new Map<string, number>();
                const net = (a: (typeof acts)[number]): number => a.d - price * a.cost - perSecond * a.t;
                for (const a of [...acts].sort((x, y) => net(y) - net(x))) {
                    if (net(a) <= 0) break;
                    const n = Math.min(a.max, time / a.t, a.cost > 0 ? left / a.cost : Infinity);
                    if (n <= 0) continue;
                    time -= n * a.t; left -= n * a.cost; total += n * a.d; use.set(a.id, n);
                }
                if (total > best.total) best = { total, use };
            }
        const w = ch.weapon()?.weapon;
        const basic = w ? dmg({ min: w.min, max: w.max, element: w.element, scaling: rpg.rules.basicScaling }, 0, 0) / 1.4 : 0;
        const dps = best.total / SECONDS + basic;
        return { score: dps * ch.maxHealth ** 0.25, dps, use: best.use };
    };
    const put = (slots: Slots, points: Points): void => {
        for (const k of Object.keys(ch.equipment.slots) as EquipSlot[]) delete ch.equipment.slots[k];
        for (const [k, id] of Object.entries(slots) as [EquipSlot, string][]) ch.equipment.slots[k] = inst.get(id)!;
        (ch as { allocated: Points }).allocated = { ...points };
        (ch as unknown as { refreshLevel(): void }).refreshLevel();
        (ch as unknown as { refreshEquipment(): void }).refreshEquipment();
    };
    const score = (s: Slots, p: Points): number => (put(s, p), evalSheet().score);
    const wear = (base: Slots, d: ItemDef, slot: EquipSlot): Slots | null => {
        if (!fits(d, slot)) return null;
        const s = { ...base, [slot]: d.id };
        if (slot === 'weapon' && isTwoHanded(d)) delete s.offhand;
        if (slot === 'offhand' && s.weapon && isTwoHanded(rpg.items[s.weapon]!)) return null;
        if (slot === 'ring1' && s.ring2 === d.id) return null;
        if (slot === 'ring2' && s.ring1 === d.id) return null;
        return s;
    };
    const units = (stat: PrimaryStat, left: number, p: Points): number => {
        let n = 0;
        while (allocatedStatCapital({ ...p, [stat]: n + 10 }, costs) <= left) n += 10;
        return n;
    };
    const plans: Points[] = [];
    const elements = [...new Set(Object.values(rules.elementStat))] as PrimaryStat[];
    for (const a of elements)
        for (const share of [1, 0.75, 0.5, 0.35])
            for (const b of share === 1 ? [a] : ([...elements, 'vitality'] as PrimaryStat[])) {
                if (a === b && share < 1) continue;
                const p: Points = {};
                p[a] = units(a, budget * share, {});
                if (a !== b) p[b] = units(b, budget, p);
                plans.push(p);
            }
    const setIds = [...new Set(usable.map((d) => d.setId).filter(Boolean))] as string[];
    const setSlots = setIds.map((id) => usable.filter((d) => d.setId === id && !d.weapon));
    const SLOTS: EquipSlot[] = ['weapon', 'offhand', 'head', 'chest', 'hands', 'feet', 'ring1', 'ring2', 'amulet', 'back', 'waist', 'mount'];
    const climb = (s0: Slots, p0: Points): { s: Slots; p: Points; v: number } => {
        let s = s0, p = p0, v = score(s, p);
        for (let round = 0; round < 6; round++) {
            const before = v;
            for (const q of plans) { const x = score(s, q); if (x > v) [p, v] = [q, x]; }
            for (const pieces of setSlots) {
                let t: Slots | null = { ...s };
                for (const d of pieces) t = t && wear(t, d, d.slot === 'ring' ? 'ring1' : (slotsFor(d)[0] as EquipSlot));
                if (t) { const x = score(t, p); if (x > v) [s, v] = [t, x]; }
            }
            for (const slot of SLOTS)
                for (const d of usable) {
                    const t = wear(s, d, slot);
                    if (t) { const x = score(t, p); if (x > v) [s, v] = [t, x]; }
                }
            if (v <= before * 1.0005) break;
        }
        return { s, p, v };
    };
    const base: Slots = {};
    Object.values(rpg.items).filter((d) => d.slot === 'huaca' && d.level <= level).slice(0, 6).forEach((d, i) => (base[HUACA_SLOTS[i]!] = d.id));
    const starts = elements.map((e) => {
        const p: Points = { [e]: units(e, budget, {}) };
        return climb(base, p);
    });
    const win = starts.sort((a, b) => b.v - a.v)[0]!;
    // Los puntos que sobran del reparto de diez en diez, a Vitalidad.
    let spare = 0;
    const base0 = win.p.vitality ?? 0;
    while (allocatedStatCapital({ ...win.p, vitality: base0 + spare + 1 }, costs) <= budget) spare++;
    if (spare) win.p = { ...win.p, vitality: base0 + spare };
    put(win.s, win.p);
    const end = evalSheet();
    const helps = known.filter((s) => !end.use.has(s.id));
    const rank = (t: (typeof known)[number]): number => {
        const has = (x: string): boolean => t.effects.some((e) => e.type === x);
        if (has('heal') || has('shield')) return 0;
        if (t.effects.some((e) => e.type === 'status' && rpg.statuses[e.statusId]?.kind === 'buff')) return 1;
        if (has('dash') || has('blink') || has('recoil')) return 2;
        return 3;
    };
    const hotbar = [
        ...[...end.use].sort((a, b) => b[1] - a[1]).map(([id]) => id),
        ...helps.sort((a, b) => rank(a) - rank(b) || (b.unlockLevel ?? 1) - (a.unlockLevel ?? 1)).map((s) => s.id),
    ].slice(0, rpg.progression.hotbarSize);
    // Las de nivel 1 siempre van en la barra.
    for (const id of ch.classDef.startingSpells) if (!hotbar.includes(id)) hotbar[hotbar.length - 1] = id;
    return {
        classId: cls,
        level,
        dps: Math.round(end.dps),
        vida: Math.round(ch.maxHealth),
        recurso: Math.round(ch.maxResource),
        regen: +ch.stats.get('resourceRegen').toFixed(1),
        critico: +ch.stats.get('critChance').toFixed(2),
        potencia: Math.round(ch.stats.get('power')),
        stats: win.p,
        equipment: win.s,
        spells: known.filter((s) => s.classId === null).map((s) => ({ spellId: s.id, rank: s.maxRank })),
        hotbar,
        usa: Object.fromEntries([...end.use].map(([k, v]) => [k, +v.toFixed(1)])),
        otros: starts.map((x) => [Object.keys(x.p).join('+'), Math.round(x.v)]),
    };
}

const args = process.argv.slice(2).filter((a) => !a.endsWith('vite-node') && !a.endsWith('mejoresEquipos.ts'));
if (args[0] === 'unir') {
    const { rpg } = buildData(rawData());
    const builds = args.slice(1).map((f) => JSON.parse(readFileSync(f, 'utf8')) as Record<string, any>);
    const setsOf = (eq: Record<string, string>): string => {
        const n = new Map<string, number>();
        for (const id of Object.values(eq)) { const s = rpg.items[id]?.setId; if (s) n.set(s, (n.get(s) ?? 0) + 1); }
        return [...n].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]).map(([s, c]) => `${rpg.sets[s]!.name} (${c})`).join(' + ');
    };
    const LABEL: Record<string, string> = { strength: 'Fuerza', agility: 'Agilidad', intellect: 'Intelecto', calm: 'Calma', flow: 'Caudal', will: 'Voluntad', vitality: 'Vitalidad', spirit: 'Espíritu' };
    const presets = builds
        .sort((a, b) => a.classId.localeCompare(b.classId) || a.level - b.level)
        .map((b) => ({
            id: `mejor_${b.classId}_${b.level}`,
            name: `${rpg.classes[b.classId]!.name} ${b.level} · la que más pega`,
            description: `Conjuntos: ${setsOf(b.equipment)}. Puntos: ${Object.entries(b.stats).map(([k, v]) => `${v} de ${LABEL[k]}`).join(', ')}. Tiradas al máximo.`,
            group: b.level >= 200 ? 'alta' : b.level >= 150 ? 'alta' : 'media',
            role: 'daño',
            classId: b.classId,
            level: b.level,
            stats: b.stats,
            equipment: b.equipment,
            spells: b.spells,
            hotbar: b.hotbar,
            inventory: [{ itemId: 'health_potion', quantity: 20 }, { itemId: 'resource_tonic', quantity: 20 }],
            pet: null,
            gold: 100000,
            place: { zone: 'raspadura' },
            timeOfDay: 0.4,
            rollQuality: 1,
            characterName: 'Prueba',
        }));
    // Un personaje de 200 con las ocho partes del conjunto de gala (creador, 2026-12-31: «un personaje full optimizado»).
    for (const p of presets.filter((x) => x.level === 200)) {
        const el = p.stats.will ? 'lightning' : 'fire';
        const equipment = { ...p.equipment };
        for (const d of Object.values(rpg.items))
            if (d.setId === `mid_185_${el}_gala` && !d.weapon && d.slot !== 'offhand')
                equipment[d.slot === 'ring' ? 'ring1' : d.slot!] = d.id;
        presets.push({
            ...p,
            id: p.id.replace('mejor_', 'completo_'),
            name: p.name.replace('la que más pega', 'conjunto completo'),
            description: `Las ocho partes del conjunto ${rpg.sets[`mid_185_${el}_gala`]!.name}: más recurso, más regeneración y más velocidad, y menos daño que la que más pega. Tiradas al máximo.`,
            equipment,
        });
    }
    writeFileSync('data/dev/mejores.json', JSON.stringify({
        _estado: 'PROPUESTA',
        _nota: 'Las combinaciones que más daño sostienen 30 s por clase a nivel 100, 150 y 200, y un personaje de 200 con el conjunto completo. Lo genera scripts/balance/mejoresEquipos.ts: no se edita a mano.',
        allStones: true,
        presets,
    }, null, 2) + '\n');
} else console.log(JSON.stringify(search(args[0]!, Number(args[1]))));
