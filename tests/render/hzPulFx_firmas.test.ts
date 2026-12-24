// HZ-PUL-FX: cada hechizo con silueta propia, área dibujada = área que daña, y sin fugas.
import { FreeCamera, NullEngine, Scene, Vector3 } from '@babylonjs/core';
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { loadFx } from '../../src/data/fxSchema';
import type { ShapeDef } from '../../src/data/schema';
import { HeightField } from '../../src/world/terrain';
import {
    loadBodyLooks,
    loadSpellFx,
    loadSpellSignatures,
    parseBodyLooks,
    parseSpellSignatures,
} from '../../src/data/spellFxSchema';
import { Character } from '../../src/rpg/character';
import { GameSession } from '../../src/rpg/session';
import { AIR_QUADS, FxPieces, GROUND_SLOTS, LIVE_QUADS, shapeBox } from '../../src/render/fx/fxPieces';
import { insideShape, shapeReach } from '../../src/render/fx/spellSignature';
import { ringBurst } from '../../src/render/fx/spellProfile';
import { SpellFx } from '../../src/render/fx/spellFx';
import { StatusFx } from '../../src/render/fx/statusFx';
import { bodyLookFor } from '../../src/render/fx/statusVisual';
import type { GameEvent } from '../../src/sim/events';
import { Rng } from '../../src/core/rng';
import { shapeHitsCircle } from '../../src/sim/shapes';
import { World } from '../../src/sim/world';

if (typeof (globalThis as Record<string, unknown>).OffscreenCanvas === 'undefined') {
    (globalThis as Record<string, unknown>).OffscreenCanvas = class {
        constructor(
            public readonly width: number,
            public readonly height: number,
        ) {}
        getContext() {
            return new Proxy(
                { createRadialGradient: () => ({ addColorStop: () => {} }) },
                { get: (t, k) => (k in t ? t[k as keyof typeof t] : () => {}), set: () => true },
            );
        }
    };
}

const spells = loadGameData().rpg.spells;
const signatures = loadSpellSignatures();
const bodies = loadBodyLooks();
const AREAS = new Set(['circle', 'cone', 'line', 'square', 'cross', 'star']);

describe('datos de las firmas', () => {
    it('todos los hechizos tienen firma y ninguna sobra', () => {
        expect(Object.keys(signatures).sort()).toEqual(Object.keys(spells).sort());
    });

    it('no hay dos hechizos con el mismo dibujo', () => {
        const seen = new Map<string, string>();
        for (const [id, s] of Object.entries(signatures)) {
            // La silueta, sin contar el color: qué piezas, dónde y con qué dibujo.
            const shape = (l: readonly { form: string; pattern: string; place: string }[]): string =>
                l.map((p) => `${p.form}/${p.pattern}/${p.place}`).join('+');
            const key = [
                s.area ? `${s.area.pattern}/${s.area.motion}` : '-',
                shape(s.cast),
                shape(s.land),
                shape(s.hit),
                s.link?.pattern,
                s.shot?.pattern,
            ].join('|');
            expect(seen.get(key), `${id} se dibuja igual que otro`).toBeUndefined();
            seen.set(key, id);
        }
    });

    it('todo hechizo de área pinta su área, y todo hechizo pinta algo', () => {
        for (const [id, s] of Object.entries(signatures)) {
            if (AREAS.has(spells[id]!.area.type)) expect(s.area, id).toBeTruthy();
            expect(s.cast.length + s.land.length + s.hit.length + (s.link || s.shot ? 1 : 0), id).toBeGreaterThan(0);
        }
    });

    it('los hechizos que curan no estallan ni salpican', () => {
        for (const [id, def] of Object.entries(spells)) {
            const kinds = def.effects.map((e) => e.type as string);
            if (!kinds.includes('heal') || kinds.includes('damage')) continue;
            const s = signatures[id]!;
            for (const p of [...s.cast, ...s.land, ...s.hit]) {
                expect(p.pattern, id).not.toBe('burst');
                expect(p.pattern, id).not.toBe('flame');
            }
        }
    });

    it('cada potenciador del juego tiene un aspecto propio sobre el cuerpo', () => {
        const buffs = Object.entries(loadGameData().rpg.statuses).filter(([, s]) => s.kind === 'buff');
        const looks = new Map<string, string>();
        for (const id of [...buffs.map(([k]) => k), 'buff_power', 'buff_critChance', 'buff_critBonus']) {
            const look = bodyLookFor(id, bodies);
            expect(look, id).not.toBeNull();
            const key = look!.pieces.map((p) => `${p.form}/${p.pattern}`).join('+');
            expect(looks.get(key), `${id} se ve igual que otro`).toBeUndefined();
            looks.set(key, id);
        }
        // La carga acumulada lleva el hechizo en el id y comparte aspecto.
        expect(bodyLookFor('selfStack_spark', bodies)).toBe(bodies['self_stack']);
    });

    it('rechaza dibujos y formas que no existen', () => {
        const ok = { color: [1, 1, 1], cast: [{ form: 'glyph', pattern: 'sun' }] };
        expect(() => parseSpellSignatures({ signatures: { a: ok } })).not.toThrow();
        expect(() =>
            parseSpellSignatures({ signatures: { a: { ...ok, cast: [{ form: 'glyph', pattern: 'x' }] } } }),
        ).toThrow();
        expect(() =>
            parseSpellSignatures({ signatures: { a: { ...ok, cast: [{ form: 'x', pattern: 'sun' }] } } }),
        ).toThrow();
        expect(() => parseSpellSignatures({ signatures: { a: { ...ok, color: [1] } } })).toThrow();
        expect(() =>
            parseBodyLooks({ bodies: { a: { color: [1, 1, 1], pieces: [{ form: 'x', pattern: 'sun' }] } } }),
        ).toThrow();
    });
});

describe('área dibujada = área real', () => {
    const shapes = Object.entries(spells).filter(([, s]) => AREAS.has(s.area.type));

    it('la forma que reparte las piezas coincide con la que hace daño', () => {
        for (const [id, s] of shapes) {
            const def = s.area as ShapeDef;
            const reach = shapeReach(def) * 1.3;
            const placed = { def, origin: { x: 0, y: 0 }, dir: 0 };
            for (let x = -reach; x <= reach; x += reach / 23)
                for (let y = -reach; y <= reach; y += reach / 23)
                    expect(insideShape(def, x, y), `${id} en ${x},${y}`).toBe(shapeHitsCircle(placed, { x, y }, 0));
        }
    });

    it('la caja del suelo cubre la forma entera y no la encoge', () => {
        for (const [id, s] of shapes) {
            const def = s.area as ShapeDef;
            const [x0, y0, x1, y1] = shapeBox(def).box;
            const reach = shapeReach(def) * 1.2;
            for (let x = -reach; x <= reach; x += reach / 31)
                for (let y = -reach; y <= reach; y += reach / 31)
                    if (insideShape(def, x, y)) {
                        expect(x >= x0 - 1e-6 && x <= x1 + 1e-6 && y >= y0 - 1e-6 && y <= y1 + 1e-6, id).toBe(true);
                    }
        }
    });

    it('el anillo de un golpe sale donde ocurre, no al doble de distancia', () => {
        const engine = new NullEngine();
        const scene = new Scene(engine);
        const def = Object.values(loadSpellFx())[0]!.anticipation.groundRing;
        const fx = ringBurst(scene, new Vector3(10, 1, 20), def, null as never);
        fx.node!.computeWorldMatrix(true);
        const ring = scene.meshes[0]!;
        ring.computeWorldMatrix(true);
        expect(ring.getAbsolutePosition().asArray()).toEqual([10, 1, 20]);
        scene.dispose();
        engine.dispose();
    });
});

function stage() {
    const data = loadGameData();
    const rng = new Rng(1);
    const s = new GameSession(data.rpg, Character.create(data.rpg, 'mangrove_hunter', 'Prueba', rng), rng);
    const world = new World(data, { encounter: false, character: s.character, seed: 1 });
    s.attach(world);
    world.player.pos = { x: 40, y: 40 };
    world.player.prevPos = { x: 40, y: 40 };
    const engine = new NullEngine();
    const scene = new Scene(engine);
    new FreeCamera('c', new Vector3(40, 20, 20), scene);
    const ground = new HeightField(80, 80, 1, new Float32Array(81 * 81));
    const fx = new SpellFx(
        scene,
        loadFx(),
        ground,
        () => null,
        (v) => v.set(40, 1, 40),
        loadSpellFx(),
        signatures,
    );
    fx.showRange = false;
    const status = new StatusFx(scene, loadFx(), ground, () => 1.8, fx.signature!.pieces, bodies);
    return { world, scene, fx, status, end: () => (scene.dispose(), engine.dispose()) };
}

describe('piezas compartidas', () => {
    const castAll = (world: World, fx: SpellFx): void => {
        for (const ability of Object.keys(spells)) {
            const events: GameEvent[] = [{ type: 'cast', ability, targetId: null, aim: { x: 44, y: 41 } }];
            fx.handleEvents(world, events);
            fx.sync(world, 0.05);
        }
    };

    it('lanzar todos los hechizos muchas veces no deja mallas, materiales ni sistemas de más', () => {
        const { world, scene, fx, end } = stage();
        fx.sync(world, 0.016);
        castAll(world, fx);
        const count = () => [
            scene.meshes.length,
            scene.materials.length,
            scene.particleSystems.length,
            scene.transformNodes.length,
        ];
        const before = count();
        for (let i = 0; i < 6; i++) castAll(world, fx);
        expect(count()).toEqual(before);
        for (let i = 0; i < 100; i++) fx.sync(world, 0.05);
        const { ground, air, live } = fx.signature!.pieces.active;
        expect({ ground, air, live, flying: fx.signature!.flying }).toEqual({
            ground: 0,
            air: false,
            live: 0,
            flying: 0,
        });
        fx.reset();
        end();
    });

    it('el tope aguanta una multitud', () => {
        const { world, scene, fx, end } = stage();
        for (let i = 0; i < 400; i++)
            fx.handleEvents(world, [{ type: 'cast', ability: 'volcanic_fury', targetId: null, aim: { x: 44, y: 41 } }]);
        fx.sync(world, 0.1);
        expect(fx.signature!.pieces.active.ground).toBeLessThanOrEqual(GROUND_SLOTS);
        const verts = scene.meshes.filter((m) => m.name.startsWith('fxPieces')).map((m) => m.getTotalVertices());
        expect(verts).toEqual([GROUND_SLOTS * 169, AIR_QUADS * 4, LIVE_QUADS * 4]);
        end();
    });

    it('una zona viva conserva su marca aunque lluevan otros lanzamientos, y se apaga con ella', () => {
        const { scene, end } = stage();
        const pieces = new FxPieces(scene, () => 0);
        const look = {
            pat: 'fire',
            motion: 'fade',
            front: 0.2,
            color: [1, 1, 1],
            alpha: 1,
            delay: 0,
            own: true,
        } as const;
        const circle: ShapeDef = { type: 'circle', radius: 2 };
        const slot = pieces.area(circle, 0, 0, 0, { ...look, seconds: 8, keep: true, color: [1, 1, 1] });
        const until = pieces.endOf(slot);
        for (let i = 0; i < GROUND_SLOTS * 3; i++)
            expect(pieces.area(circle, 0, 0, 0, { ...look, seconds: 1, color: [1, 1, 1] })).not.toBe(slot);
        expect(pieces.endOf(slot)).toBe(until);
        pieces.endArea(slot, until);
        expect(pieces.endOf(slot)).toBe(0);
        pieces.dispose();
        end();
    });

    it('un hechizo dibuja su área desde donde se lanzó, aunque la embestida ya haya movido al jugador', () => {
        const { world, scene, fx, end } = stage();
        fx.sync(world, 0.016);
        world.player.facing = 0;
        world.player.pos = { x: 46, y: 40 };
        fx.handleEvents(world, [{ type: 'cast', ability: 'charge', targetId: null, aim: { x: 46, y: 40 } }]);
        const ground = scene.getMeshByName('fxPiecesGround')!;
        const data = ground.getVertexBuffer('position')!.getData() as Float32Array;
        const xs: number[] = [];
        for (let v = 0; v < 169; v++) xs.push(data[v * 19]!);
        const line = spells['charge']!.area as { length: number };
        expect(Math.min(...xs)).toBeCloseTo(40, 3);
        expect(Math.max(...xs)).toBeCloseTo(40 + line.length, 3);
        end();
    });

    /** Centros (x) de las piezas de aire escritas. */
    const airXs = (scene: Scene): number[] => {
        const data = scene.getMeshByName('fxPiecesAir')!.getVertexBuffer('position')!.getData() as Float32Array;
        const out: number[] = [];
        for (let o = 0; o < data.length; o += 21 * 4) if (data[o + 11]! > 0) out.push(data[o]!);
        return out;
    };

    it('un apoyo con un enemigo seleccionado se pinta sobre el lanzador, no sobre el enemigo', () => {
        const { world, scene, fx, end } = stage();
        const foe = world.spawnEnemy('melee', { x: 46, y: 40 });
        fx.sync(world, 0.016);
        fx.handleEvents(world, [{ type: 'cast', ability: 'null_veil', targetId: foe.id }]);
        const xs = airXs(scene);
        expect(xs.length).toBeGreaterThan(0);
        for (const x of xs) expect(Math.abs(x - 40)).toBeLessThan(2);
        end();
    });

    it('el trueque se ve también donde reaparece el lanzador', () => {
        const { world, scene, fx, end } = stage();
        fx.sync(world, 0.016);
        world.player.pos = { x: 47, y: 40 };
        fx.handleEvents(world, [{ type: 'cast', ability: 'storm_swap', targetId: null }]);
        expect(airXs(scene).some((x) => Math.abs(x - 47) < 0.1)).toBe(true);
        end();
    });

    it('una trampa no pinta su golpe al ponerla', () => {
        const { world, scene, fx, end } = stage();
        fx.sync(world, 0.016);
        fx.handleEvents(world, [{ type: 'cast', ability: 'bramble_snare', targetId: null, aim: { x: 46, y: 40 } }]);
        const xs = airXs(scene);
        expect(xs.length).toBeGreaterThan(0);
        for (const x of xs) expect(Math.abs(x - 46)).toBeLessThan(2);
        end();
    });

    it('los potenciadores se dibujan sin crear mallas y desaparecen con el estado', () => {
        const { world, scene, fx, status, end } = stage();
        const step = (): number => {
            fx.sync(world, 0.05);
            status.sync(world, 0.05);
            return fx.signature!.pieces.active.live;
        };
        expect(step()).toBe(0);
        const meshes = scene.meshes.length;
        const list = world.character.statuses.list;
        const def = loadGameData().rpg.statuses['iron_shout']!;
        list.push({ def, stacks: 1, remaining: 5 } as never);
        expect(step()).toBeGreaterThan(0);
        expect(scene.meshes.length).toBe(meshes);
        list.length = 0;
        expect(step()).toBe(0);
        end();
    });
});
