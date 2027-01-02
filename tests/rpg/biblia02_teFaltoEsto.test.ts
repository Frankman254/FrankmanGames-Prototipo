import { describe, expect, it } from 'vitest';
import { attemptPhrase, lifeLeft, parseAttempts, recordAttempt, type BossAttempts } from '../../src/rpg/bossAttempts';
import { fearedElements } from '../../src/rpg/fears';
import { groupDamage, type DamageEvent } from '../../src/sim/damageGroups';
import { Rng } from '../../src/core/rng';
import { loadGameData } from '../../src/data';
import { ELEMENTS, type Element } from '../../src/rpg/contracts';
import type { HitSpec, StatSource } from '../../src/sim/damage';
import { World } from '../../src/sim/world';
import { hero } from './helpers';

describe('BIBLIA-02: cuánto te faltó', () => {
    it('la cifra es la verdadera y un jefe vivo nunca sale a 0', () => {
        expect(lifeLeft(120, 1000)).toBe(12);
        expect(lifeLeft(1, 100000)).toBe(1);
        expect(lifeLeft(905, 1000)).toBe(91);
        expect(lifeLeft(1000, 1000)).toBe(100);
        expect(lifeLeft(0, 0)).toBe(0);
    });

    it('solo dice «poco» cuando quedaba poco', () => {
        expect(attemptPhrase(12)).toContain('poco');
        expect(attemptPhrase(90)).not.toContain('poco');
    });

    it('guarda el mejor intento de cada jefe y devuelve el anterior', () => {
        const a: BossAttempts = {};
        expect(recordAttempt(a, 'x', 60)).toBeNull();
        expect(recordAttempt(a, 'x', 20)).toBe(60);
        expect(recordAttempt(a, 'x', 45)).toBe(20);
        expect(a).toEqual({ x: 20 });
    });

    it('lo guardado roto no entra', () => {
        expect(parseAttempts(null)).toEqual({});
        expect(parseAttempts([3])).toEqual({});
        expect(parseAttempts({ a: 20, b: 'x', c: -1, d: 400 })).toEqual({ a: 20 });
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
