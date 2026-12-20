// MAPA-RUTA-01: clic en el minimapa para caminar y ruta blanca, solo en el minimapa.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NavGrid } from '../../src/sim/navGrid';
import { MAP_DEF } from '../../src/ui/map/mapData';
import { playerRoute } from '../../src/ui/map/mapFeed';
import {
    INTERIOR_MINIMAP_SCALE,
    minimapPixelsPerMeter,
    minimapPointToWorld,
    minimapWalkTarget,
    projectToMinimap,
} from '../../src/ui/map/mapLogic';
import { RedrawGate, pushFrame } from '../../src/ui/map/minimapRedraw';
import type { MapFrame } from '../../src/ui/map/mapState';

const def = MAP_DEF.minimap;

describe('MAPA-RUTA-01 · del píxel al punto del mundo', () => {
    const player = { x: -812.5, y: 430.25 };
    const target = { x: -800, y: 441 };
    for (const yawRad of [0, 0.7, -2.4, Math.PI])
        for (const zoom of [def.zoomMin, 1, def.zoomMax])
            for (const [w, h] of [[220, 220], [400, 150], [140, 420]] as const)
                for (const ui of [0.8, 1, 1.35])
                    for (const dpr of [1, 2])
                        for (const interior of [false, true])
                            it(`ida y vuelta: giro ${yawRad.toFixed(1)}, zoom ${zoom}, ${w}×${h}, interfaz ${ui}, dpr ${dpr}${interior ? ', interior' : ''}`, () => {
                                // Igual que `Minimap.draw`: lienzo en píxeles del dispositivo.
                                const k =
                                    minimapPixelsPerMeter(def, zoom, ui * dpr) *
                                    (interior ? INTERIOR_MINIMAP_SCALE : 1);
                                const q = projectToMinimap(target, player, yawRad, k, w * ui * dpr, h * ui * dpr);
                                const rect = { left: 913, top: 41, width: w * ui, height: h * ui };
                                const back = minimapPointToWorld(
                                    { x: rect.left + q.x / dpr, y: rect.top + q.y / dpr },
                                    rect,
                                    { center: player, yawRad, zoom, cssWidth: w, interior },
                                    def,
                                )!;
                                expect(back.x).toBeCloseTo(target.x, 6);
                                expect(back.y).toBeCloseTo(target.y, 6);
                            });

    it('el centro es el jugador, arriba es el norte y la derecha el este', () => {
        const rect = { left: 0, top: 0, width: 220, height: 220 };
        const view = { center: player, yawRad: 0, zoom: 1, cssWidth: 220, interior: false };
        expect(minimapPointToWorld({ x: 110, y: 110 }, rect, view, def)).toEqual(player);
        expect(minimapPointToWorld({ x: 110, y: 0 }, rect, view, def)!.y).toBeCloseTo(player.y + def.radius);
        expect(minimapPointToWorld({ x: 220, y: 110 }, rect, view, def)!.x).toBeCloseTo(player.x + def.radius);
    });

    it('sin caja en pantalla (oculto) no hay punto', () => {
        const rect = { left: 0, top: 0, width: 0, height: 0 };
        const view = { center: player, yawRad: 0, zoom: 1, cssWidth: 220, interior: false };
        expect(minimapPointToWorld({ x: 1, y: 1 }, rect, view, def)).toBeNull();
    });
});

describe('MAPA-RUTA-01 · destinos sin suelo', () => {
    it('un punto con suelo cerca se respeta; en mitad del agua se vuelve hacia el jugador', () => {
        const g = NavGrid.fromObstacles(200, 40, 0.5, [{ x: 130, y: 20, w: 120, d: 40 }], 0.4);
        const from = { x: 10, y: 20 };
        expect(minimapWalkTarget(from, { x: 60, y: 20 }, g)).toEqual({ x: 60, y: 20 });
        const t = minimapWalkTarget(from, { x: 130, y: 20 }, g)!;
        expect(g.nearestWalkable(t)).toBeGreaterThanOrEqual(0);
        expect(t.x).toBeGreaterThan(70);
        expect(t.x).toBeLessThanOrEqual(90);
    });

    it('sin ningún suelo no hay destino y las búsquedas están contadas', () => {
        let calls = 0;
        const none = { nearestWalkable: () => (calls++, -1) };
        expect(minimapWalkTarget({ x: 0, y: 0 }, { x: 260, y: 0 }, none)).toBeNull();
        expect(calls).toBeLessThanOrEqual(26);
    });
});

describe('MAPA-RUTA-01 · ruta', () => {
    it('es la lista viva del jugador; parado no hay, y en vuelo es la recta al destino', () => {
        const path = [{ x: 1, y: 1 }, { x: 2, y: 5 }];
        expect(playerRoute({ path, moveTarget: path[1]!, flight: null })).toBe(path);
        expect(playerRoute({ path: [], moveTarget: null, flight: null })).toBeNull();
        expect(playerRoute({ path: [], moveTarget: { x: 1, y: 1 }, flight: null })).toBeNull();
        const a = playerRoute({ path: [], moveTarget: { x: 9, y: 8 }, flight: { altitude: 3 } });
        expect(a).toEqual([{ x: 9, y: 8 }]);
        expect(playerRoute({ path: [], moveTarget: { x: 7, y: 8 }, flight: { altitude: 3 } })).toBe(a);
    });

    it('entra en la huella: cambiarla repinta y quieta no', () => {
        const route = [{ x: 1, y: 1 }, { x: 2, y: 5 }];
        const f: MapFrame = {
            player: { x: 0, y: 0 }, cameraYaw: 0, inside: null, enemies: [], npcs: [], loot: [], stones: [],
            landmarks: [], quest: null, route,
        };
        const gate = new RedrawGate();
        const check = (): boolean => gate.changed((out) => pushFrame(out, f));
        expect(check()).toBe(true);
        expect(check()).toBe(false);
        route[1]!.y = 6;
        expect(check()).toBe(true);
        route.shift();
        expect(check()).toBe(true);
        expect(check()).toBe(false);
        f.route = null;
        expect(check()).toBe(true);
        expect(check()).toBe(false);
    });
});

describe('MAPA-RUTA-01 · enganches', () => {
    const read = (p: string): string => readFileSync(p, 'utf8');
    it('el mundo no dibuja la ruta y conserva la marca del destino', () => {
        const view = read('src/render/arenaView.ts');
        expect(view).not.toMatch(/pathLine|syncPathLine/);
        expect(view).toContain('this.marker.update(');
    });
    it('el lienzo camina y ya no abre el mapa con doble clic; el botón ▦ sí', () => {
        const mm = read('src/ui/map/minimap.ts');
        expect(mm).not.toContain('dblclick');
        expect(mm).toContain("mapBtn.addEventListener('click', onOpenMap)");
        expect(read('src/main.ts')).toContain('menus?.onMinimapWalk(moveFromMinimap)');
    });
});
