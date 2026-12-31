import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { World } from '../../src/sim/world';
import { BOSS_SEALS } from '../../src/sim/bossSeal';

const data = loadGameData();
const DT = 1 / 30;
/** Arena con un jefe en pelea al lado del jugador, que no muere. */
function fight(archetype: string): { w: World; boss: ReturnType<World['spawnEnemy']>; step(n: number): void } {
    const w = new World(data, { seed: 7, encounter: false });
    const at = w.player.pos;
    const boss = w.spawnEnemy(archetype, { x: at.x + 5, y: at.y }, null, null, true);
    boss.state = 'acquire';
    const step = (seconds: number): void => {
        for (let t = 0; t < seconds; t += DT) {
            w.character.restore();
            w.tick(DT);
        }
    };
    step(0.2);
    return { w, boss, step };
}
const hurt = (w: World, id: number): number => {
    const e = w.enemies.get(id)!;
    const before = e.health;
    (w as unknown as { strike: (...a: unknown[]) => number }).strike(
        w.character,
        w.enemyActor(e),
        { min: 10, max: 10, element: 'earth', scaling: 0, critChance: 0, critBonus: 0 },
        null,
    );
    return before - e.health;
};

describe('jefes con protección en el mundo', () => {
    it.each([...BOSS_SEALS.keys()])('%s empieza protegido, con algo que hacer a la vista', (id) => {
        const { w, boss } = fight(id);
        const v = w.sealViews()[0]!;
        expect(v.sealed).toBe(true);
        expect(hurt(w, boss.id)).toBe(0);
        if (v.kind === 'guardias') expect(w.enemies.minionsOf(boss.id)).toBe(v.total);
        else expect(v.objects.length).toBeGreaterThanOrEqual(v.total);
        for (const o of v.objects) expect(w.grid.walkable(o.pos)).toBe(true);
    });

    it('Papá Nico: tocar los faroles lo abre, recibe daño, y al cerrarse pide otra cosa', () => {
        const { w, boss, step } = fight('papa_nico');
        for (const o of w.sealViews()[0]!.objects) {
            w.player.pos = { ...o.pos };
            w.player.path.length = 0;
            step(0.1);
        }
        expect(w.sealViews()[0]!.sealed).toBe(false);
        expect(hurt(w, boss.id)).toBeGreaterThan(0);
        step(BOSS_SEALS.get('papa_nico')!.abiertoSegundos + 0.2);
        const after = w.sealViews()[0]!;
        expect(after.sealed).toBe(true);
        expect(after.kind).toBe('golpe');
        expect(hurt(w, boss.id)).toBe(0);
    });

    it('la Espeja: al caer sus reflejos queda abierta', () => {
        const { w, boss, step } = fight('espeja_nochebuena');
        for (const m of w.enemies.list) if (m.summonerId === boss.id) m.state = 'dead';
        step(0.1);
        expect(w.sealViews()[0]!.sealed).toBe(false);
    });

    it('Don Cascabelón: esperar junto a una campana hace que su propio golpe lo abra', () => {
        const { w, step } = fight('don_cascabelon');
        for (let k = 0; k < 60 && w.sealViews()[0]!.sealed; k++) {
            const bell = w.sealViews()[0]!.objects[0]!;
            w.player.pos = { ...bell.pos };
            w.player.path.length = 0;
            step(0.5);
        }
        const v = w.sealViews()[0]!;
        expect(v.sealed).toBe(false);
        expect(v.done).toBe(1);
        expect(v.openLeft).toBeGreaterThan(8);
    });

    it('Guardián Congelado: llevarlo al fogón lo abre', () => {
        const { w, step } = fight('frio_guardian');
        for (let k = 0; k < 70 && w.sealViews()[0]!.sealed; k++) {
            const f = w.sealViews()[0]!.objects[0]!;
            w.player.pos = { ...f.pos };
            w.player.path.length = 0;
            step(0.5);
        }
        expect(w.sealViews()[0]!.done).toBe(1);
        expect(w.sealViews()[0]!.sealed).toBe(false);
    });

    it('si el jefe cae, se van sus objetos y sus guardias', () => {
        const { w, boss, step } = fight('espeja_nochebuena');
        boss.state = 'dead';
        step(0.1);
        expect(w.sealViews()).toEqual([]);
        expect(w.enemies.minionsOf(boss.id)).toBe(0);
    });
});
