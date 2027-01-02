import { describe, expect, it } from 'vitest';
import { attemptPhrase, lifeLeft, parseAttempts, recordAttempt, type BossAttempts, type LifeLeft } from '../../src/rpg/bossAttempts';
import { fearedElements } from '../../src/rpg/fears';
import { groupDamage, type DamageEvent } from '../../src/sim/damageGroups';
import { Rng } from '../../src/core/rng';
import { loadGameData } from '../../src/data';
import { ELEMENTS, type Element } from '../../src/rpg/contracts';
import type { HitSpec, StatSource } from '../../src/sim/damage';
import { World } from '../../src/sim/world';
import { hero } from './helpers';

describe('BIBLIA-02: cuánto te faltó', () => {
    it('la cifra es la vida verdadera y un jefe vivo nunca sale a 0', () => {
        expect(lifeLeft(120, 1000)).toEqual({ left: 120, max: 1000 });
        expect(lifeLeft(0.2, 100000)).toEqual({ left: 1, max: 100000 });
        expect(lifeLeft(1000, 1000)).toEqual({ left: 1000, max: 1000 });
        expect(lifeLeft(-5, 1000).left).toBe(0);
    });

    it('solo dice «solo» cuando quedaba poco, y siempre con cifras de vida', () => {
        expect(attemptPhrase(lifeLeft(120, 1000))).toMatch(/^Solo .*\{n\}.*\{max\}/);
        expect(attemptPhrase(lifeLeft(900, 1000))).toMatch(/^Le .*\{n\}.*\{max\}/);
    });

    it('guarda el mejor intento de cada jefe y devuelve el anterior', () => {
        const a: BossAttempts = {};
        const at = (n: number): LifeLeft => lifeLeft(n, 1000);
        expect(recordAttempt(a, 'x', at(600))).toBeNull();
        expect(recordAttempt(a, 'x', at(200))).toEqual(at(600));
        expect(recordAttempt(a, 'x', at(450))).toEqual(at(200));
        // El mismo jefe con más vida: se compara qué parte le quedaba.
        expect(recordAttempt(a, 'x', lifeLeft(300, 3000))).toEqual(at(200));
        expect(a).toEqual({ x: { left: 300, max: 3000 } });
    });

    it('lo guardado roto o en porcentaje no entra', () => {
        expect(parseAttempts(null)).toEqual({});
        expect(parseAttempts([3])).toEqual({});
        expect(parseAttempts({ a: { left: 20, max: 90 }, b: 'x', c: 12, d: { left: 400, max: 90 } })).toEqual({
            a: { left: 20, max: 90 },
        });
    });
});

describe('BIBLIA-02: a qué le teme', () => {
    const stats = (s: Record<string, number>): StatSource => ({ get: (k) => s[k] ?? 0 });

    it('solo los elementos con resistencia negativa, el peor primero', () => {
        expect(fearedElements(stats({ 'resist.fire': 15, 'resist.air': -5, 'resist.water': -12 }))).toEqual([
            'water',
            'air',
        ]);
        expect(fearedElements(stats({ 'resist.fire': 15 }))).toEqual([]);
    });

    it('un golpe de varios elementos lleva la marca si alguno le duele', () => {
        const hit = (element: 'fire' | 'water', weak?: true): DamageEvent => ({
            type: 'damage',
            sourceId: 1,
            targetId: 2,
            amount: 10,
            crit: false,
            element,
            toPlayer: false,
            ability: 'a',
            weak,
        });
        const first = hit('fire');
        expect(groupDamage([first, hit('water', true)]).get(first)!.weak).toBe(true);
        const plain = hit('fire');
        expect(groupDamage([plain]).get(plain)!.weak).toBe(false);
    });

    it('en el mundo se marca solo el golpe del elemento temido, y solo si pega el jugador', () => {
        const w = new World(loadGameData(), { encounter: false, character: hero(), seed: 1 });
        const e = w.spawnEnemy('alpha_wolf', { x: 12, y: 10 });
        const foe = w.enemyActor(e);
        const fears = fearedElements(foe.stats);
        expect(fears.length).toBeGreaterThan(0);
        // El golpe directo es privado: aquí importa qué suceso deja, no qué hechizo lo lanza.
        const deal = (from: unknown, to: unknown, element: Element): boolean => {
            (w as unknown as { dealDamage(s: unknown, t: unknown, h: HitSpec, tag: string): void }).dealDamage(
                from,
                to,
                { min: 5, max: 5, element, scaling: 0, critBonus: 0, critChance: 0 },
                'x',
            );
            const hit = w.drainEvents().find((x): x is DamageEvent => x.type === 'damage');
            expect(hit?.amount).toBeGreaterThan(0);
            return hit!.weak === true;
        };
        for (const el of ELEMENTS) {
            e.health = e.def.maxHealth;
            expect(deal(w.character, foe, el), el).toBe(fears.includes(el));
        }
        expect(deal(foe, w.character, fears[0]!)).toBe(false);
    });
});
