import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { World } from '../../src/sim/world';
import type { SpoilsView } from '../../src/rpg/contracts';

const DT = 1 / 30;
const data = loadGameData();

/** Pelea contra tres a la vez y los tumba; `spoil` estropea o no el reto antes. */
function fight(seed: number, spoil: (w: World) => void): { w: World; id: string; spoils: SpoilsView; gained: number } {
    const w = new World(data, { seed, encounter: false });
    const got: SpoilsView[] = [];
    w.character.on((e) => {
        if (e.type === 'spoils') got.push(e.spoils);
    });
    const at = w.player.pos;
    const foes = [0, 1, 2].map((k) => w.spawnEnemy('nav_duende_monte', { x: at.x + 9, y: at.y + k }));
    for (const e of foes) e.state = 'acquire';
    w.tick(DT);
    const id = w.challengeViews()[0]!.id;
    spoil(w);
    w.tick(DT);
    for (const e of foes) w.enemies.damage(e, 1e6, () => {});
    let gained = 0;
    for (let t = 0; t < 5; t += DT) {
        w.tick(DT);
        for (const ev of w.drainEvents()) if (ev.type === 'xp') gained += ev.amount;
    }
    return { w, id, spoils: got[0]!, gained };
}

describe('los retos en el mundo', () => {
    it('cumplirlo da más XP, y la ventana dice cuánta y por qué', () => {
        const seed = [...Array(60).keys()].find((s) => {
            const w = fight(s, () => {});
            return w.id === 'piel_entera';
        })!;
        const good = fight(seed, () => {});
        const bad = fight(seed, (w) => {
            // Le baja más de la mitad de la vida.
            const ev = {
                type: 'damage',
                sourceId: 1,
                targetId: w.player.id,
                amount: 1e4,
                crit: false,
                toPlayer: true,
                ability: null,
            };
            (w as unknown as { events: unknown[] }).events.push(ev);
        });
        expect(good.spoils.challenges).toEqual([{ name: 'Piel entera', won: true, xp: 0.35, loot: 0.35 }]);
        expect(bad.spoils.challenges![0]!.won).toBe(false);
        expect(bad.spoils.bonusXp).toBe(0);
        expect(good.spoils.bonusXp).toBe(Math.round(bad.spoils.xp * 0.35));
        expect(good.spoils.xp).toBe(bad.spoils.xp + good.spoils.bonusXp!);
        expect(good.gained).toBe(good.spoils.xp);
        // Sin reto cumplido el botín es el de siempre, y lo de más se suma detrás.
        const base = bad.spoils.items.map((i) => i.itemId);
        expect(good.spoils.items.map((i) => i.itemId).slice(0, base.length)).toEqual(base);
        expect(good.spoils.items).toHaveLength(base.length + good.spoils.bonusItems!);
        expect(good.w.challengeViews()).toEqual([]);
    });

    it('a la larga el botín de más es el que dice el reto', () => {
        let base = 0;
        let extra = 0;
        let expected = 0;
        for (let s = 0; s < 400; s++) {
            const { spoils } = fight(s, () => {});
            const goal = spoils.challenges![0]!;
            const more = spoils.bonusItems!;
            base += spoils.items.length - more;
            extra += more;
            if (goal.won) expected += (spoils.items.length - more) * goal.loot;
        }
        expect(base).toBeGreaterThan(300);
        expect(extra / expected).toBeGreaterThan(0.75);
        expect(extra / expected).toBeLessThan(1.25);
    });
});
