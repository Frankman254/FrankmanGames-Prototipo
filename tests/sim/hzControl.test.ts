// HZ-CONTROL (creador, 2026-12-24): empujones, tirones y saltos, en hechizos y en monstruos.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { rankDistance } from '../../src/rpg/effects';
import type { Enemy } from '../../src/sim/enemies';
import { World } from '../../src/sim/world';
import { dist } from '../../src/core/vec2';

const DT = 1 / 60;
const data = loadGameData();

function arena(): World {
    const w = new World(loadGameData(), { encounter: false });
    w.player.pos = { x: 10, y: 10 };
    w.player.prevPos = { x: 10, y: 10 };
    w.character.stats.set('test', [{ stat: 'maxHealth', op: 'flat', value: 100000 }]);
    w.player.health = 50000;
    return w;
}

/** Deja listo sólo el hechizo `name` y avanza hasta que lo resuelve. Devuelve dónde lo empezó. */
function use(w: World, e: Enemy, name: string, during?: () => void): { from: { x: number; y: number }; me: { x: number; y: number } } {
    e.spellCooldowns = e.def.spells.map((s) => (s.name === name ? 0 : 999));
    e.attackCooldown = 999;
    for (let i = 0; i < 600 && !(e.state === 'telegraph' && e.current.name === name); i++) w.tick(DT);
    expect(e.current.name).toBe(name);
    const from = { ...e.pos };
    const me = { ...w.player.pos };
    during?.();
    while (e.state === 'telegraph') w.tick(DT);
    return { from, me };
}

describe('habilidades propias de los monstruos', () => {
    it('la rana salta hasta donde estabas y golpea en área al caer', () => {
        const w = arena();
        const e = w.spawnEnemy('bocas_frog', { x: 17, y: 10 });
        const hp = w.player.health;
        const { from, me } = use(w, e, 'Salto venenoso');
        expect(dist(from, e.pos)).toBeGreaterThan(4);
        expect(dist(e.pos, me)).toBeLessThan(1.1);
        expect(w.player.health).toBeLessThan(hp);
    });

    it('el salto se esquiva saliendo del círculo', () => {
        const w = arena();
        const e = w.spawnEnemy('bocas_frog', { x: 17, y: 10 });
        const hp = w.player.health;
        use(w, e, 'Salto venenoso', () => {
            w.player.pos = { x: 10, y: 16 };
            w.player.prevPos = { x: 10, y: 16 };
        });
        // La regeneración puede subirla; el golpe, no bajarla.
        expect(w.player.health).toBeGreaterThanOrEqual(hp);
        expect(dist(e.pos, { x: 10, y: 10 })).toBeLessThan(1.1);
    });

    it('la lengua atrae y el coletazo aparta', () => {
        const w = arena();
        const e = w.spawnEnemy('bocas_frog', { x: 17, y: 10 });
        const a = use(w, e, 'Lengua pegajosa');
        expect(w.player.pos.x - a.me.x).toBeGreaterThan(2);

        const w2 = arena();
        const c = w2.spawnEnemy('chame_caiman', { x: 12, y: 10 });
        const b = use(w2, c, 'Coletazo');
        expect(b.me.x - w2.player.pos.x).toBeGreaterThan(2);
    });

    it('la embestida recorre su línea', () => {
        const w = arena();
        const e = w.spawnEnemy('melee', { x: 15, y: 10 });
        const { from } = use(w, e, 'Embestida');
        expect(dist(from, e.pos)).toBeGreaterThan(3);
    });

    it('un monstruo enraizado no salta de su sitio', () => {
        const w = arena();
        const e = w.spawnEnemy('bocas_frog', { x: 17, y: 10 });
        const { from } = use(w, e, 'Salto venenoso', () => {
            w.context(w.character, 'vine_arrow', e.pos, 0).applyStatus(w.enemyActor(e), data.rpg.statuses['rooted']!, 5);
        });
        expect(dist(from, e.pos)).toBeLessThan(0.3);
    });

    it('las habilidades propias no pasan a las variantes y todas las líneas tienen aviso justo', () => {
        const frog = data.enemies.archetypes['night_sato']!.spells.map((s) => s.name);
        const child = data.enemies.archetypes['comejen_raso']!.spells.map((s) => s.name);
        expect(frog).toContain('Salto de medianoche');
        expect(child).not.toContain('Salto de medianoche');
        for (const a of Object.values(data.enemies.archetypes))
            for (const s of a.spells) if (s.move || s.push) expect(s.telegraphSeconds, `${a.id}: ${s.name}`).toBeGreaterThanOrEqual(0.7);
    });
});

describe('empujar y atraer con el cazador', () => {
    const push = (id: string) => data.rpg.spells[id]!.effects.find((x) => x.type === 'knockback' || x.type === 'pull') as {
        distance: number;
        perRank?: number;
    };

    it('la pluma de garza manda más lejos cuanto más rango', () => {
        expect(rankDistance(push('heron_feather'), 1)).toBe(2);
        expect(rankDistance(push('heron_feather'), 6)).toBe(5);
    });

    it('la flecha de estero junta a los enemigos y la de pólvora los separa', () => {
        for (const [id, sign] of [['estuary_arrow', -1], ['powder_arrow', 1]] as const) {
            const w = arena();
            const center = { x: 16, y: 10 };
            const es = [{ x: 14.8, y: 10 }, { x: 17.2, y: 10 }].map((p) => w.spawnEnemy('melee', p));
            const actors = es.map((e) => w.enemyActor(e));
            const ctx = w.context(w.character, id, center, 0);
            const before = es.map((e) => dist(e.pos, center));
            const eff = data.rpg.spells[id]!.effects.find((x) => x.type === 'knockback' || x.type === 'pull')!;
            for (const a of actors) {
                if (eff.type === 'pull') ctx.pull(a, eff.distance, eff.toCenter ? center : undefined);
                else if (eff.type === 'knockback') ctx.knockback(a, eff.fromCenter ? center : ctx.origin, eff.distance);
            }
            es.forEach((e, i) => expect(Math.sign(dist(e.pos, center) - before[i]!), id).toBe(sign));
        }
    });
});
