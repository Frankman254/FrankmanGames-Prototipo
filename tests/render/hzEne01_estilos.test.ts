// HZ-ENE-01: cada criatura tiene su estilo de hechizo, y un hechizo cortado se apaga.
import { FreeCamera, NullEngine, Scene, Vector3 } from '@babylonjs/core';
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { ENEMY_STYLES, loadEnemyStyles, parseEnemyStyles, styleOf } from '../../src/data/enemyStyles';
import type { ShapeDef } from '../../src/data/schema';
import { landEnemy, warnEnemy, type EnemyCast } from '../../src/render/fx/enemyStyles';
import { SignatureFx } from '../../src/render/fx/spellSignature';

const data = loadGameData();
const styles = loadEnemyStyles();

const SHAPES: ShapeDef[] = [
    { type: 'circle', radius: 2.5 },
    { type: 'cone', length: 5, angleDeg: 70 },
    { type: 'line', length: 9, width: 1.6 },
    { type: 'square', size: 4 },
    { type: 'cross', arm: 4, width: 1.2 },
    { type: 'star', arm: 4, width: 1.2 },
];

function scene(): SignatureFx {
    const engine = new NullEngine();
    const s = new Scene(engine);
    s.activeCamera = new FreeCamera('c', new Vector3(0, 10, -10), s);
    return new SignatureFx(
        s,
        {},
        () => 0,
        () => null,
    );
}

const cast = (shape: ShapeDef): EnemyCast => ({
    shape,
    x: 0,
    z: 0,
    dir: 0.4,
    ex: 3,
    ez: 1,
    lift: 1.6,
    color: [1, 1, 1],
    ground: 'earth',
    kit: styles.kits.earth!,
    seconds: 1,
    homing: false,
});

describe('HZ-ENE-01: estilos de hechizo por criatura', () => {
    it('todas las criaturas tienen estilo y no sobra ninguna', () => {
        expect(Object.keys(styles.creatures).sort()).toEqual(Object.keys(data.enemies.archetypes).sort());
    });

    it('hay dibujos para los seis elementos', () => {
        expect(Object.keys(styles.kits).sort()).toEqual(['air', 'earth', 'fire', 'frost', 'lightning', 'water']);
    });

    it('se usan los cuatro, y los dos preferidos del creador son los más frecuentes', () => {
        const n = Object.fromEntries(ENEMY_STYLES.map((s) => [s, 0])) as Record<string, number>;
        for (const l of Object.values(styles.creatures)) n[l[0]!]!++;
        for (const s of ENEMY_STYLES) expect(n[s], s).toBeGreaterThan(5);
        expect(Math.min(n.sello!, n.emisor!)).toBeGreaterThan(Math.max(n.suelo!, n.cielo!));
    });

    it('un jefe alterna estilos según el hechizo', () => {
        expect(styleOf(styles, 'la_espeja', 0)).not.toBe(styleOf(styles, 'la_espeja', 1));
    });

    it('un estilo que no existe se rechaza', () => {
        expect(() => parseEnemyStyles({ kits: {}, creatures: { x: ['nada'] } })).toThrow(/x/);
    });

    it('cada estilo pinta aviso y golpe con cualquier forma, y el aviso se puede cortar', () => {
        for (const style of ENEMY_STYLES)
            for (const shape of SHAPES) {
                const fx = scene();
                const c = cast(shape);
                const ticket = fx.pieces.recorded(() => warnEnemy(fx, style, c));
                expect(ticket.ground.length, `${style} ${shape.type}`).toBeGreaterThan(0);
                expect(ticket.air.length, `${style} ${shape.type}`).toBeGreaterThan(0);
                expect(ticket.air.length, `${style} ${shape.type}`).toBeLessThan(200);
                fx.pieces.cut(ticket);
                expect(fx.pieces.active.ground, `${style} ${shape.type}: el suelo sigue pintado`).toBe(0);
                const golpe = fx.pieces.recorded(() => landEnemy(fx, style, c));
                expect(golpe.air.length, `${style} ${shape.type}`).toBeGreaterThan(0);
                expect(golpe.air.length, `${style} ${shape.type}`).toBeLessThan(200);
            }
    });

    it('uno que persigue no marca el suelo', () => {
        const fx = scene();
        const c = { ...cast(SHAPES[0]!), homing: true };
        expect(fx.pieces.recorded(() => warnEnemy(fx, 'emisor', c)).ground).toHaveLength(0);
    });
});
