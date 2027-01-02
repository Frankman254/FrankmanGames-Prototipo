import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import type { StatusDef } from '../../src/rpg/contracts';
import type { DamageEvent } from '../../src/sim/damageGroups';
import { World } from '../../src/sim/world';
import { foeTip, statusTip } from '../../src/ui/menus/figuresTip';
import { hero } from '../rpg/helpers';

const world = (): World => new World(loadGameData(), { encounter: false, character: hero(), seed: 1 });
const burn = (every = 1): StatusDef => ({
    ...loadGameData().rpg.statuses['burn']!,
    duration: 5,
    maxStacks: 3,
    tick: { every, effect: { type: 'damage', min: 10, max: 10, element: 'fire' } },
});

describe('CIFRAS-01: lo que enseña la ficha es lo que pasa en la pelea', () => {
    it('una subida dice cuánto suma y en cuánto deja la característica', () => {
        const w = world();
        const c = w.character;
        const before = c.stats.get('power');
        const def: StatusDef = {
            ...loadGameData().rpg.statuses['hawk_eye']!,
            maxStacks: 3,
            modifiers: [{ stat: 'power', op: 'flat', value: 50 }],
        };
        c.statuses.apply(def, { duration: 8, source: c });
        c.statuses.apply(def, { duration: 8, source: c });
        const f = w.statusFigures().find((x) => x.id === 'hawk_eye')!;
        expect(f.stacks).toBe(2);
        expect(f.changes).toEqual([{ stat: 'power', op: 'flat', value: 100, before, after: before + 100 }]);
        expect(f.changes[0]!.after).toBe(c.stats.get('power'));
    });

    it('lo que promete un pulso es lo que quita, y lo que falta cuadra con lo que acaba quitando', () => {
        const w = world();
        const e = w.spawnEnemy('alpha_wolf', { x: 12, y: 10 });
        const foe = w.enemyActor(e);
        foe.statuses.apply(burn(), { duration: 5, source: w.character });
        const p = w.statusFigures(foe)[0]!.pulse!;
        expect(p.left).toBe(5);
        const hits: number[] = [];
        for (let i = 0; i < 60 * 7; i++) {
            w.tick(1 / 60);
            for (const ev of w.drainEvents())
                if (ev.type === 'damage' && (ev as DamageEvent).targetId === e.id) hits.push((ev as DamageEvent).amount);
        }
        expect(hits).toHaveLength(p.left);
        for (const n of hits) expect(n).toBe(p.max);
    });

    it('la ficha del enemigo trae su vida, lo que le entra y lo que quita, todo en cifras', () => {
        const w = world();
        const e = w.spawnEnemy('alpha_wolf', { x: 12, y: 10 });
        e.health = 73.4;
        const card = w.foeCard(e.id)!;
        expect(card.health).toBe(74);
        expect(card.maxHealth).toBe(e.def.maxHealth);
        expect(card.blows.length).toBeGreaterThan(0);
        for (const b of card.blows) expect(b.max).toBeGreaterThanOrEqual(b.min);
        const text = JSON.stringify(foeTip(card, w.content));
        expect(text).toContain(`74 / ${e.def.maxHealth}`);
        e.state = 'dead';
        expect(w.foeCard(e.id)).toBeNull();
    });

    it('un aumento suelto, sin ficha propia, también sale con su nombre y su cifra', () => {
        const w = world();
        const def = {
            id: 'buff_power',
            name: 'Buff stat',
            kind: 'buff',
            duration: 10,
            maxStacks: 1,
            modifiers: [{ stat: 'power', op: 'flat', value: 40 }],
        } as unknown as StatusDef;
        w.character.statuses.apply(def, { duration: 10, source: w.character });
        const text = JSON.stringify(statusTip(w.statusFigures()[0]!, w.content));
        expect(text).not.toContain('Buff stat');
        expect(text).toContain('40');
    });
});
