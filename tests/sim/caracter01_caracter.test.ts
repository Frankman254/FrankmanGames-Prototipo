// CARACTER-01 (creador, 2026-12-21): monstruos agresivos, que respetan al fuerte y pacíficos.
// Los respetuosos no atacan a quien les saca `respectLevelGap` niveles; los pacíficos, a nadie.
// Si les pegan, se defienden, y su grupo se suma.
import { describe, expect, it } from 'vitest';
import enemiesJson from '../../data/enemies.json';
import { loadGameData, type GameData } from '../../src/data';
import { parseEnemies, type EnemyTemper } from '../../src/data/schema';
import type { Enemy } from '../../src/sim/enemies';
import { World } from '../../src/sim/world';
import { FIELD_CENTER, openField } from '../../scripts/balance/data';
import { DT, makeSessionAt } from '../../scripts/balance/scenarios';
import { withOverworldGameData } from '../fixtures/overworld';

const base = loadGameData();

/** Copia de los datos con el carácter pedido en todos los arquetipos y el margen `gap`. */
function withTemper(data: GameData, temper: EnemyTemper | undefined, gap = 3): GameData {
    const archetypes = Object.fromEntries(
        Object.entries(data.enemies.archetypes).map(([id, a]) => {
            const { temper: _old, ...rest } = a;
            return [id, temper ? { ...rest, temper } : rest];
        }),
    );
    return { ...data, enemies: { ...data.enemies, respectLevelGap: gap, archetypes } };
}

/** Jugador de nivel `level` en campo abierto y un `melee` de nivel `enemyLevel` a 8 m (dentro de su vista). */
function duel(temper: EnemyTemper | undefined, level: number, enemyLevel: number): { w: World; e: Enemy } {
    const data = withTemper(openField(base), temper);
    const s = makeSessionAt(data, 'ember_vanguard', level, 11);
    const w = new World(data, { encounter: false, character: s.character, seed: 5 });
    s.attach(w);
    w.player.pos = { ...FIELD_CENTER };
    w.player.prevPos = { ...FIELD_CENTER };
    w.player.invulnerable = 999;
    const e = w.spawnEnemy('melee', { x: FIELD_CENTER.x + 8, y: FIELD_CENTER.y }, enemyLevel);
    expect(8).toBeLessThan(e.def.sightRange);
    return { w, e };
}

const run = (w: World, seconds: number): void => {
    for (let i = 0; i < Math.round(seconds / DT); i++) w.tick(DT);
};

describe('CARACTER-01: carácter de los monstruos', () => {
    it('agresivo (sin campo): te ataca en cuanto te ve, como siempre', () => {
        const { w, e } = duel(undefined, 8, 2);
        run(w, 2);
        expect(e.state).not.toBe('idle');
    });

    it('respeta al fuerte: a quien le saca 3 niveles o más no le ataca hasta que le pega', () => {
        const { w, e } = duel('respectful', 8, 2);
        run(w, 4);
        expect(e.state).toBe('idle');
        w.enemyActor(e).takeDamage(1);
        run(w, 0.5);
        expect(e.state).not.toBe('idle');
    });

    it('respeta al fuerte: a quien le saca menos de 3 niveles sí le ataca', () => {
        const { w, e } = duel('respectful', 4, 2);
        run(w, 2);
        expect(e.state).not.toBe('idle');
    });

    it('pacífico: no ataca ni a un nivel 4 siendo de nivel 30, hasta que le pegan', () => {
        const { w, e } = duel('peaceful', 4, 30);
        run(w, 4);
        expect(e.state).toBe('idle');
        w.enemyActor(e).takeDamage(1);
        run(w, 0.5);
        expect(e.state).not.toBe('idle');
    });

    it('cohesión: si le pegas a un pacífico de un grupo, el resto del grupo se suma', () => {
        const w = new World(withTemper(withOverworldGameData(), 'peaceful'), { zones: true, seed: 5 });
        w.player.invulnerable = 999;
        const g = w.population!.zones.flatMap((z) => z.groups).find((x) => x.members.length >= 2)!;
        const [first, ...rest] = g.members.map((id) => w.enemies.get(id)!);
        // Junto al grupo, nadie se mueve.
        w.player.pos = { x: g.anchor.x + 4, y: g.anchor.y };
        w.player.prevPos = { ...w.player.pos };
        run(w, 1);
        expect([first, ...rest].map((e) => e!.state)).toEqual([first, ...rest].map(() => 'idle'));
        w.enemyActor(first!).takeDamage(1);
        run(w, 0.2);
        for (const e of rest) expect(e.state).not.toBe('idle');
    });

    it('propuesta de la rebanada: quién respeta al fuerte, quién es pacífico, y las variantes no heredan', () => {
        const a = base.enemies.archetypes;
        expect(base.enemies.respectLevelGap).toBe(3);
        for (const id of ['duende_tirapiedras', 'duende_escondedor', 'comejen_raso'])
            expect(a[id]!.temper, id).toBe('respectful');
        expect(a['talingo_carterista']!.temper).toBe('peaceful');
        // Los arquetipos base siguen agresivos (propuesta sin aplicar), y las variantes no heredan.
        for (const id of [
            'alpha_wolf',
            'night_sato',
            'trapper',
            'goblin_veteran',
            'duende_ladron',
            'gallote_rey',
            'chame_crab',
        ])
            expect(a[id]!.temper, id).toBeUndefined();
    });

    it('datos: "aggressive" equivale a no poner nada; un valor raro o un respetuoso sin margen fallan', () => {
        const raw = structuredClone(enemiesJson) as unknown as {
            respectLevelGap?: number;
            archetypes: Record<string, Record<string, unknown>>;
        };
        raw.archetypes['melee']!['temper'] = 'aggressive';
        expect(parseEnemies(raw).archetypes['melee']!.temper).toBeUndefined();
        raw.archetypes['melee']!['temper'] = 'timido';
        expect(() => parseEnemies(raw)).toThrow(/temper/);
        raw.archetypes['melee']!['temper'] = 'respectful';
        delete raw.respectLevelGap;
        expect(() => parseEnemies(raw)).toThrow(/respectLevelGap/);
    });
});
