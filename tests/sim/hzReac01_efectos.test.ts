// HZ-REAC-01: cada reacción hace en el juego lo que dice su ficha, y solo en la partida que las lleva encendidas.
import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import { loadGameData } from '../../src/data';
import { buildPresetSave, loadBestPresets, reactionPresets, type PresetWorld } from '../../src/dev/presets';
import { Character } from '../../src/rpg/character';
import type { Element } from '../../src/rpg/contracts';
import type { GameEvent } from '../../src/sim/events';
import { loadReactions } from '../../src/sim/reactions';
import { World } from '../../src/sim/world';

const DT = 1 / 60;
const data = loadGameData();
const pw = { zones: { get: () => undefined }, stones: ['raspadura'], home: 'raspadura', dungeons: {}, width: 0, depth: 0 } as unknown as PresetWorld;
const [preset] = reactionPresets();
const save = buildPresetSave(data.rpg, preset!, pw);

function arena(on: boolean, near = 3) {
    const { testReactions: _t, ...off } = save;
    const c = Character.fromSave(data.rpg, on ? save : off, new Rng(1));
    const w = new World(data, { encounter: false, character: c, seed: 1 });
    const foes = Array.from({ length: near }, (_, i) => {
        const e = w.spawnEnemy('melee', { x: 14 + i * 1.2, y: 10 }, 100);
        e.state = 'stagger';
        e.stateTime = -1e9;
        return e;
    });
    const actor = (e: (typeof foes)[number]) => (w as any).enemyActor(e);
    // Vida de sobra: se miran los efectos, no quién muere.
    for (const e of foes) actor(e).takeDamage = (n: number) => n;
    const hit = (i: number, element: Element, tag = 'prueba') => {
        (w as any).strike(c, actor(foes[i]!), { min: 100, max: 100, element, scaling: 0, critChance: -100, critBonus: 0, critRoll: false }, tag);
        return w.drainEvents() as GameEvent[];
    };
    const run = (s: number) => {
        const out: GameEvent[] = [];
        for (let i = 0; i < Math.round(s / DT); i++) {
            w.tick(DT);
            out.push(...w.drainEvents());
        }
        return out;
    };
    const has = (i: number, id: string) => actor(foes[i]!).statuses.has(id) as boolean;
    return { w, foes, hit, run, has };
}
const damage = (ev: GameEvent[], id: number) =>
    ev.reduce((n, e) => (e.type === 'damage' && e.targetId === id ? n + e.amount : n), 0);
const reactions = (ev: GameEvent[]) => ev.flatMap((e) => (e.type === 'reaction' ? [e.reactionId] : []));

describe('HZ-REAC-01: las 15 reacciones', () => {
    it.each(loadReactions().reactions.map((r) => [r.label, r] as const))('%s salta y avisa', (_n, r) => {
        const [a, b] = r.pair[0] === 'air' ? [r.pair[1], r.pair[0]] : r.pair;
        const t = arena(true);
        t.hit(0, a);
        expect(reactions(t.hit(0, b))).toEqual([r.id]);
        // Las dos marcas se gastan.
        expect(t.has(0, `mark_${a}`)).toBe(false);
    });

    it('el registro de combate escribe su nombre, no su clave', () => {
        expect(arena(true).w.labelOf('reaction:lava')).toBe('Lava');
    });

    it('la marca se ve en el objetivo', () => {
        const t = arena(true);
        t.hit(0, 'fire');
        expect(t.has(0, 'mark_fire')).toBe(true);
        t.run(6.2);
        expect(t.has(0, 'mark_fire')).toBe(false);
    });

    // Creador (2026-12-31): «esa reaccion debe multiplizar el daño con un multiplicador personalizado para cada reaccion».
    it.each(loadReactions().reactions.map((r) => [r.label, r] as const))('%s multiplica el golpe que la dispara', (_n, r) => {
        const [a, b] = r.pair[0] === 'air' ? [r.pair[1], r.pair[0]] : r.pair;
        const first = (ev: GameEvent[]) => ev.flatMap((e) => (e.type === 'damage' && e.ability === 'prueba' ? [e.amount] : []))[0]!;
        const alone = first(arena(true).hit(0, b));
        const t = arena(true);
        t.hit(0, a);
        expect(r.damageMultiplier).toBeGreaterThan(1);
        expect(Math.abs(first(t.hit(0, b)) - alone * r.damageMultiplier)).toBeLessThanOrEqual(1);
    });

    it('no todas multiplican lo mismo: el Choque térmico es la que más', () => {
        const list = loadReactions().reactions;
        expect(new Set(list.map((r) => r.damageMultiplier)).size).toBeGreaterThan(5);
        expect([...list].sort((a, b) => b.damageMultiplier - a.damageMultiplier)[0]!.id).toBe('thermal_shock');
    });

    it('Calambre: salta solo a los mojados, con +30 %', () => {
        const t = arena(true);
        t.hit(0, 'water');
        t.hit(1, 'water');
        const ev = t.hit(0, 'lightning');
        const first = damage(ev, t.foes[0]!.id);
        // El primero lleva el multiplicador de la reacción; el salto, solo su +30 %.
        const cramp = loadReactions().reactions.find((r) => r.id === 'cramp')!.damageMultiplier;
        expect(damage(ev, t.foes[1]!.id) / (first / cramp)).toBeCloseTo(1.3, 1);
        expect(damage(ev, t.foes[2]!.id)).toBe(0);
    });

    it('Tormenta: salta a los de al lado con el mismo golpe', () => {
        const t = arena(true);
        t.hit(0, 'lightning');
        const ev = t.hit(0, 'air');
        expect(damage(ev, t.foes[1]!.id)).toBeGreaterThan(0);
        expect(damage(ev, t.foes[2]!.id)).toBeGreaterThan(0);
        // El salto no marca ni encadena más reacciones.
        expect(reactions(ev)).toEqual(['storm']);
        expect(t.has(1, 'mark_lightning')).toBe(false);
    });

    it('Lava: quema a los que están dentro y se apaga', () => {
        const t = arena(true);
        t.hit(0, 'fire');
        t.hit(0, 'earth');
        const ev = t.run(4.1);
        expect(ev.filter((e) => e.type === 'damage' && e.ability === 'reaction:lava' && e.targetId === t.foes[0]!.id)).toHaveLength(4);
        expect(t.w.zones).toHaveLength(0);
    });

    it('Barrial frena, Ventisca deja marca de escarcha, y Vaho no apaga la quemadura', () => {
        const mud = arena(true);
        mud.hit(0, 'water');
        mud.hit(0, 'earth');
        mud.run(1.1);
        expect(mud.has(1, 'reaction_mud')).toBe(true);

        const snow = arena(true);
        snow.hit(0, 'frost');
        snow.hit(0, 'air');
        snow.run(1.1);
        expect(snow.has(1, 'mark_frost')).toBe(true);
        // Y esa marca reacciona de verdad.
        expect(reactions(snow.hit(1, 'fire'))).toEqual(['thermal_shock']);

        const fog = arena(true);
        const c = fog.w.character;
        const foe = (fog.w as any).enemyActor(fog.foes[0]);
        foe.statuses.apply(data.rpg.statuses['burn'], { source: c });
        fog.hit(0, 'fire');
        fog.hit(0, 'water');
        // Ninguna reacción le quita daño al jugador.
        expect(fog.has(0, 'burn')).toBe(true);
    });

    it('Incendio y Chubasco alcanzan a los de alrededor; Toma de tierra aturde', () => {
        const fire = arena(true);
        fire.hit(0, 'fire');
        fire.hit(0, 'air');
        expect(fire.has(2, 'burn')).toBe(true);
        const rain = arena(true);
        rain.hit(0, 'water');
        rain.hit(0, 'air');
        expect(rain.has(2, 'soaked')).toBe(true);
        const ground = arena(true);
        ground.hit(0, 'lightning');
        ground.hit(0, 'earth');
        expect(ground.has(0, 'stunned')).toBe(true);
    });

    it('el daño de una quemadura no marca ni gasta reacciones', () => {
        const t = arena(true);
        t.hit(0, 'frost');
        expect(reactions(t.hit(0, 'fire', 'status:burn'))).toEqual([]);
        expect(t.has(0, 'mark_frost')).toBe(true);
    });
});

describe('HZ-REAC-01: solo en su partida', () => {
    it('apagadas: ni marca ni reacción ni daño de más', () => {
        const t = arena(false);
        expect(t.w.devReactions).toBe(false);
        const a = damage(t.hit(0, 'fire'), t.foes[0]!.id);
        const ev = t.hit(0, 'frost');
        expect(a).toBeGreaterThan(0);
        expect(reactions(ev)).toEqual([]);
        expect(t.has(0, 'mark_fire')).toBe(false);
    });

    it('viajan con el guardado: al volver a cargar siguen encendidas', () => {
        const c = Character.fromSave(data.rpg, save, new Rng(1));
        expect(c.toSave(new Date(0)).testReactions).toBe(true);
        expect(new World(data, { encounter: false, character: c, seed: 1 }).devReactions).toBe(true);
    });

    it('ninguna otra partida de prueba las lleva', () => {
        for (const p of loadBestPresets().presets) expect(p.reactions, p.id).toBeUndefined();
        expect(Character.create(data.rpg, 'storm_weaver', 'x', new Rng(1)).toSave(new Date(0)).testReactions).toBeUndefined();
    });
});
