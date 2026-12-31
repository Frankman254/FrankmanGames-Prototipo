import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import { CHALLENGES, ChallengeRun, challengeBonus, pickChallenges, type ChallengeId } from '../../src/rpg/challenges';

const won = (run: ChallengeRun, down = true): boolean => run.finish(down)[0]!.won;
const one = (id: ChallengeId, boss = false): ChallengeRun => {
    const r = new ChallengeRun([id], boss);
    r.tick(0.1, [1, 2]);
    return r;
};

describe('retos de combate', () => {
    it('sale uno contra dos o más, dos contra un jefe, y ninguno contra uno suelto', () => {
        const rng = new Rng(3);
        expect(pickChallenges(rng, 1, false, 9)).toEqual([]);
        for (let k = 0; k < 40; k++) {
            expect(pickChallenges(rng, 2, false, 9)).toHaveLength(1);
            const two = pickChallenges(rng, 1, true, 9);
            expect(new Set(two).size).toBe(2);
            for (const id of two) expect(CHALLENGES.retos[id].jefeUmbral).toBeDefined();
        }
    });

    it('no repite el del combate anterior ni pide más hechizos de los que tienes', () => {
        const rng = new Rng(5);
        for (let k = 0; k < 80; k++) {
            const [id] = pickChallenges(rng, 4, false, 3, ['piel_entera']);
            expect(id).not.toBe('piel_entera');
            expect(id).not.toBe('repertorio');
        }
    });

    it('cada uno se cumple o se pierde por lo suyo', () => {
        const skin = one('piel_entera');
        skin.hurt(0.2, false);
        expect(won(skin)).toBe(true);
        skin.hurt(0.25, false);
        expect(won(skin)).toBe(false);

        const feet = one('pies_ligeros');
        feet.hurt(0.01, false);
        feet.hurt(0.01, true);
        expect(won(feet)).toBe(true);
        feet.hurt(0.01, true);
        expect(won(feet)).toBe(false);

        const fast = one('de_un_tiron');
        expect(fast.limit('de_un_tiron')).toBe(8 + 6 * 2);
        fast.tick(19, [1]);
        expect(won(fast)).toBe(true);
        fast.tick(2, [1]);
        expect(won(fast)).toBe(false);

        const chain = one('en_cadena');
        chain.tick(30, [1, 2]);
        chain.kill();
        chain.tick(7, [2]);
        expect(won(chain)).toBe(true);
        chain.tick(2, [2]);
        chain.kill();
        expect(won(chain)).toBe(false);

        const many = one('repertorio');
        for (const s of ['a', 'a', 'b']) many.cast(s);
        expect(won(many)).toBe(false);
        many.cast('c');
        expect(won(many)).toBe(true);

        const dry = one('a_palo_seco');
        expect(won(dry)).toBe(true);
        dry.item();
        expect(won(dry)).toBe(false);
    });

    it('si queda alguno en pie no hay premio, y los cumplidos se suman', () => {
        expect(won(one('a_palo_seco'), false)).toBe(false);
        const both = new ChallengeRun(['a_palo_seco', 'piel_entera'], true);
        expect(challengeBonus(both.finish(true))).toEqual({ xp: 0.5, loot: 0.55 });
        both.hurt(2, false);
        expect(challengeBonus(both.finish(true))).toEqual({ xp: 0.15, loot: 0.2 });
    });
});
