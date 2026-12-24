// VFX-04: la Flecha de pólvora vuela en arco hasta el punto apuntado y estalla
// al caer. Se prueba la parábola (extremos, cima, altura según distancia), los
// datos de `fx.json` y que el suceso de lanzamiento trae el punto ya recortado
// al alcance, el mismo donde la simulación aplica el daño.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { loadFx, parseFx } from '../../src/data/fxSchema';
import fxJson from '../../data/fx.json';
import { Character } from '../../src/rpg/character';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/core/rng';
import { World } from '../../src/sim/world';
import type { GameEvent } from '../../src/sim/events';
import { arcApex, arcPoint, arcSeconds, arcTangent, groundDistance } from '../../src/render/fx/arcShot';

const fx = loadFx();
const def = fx.arcShot;

describe('parábola del proyectil en arco', () => {
    const from = { x: 0, y: 1.2, z: 0 };

    it('sale de la mano, cae en el punto y la cima está a mitad del vuelo', () => {
        const to = { x: 7, y: 0.1, z: 0 };
        const h = arcApex(groundDistance(from, to), def);
        const p = { x: 0, y: 0, z: 0 };
        expect(arcPoint(from, to, h, 0, p)).toEqual(from);
        expect(arcPoint(from, to, h, 1, p)).toEqual(to);
        arcPoint(from, to, h, 0.5, p);
        expect(p.x).toBeCloseTo(3.5);
        expect(p.y).toBeCloseTo((from.y + to.y) / 2 + h);
        // Ningún punto del vuelo pasa de la cima ni baja del suelo de llegada.
        for (let k = 0; k <= 1.0001; k += 0.05) {
            arcPoint(from, to, h, k, p);
            expect(p.y).toBeLessThanOrEqual((from.y + to.y) / 2 + h + 1e-9 + Math.abs(from.y - to.y) / 2);
            expect(p.y).toBeGreaterThanOrEqual(to.y - 1e-9);
        }
    });

    it('a 3, 7 y 11 m la cima sube con la distancia, con tope', () => {
        const [h3, h7, h11] = [3, 7, 11].map((d) => arcApex(d, def));
        expect(h3).toBeLessThan(h7!);
        expect(h7).toBeLessThanOrEqual(h11!);
        expect(arcApex(1000, def)).toBe(def.heightMax);
        expect(h3).toBeCloseTo(def.heightBase + def.heightPerMeter * 3);
    });

    it('el vuelo dura distancia / velocidad, con un mínimo para los tiros cortos', () => {
        expect(arcSeconds(11, def)).toBeCloseTo(11 / def.speed);
        expect(arcSeconds(0.5, def)).toBe(def.minSeconds);
    });

    it('la flecha mira hacia arriba al salir y hacia abajo al caer', () => {
        const to = { x: 11, y: 0, z: 0 };
        const h = arcApex(11, def);
        const t = { x: 0, y: 0, z: 0 };
        expect(arcTangent(from, to, h, 0, t).y).toBeGreaterThan(0);
        expect(arcTangent(from, to, h, 1, t).y).toBeLessThan(0);
        expect(t.x).toBeGreaterThan(0);
    });
});

describe('datos del arco en fx.json', () => {
    it('la Flecha de pólvora vuela en arco y su id existe', () => {
        expect(def.spells).toContain('powder_arrow');
        const spells = loadGameData().rpg.spells;
        for (const id of def.spells) expect(spells[id], id).toBeDefined();
    });

    it('sin bloque arcShot no vuela nada en arco', () => {
        const raw = { ...(fxJson as Record<string, unknown>) };
        delete raw['arcShot'];
        expect(parseFx(raw).arcShot.spells).toEqual([]);
    });
});

describe('el lanzamiento trae el punto real del área', () => {
    function hunter(): World {
        const data = loadGameData();
        const rng = new Rng(1);
        const s = new GameSession(data.rpg, Character.create(data.rpg, 'mangrove_hunter', 'Prueba', rng), rng);
        const w = new World(data, { encounter: false, character: s.character, seed: 1 });
        s.attach(w);
        w.player.pos = { x: 10, y: 10 };
        w.player.prevPos = { x: 10, y: 10 };
        return w;
    }
    function castAt(w: World, x: number, y: number): Extract<GameEvent, { type: 'cast' }> | undefined {
        w.player.cooldowns = {};
        w.player.gcd = 0;
        w.player.resource = w.player.maxResource;
        expect(w.commandCast('powder_arrow', { point: { x, y }, targetId: null })).toBeNull();
        const out: GameEvent[] = [];
        for (let i = 0; i < 30; i++) {
            w.tick(1 / 60);
            out.push(...w.drainEvents());
        }
        return out.find((e): e is Extract<GameEvent, { type: 'cast' }> => e.type === 'cast');
    }

    it('dentro del alcance, el punto apuntado', () => {
        const ev = castAt(hunter(), 17, 10);
        expect(ev?.aim).toEqual({ x: 17, y: 10 });
    });

    it('fuera del alcance, el punto recortado al borde (donde cae el daño)', () => {
        const w = hunter();
        const ev = castAt(w, 40, 10);
        const range = w.spell('powder_arrow').range;
        expect(ev?.aim?.y).toBeCloseTo(10);
        expect(ev!.aim!.x - 10).toBeLessThanOrEqual(range);
        expect(ev!.aim!.x - 10).toBeGreaterThan(range - 1);
    });
});
