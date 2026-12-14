import { describe, it, expect } from 'vitest';
import { loadGameData } from '../../src/data';
import { World } from '../../src/sim/world';
import { enemyNearClick } from '../../src/ui/clickMove';

/** JUG-04: clic en el suelo cerca de un enemigo ataca en vez de mover.
 *
 * ARQ-05: antes la prueba copiaba el bucle de proximidad de `moveToGround()`
 * (main.ts) y probaba también una búsqueda de PNJ por proximidad que el juego
 * ya no hace (CLA-NPC-01: a un PNJ se le habla clicando su malla). Ahora
 * `moveToGround()` llama a `enemyNearClick`, y la prueba la usa con enemigos
 * reales de un `World` y el radio de data/player.json.
 */
const data = loadGameData();
const RADIUS = data.player.clickAttackRadius;

function arena() {
    const w = new World(data, { encounter: false });
    const spawn = (x: number, y: number) => w.spawnEnemy('melee', { x, y });
    return { w, spawn, near: (x: number, y: number) => enemyNearClick(w.enemies.list, { x, y }, RADIUS) };
}

describe('JUG-04: clic por proximidad', () => {
    describe('radios en data/player.json', () => {
        it('clickAttackRadius es un número positivo', () => {
            expect(RADIUS).toBeGreaterThan(0);
        });

        it('clickTalkRadius sigue validándose aunque ya no decide nada', () => {
            expect(data.player.clickTalkRadius).toBeGreaterThan(0);
        });

        it('el radio de ataque no es mayor que el antiguo de diálogo', () => {
            expect(RADIUS).toBeLessThanOrEqual(data.player.clickTalkRadius);
        });
    });

    describe('enemigo más cercano al punto clicado', () => {
        it('encuentra el enemigo vivo más cercano dentro del radio', () => {
            const { spawn, near } = arena();
            const a = spawn(31, 30);
            spawn(30 + RADIUS + 1, 30);
            expect(near(30, 30)).toBe(a.id);
        });

        it('ignora los enemigos muertos', () => {
            const { spawn, near } = arena();
            spawn(30.5, 30).state = 'dead';
            expect(near(30, 30)).toBeNull();
        });

        it('no selecciona si todos están fuera del radio', () => {
            const { spawn, near } = arena();
            spawn(30 + RADIUS + 5, 30);
            spawn(30, 30 + RADIUS + 10);
            expect(near(30, 30)).toBeNull();
        });

        it('elige el más cercano cuando hay varios dentro del radio', () => {
            const { spawn, near } = arena();
            spawn(31.5, 30);
            const b = spawn(30.3, 30);
            spawn(30, 31);
            expect(near(30, 30)).toBe(b.id);
        });
    });

    describe('borde del radio y orden', () => {
        it('un enemigo justo en el borde del radio no cuenta (estrictamente menor)', () => {
            const { spawn, near } = arena();
            spawn(30 + RADIUS, 30);
            expect(near(30, 30)).toBeNull();
            expect(
                enemyNearClick([{ id: 7, pos: { x: RADIUS - 1e-6, y: 0 }, state: 'idle' }], { x: 0, y: 0 }, RADIUS),
            ).toBe(7);
        });

        it('el muerto más cercano no tapa al vivo de detrás', () => {
            const { spawn, near } = arena();
            spawn(30.2, 30).state = 'dead';
            const alive = spawn(31, 30);
            expect(near(30, 30)).toBe(alive.id);
        });

        it('sin enemigos el clic mueve (null)', () => {
            expect(enemyNearClick([], { x: 0, y: 0 }, RADIUS)).toBeNull();
        });
    });
});
