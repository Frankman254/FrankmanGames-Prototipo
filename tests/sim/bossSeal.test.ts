import { describe, expect, it } from 'vitest';
import { BOSS_SEALS, BossSeal, parseSeals, sealSpots, type SealDef, type SealInput } from '../../src/sim/bossSeal';

const FAR = { x: 50, y: 50 };
const input = (over: Partial<SealInput> = {}): SealInput => ({
    boss: { pos: { x: 0, y: 0 }, radius: 1 },
    players: [FAR],
    blows: [],
    guards: 0,
    ...over,
});
const def = (paso: Partial<SealDef['pasos'][number]>): SealDef => ({
    abiertoSegundos: 10,
    rendirseSegundos: 30,
    pasos: [{ tipo: 'tocar', texto: 'x', cantidad: 2, puestos: 2, distancia: 5, objeto: 'farol', ...paso }],
});
const A = { x: 5, y: 0 };
const B = { x: -5, y: 0 };

describe('protección de los jefes', () => {
    it('tocar: se abre al encenderlos todos, un rato, y se vuelve a proteger con objetos nuevos', () => {
        const s = new BossSeal(def({}));
        s.setup([A, B]);
        expect(s.sealed).toBe(true);
        expect(s.tick(0.1, input({ players: [A] }))).toBe('progress');
        expect(s.tick(0.1, input({ players: [A] }))).toBeNull();
        expect(s.tick(0.1, input({ players: [B] }))).toBe('open');
        expect(s.sealed).toBe(false);
        expect(s.tick(9.9, input())).toBeNull();
        expect(s.tick(0.2, input())).toBe('closed');
        expect(s.sealed).toBe(true);
        expect(s.needsSetup).toBe(true);
    });

    it('en orden: solo cuenta el que está encendido', () => {
        const s = new BossSeal(def({ enOrden: true }));
        s.setup([A, B]);
        expect(s.tick(0.1, input({ players: [B] }))).toBeNull();
        expect(s.tick(0.1, input({ players: [A] }))).toBe('progress');
        expect(s.tick(0.1, input({ players: [B] }))).toBe('open');
    });

    it('golpe: hace falta que el ataque del jefe caiga sobre la campana, no que el jugador la toque', () => {
        const s = new BossSeal(def({ tipo: 'golpe', objeto: 'campana', cantidad: 1 }));
        s.setup([A, B]);
        expect(s.tick(0.1, input({ players: [A] }))).toBeNull();
        const miss = { def: { type: 'circle' as const, radius: 2 }, origin: { x: 0, y: 0 }, dir: 0 };
        const onBell = { ...miss, origin: { x: 4, y: 0 } };
        // El golpe que ya venía en camino cuando salió la campana no cuenta.
        expect(s.tick(0.1, input({ blows: [onBell] }))).toBeNull();
        s.tick(2, input());
        expect(s.tick(0.1, input({ blows: [miss] }))).toBeNull();
        expect(s.tick(0.1, input({ blows: [onBell] }))).toBe('open');
    });

    it('arrastrar: el jefe tiene que quedarse junto al fogón', () => {
        const s = new BossSeal(def({ tipo: 'arrastrar', objeto: 'fogon', cantidad: 1, segundos: 1 }));
        s.setup([A, B]);
        const near = input({ boss: { pos: { x: 3, y: 0 }, radius: 1 } });
        expect(s.tick(0.6, near)).toBeNull();
        s.tick(0.1, input());
        expect(s.tick(0.6, near)).toBeNull();
        expect(s.tick(0.6, near)).toBe('open');
    });

    it('guardias: se abre cuando no queda ninguno', () => {
        const s = new BossSeal(def({ tipo: 'guardias', guardia: 'g' }));
        s.setup([]);
        expect(s.tick(0.1, input({ guards: 2 }))).toBeNull();
        expect(s.tick(0.1, input({ guards: 1 }))).toBe('progress');
        expect(s.tick(0.1, input({ guards: 0 }))).toBe('open');
    });

    it('si nadie lo logra se abre solo la mitad del tiempo: ninguna clase se queda atascada', () => {
        for (const d of BOSS_SEALS.values()) {
            const s = new BossSeal(d);
            s.setup([A, B]);
            let why = null;
            for (let t = 0; t < d.rendirseSegundos + 1 && !why; t += 0.5) why = s.tick(0.5, input({ guards: 9 }));
            expect(why).toBe('gaveUp');
            expect(s.openLeft).toBe(d.abiertoSegundos / 2);
        }
    });

    it('los sitios salen separados y solo en suelo pisable', () => {
        const spots = sealSpots({ x: 0, y: 0 }, 3, 6, 0, (p) => (p.x > 0 ? p : null));
        expect(spots).toHaveLength(1);
        expect(sealSpots({ x: 0, y: 0 }, 4, 6, 0, (p) => p)).toHaveLength(4);
    });

    it('unos datos mal escritos se rechazan con su nombre', () => {
        expect(() => parseSeals({ x: { ...def({}), pasos: [] } })).toThrow(/sellos\.x/);
        expect(() => parseSeals({ x: def({ puestos: 1 }) })).toThrow(/puestos/);
    });
});
