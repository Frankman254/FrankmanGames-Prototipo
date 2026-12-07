// MAPA-01: la flecha del jugador apunta hacia donde mira el personaje, y el fondo del mundo
// en vectores dice lo mismo que el atlas (mar, tierra que se pisa, tierra cerrada).
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { loadWorldData } from '../../src/data/worldData';
import { World } from '../../src/sim/world';
import { regionAt } from '../../src/world/atlas';
import { buildOverworld } from '../../src/world/overworld';
import { buildMapFrame } from '../../src/ui/map/mapFeed';
import { backdropKindAt, buildMapBackdrop, buildMapVectors } from '../../src/ui/map/mapImage';
import { headingFromFacing, playerArrowAngle, projectToMinimap } from '../../src/ui/map/mapLogic';
import { makeSessionAt } from '../../scripts/balance/scenarios';

/** Hacia dónde apunta en pantalla la flecha de `drawMarker('player', …, angle)`: punta en (0, −1) girada. */
const arrowScreenDir = (angle: number): { x: number; y: number } => ({ x: Math.sin(angle), y: -Math.cos(angle) });

describe('MAPA-01: flecha del jugador', () => {
    it('el rumbo sale del facing de la simulación: este, norte, oeste y sur', () => {
        expect(headingFromFacing(0)).toBeCloseTo(Math.PI / 2); // +x = este
        expect(headingFromFacing(Math.PI / 2)).toBeCloseTo(0); // +y = norte
        expect(headingFromFacing(Math.PI)).toBeCloseTo(-Math.PI / 2); // −x = oeste
        expect(Math.abs(headingFromFacing(-Math.PI / 2))).toBeCloseTo(Math.PI); // sur
    });

    it('en pantalla la flecha apunta al punto que el personaje tiene delante, con norte fijo o girando con la cámara', () => {
        const center = { x: 40, y: -12 };
        for (const facing of [0, 0.4, 1.3, 2.9, -2.2, -0.7]) {
            for (const cameraYaw of [0, 0.9, -1.7, 3]) {
                const f = { heading: headingFromFacing(facing), cameraYaw };
                for (const mapYaw of [0, cameraYaw]) {
                    const ahead = { x: center.x + Math.cos(facing) * 5, y: center.y + Math.sin(facing) * 5 };
                    const q = projectToMinimap(ahead, center, mapYaw, 10, 200);
                    const len = Math.hypot(q.x - 100, q.y - 100);
                    const want = { x: (q.x - 100) / len, y: (q.y - 100) / len };
                    const got = arrowScreenDir(playerArrowAngle(f, mapYaw));
                    expect(got.x, `facing ${facing} cámara ${cameraYaw} mapa ${mapYaw}`).toBeCloseTo(want.x, 6);
                    expect(got.y).toBeCloseTo(want.y, 6);
                }
            }
        }
    });

    it('no depende de la cámara: con la cámara de espaldas, la flecha sigue al personaje', () => {
        const f = { heading: headingFromFacing(0), cameraYaw: Math.PI * 1.5 };
        const d = arrowScreenDir(playerArrowAngle(f, 0));
        expect(d.x).toBeCloseTo(1); // mira al este: derecha del mapa
        expect(d.y).toBeCloseTo(0);
    });

    it('el fotograma del mapa lleva el rumbo del personaje del mundo', () => {
        const data = loadGameData();
        const s = makeSessionAt(data, 'storm_weaver', 1, 1, false);
        const world = new World(data, { encounter: false, character: s.character });
        for (const facing of [0, Math.PI / 2, 2.5]) {
            world.player.facing = facing;
            const f = buildMapFrame({
                world,
                session: s,
                cameraYawDeg: 123,
                inside: null,
                zones: data.zones,
                waters: [],
                names: {},
                stones: [],
                landmarks: [],
            });
            expect(f.heading).toBeCloseTo(headingFromFacing(facing));
            expect(f.cameraYaw).toBeCloseTo((123 * Math.PI) / 180);
        }
    });
});

describe('MAPA-01: mapa en vectores', () => {
    const ow = buildOverworld(loadWorldData());
    const bounds = ow.def.world!;
    const colors = { water: '#000000', land: '#111111', closed: '#222222', path: '#333333' };

    it('el fondo vectorial coincide con el atlas en todo el mundo (muestras cada 48 m)', () => {
        const b = buildMapBackdrop(ow.atlas, bounds, ow.def.paths, colors);
        let n = 0;
        let bad = 0;
        for (let z = bounds.z0 + 24; z < bounds.z1; z += 48) {
            for (let x = bounds.x0 + 24; x < bounds.x1; x += 48) {
                n++;
                const r = regionAt(ow.atlas, x, z);
                const inClearing = (bounds.clearings ?? []).some((c) => (x - c.x) ** 2 + (z - c.z) ** 2 <= c.radius ** 2);
                const truth = inClearing || (r && bounds.playable.includes(r.id)) ? 1 : r ? 2 : 0;
                if (backdropKindAt(b, x, z) !== truth) bad++;
            }
        }
        expect(n).toBeGreaterThan(10000);
        expect(bad).toBe(0);
    });

    it('los vectores de la parcela llevan caminos, estanques, casas y árboles', () => {
        const trees = [{ x: 10, y: 20, r: 1.6 }];
        const v = buildMapVectors(ow.def, ow.vegetation.props, trees);
        expect(v.paths.length).toBe(ow.def.paths.filter((p) => p.points.length > 1).length);
        expect(v.ponds.length).toBe(ow.def.ponds.length);
        expect(v.houses.length).toBe(ow.vegetation.props.filter((p) => p.kind === 'house').length);
        expect(v.trees).toEqual(trees);
        expect(v.pathColor).toMatch(/^#[0-9a-f]{6}$/);
    });
});
