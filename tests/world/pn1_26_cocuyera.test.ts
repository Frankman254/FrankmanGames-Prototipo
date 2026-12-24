// PN1-26: la Cocuyera, zona de luciérnagas (franja 4–6) con su charca y luces de ambiente de noche.
import { describe, expect, it } from 'vitest';
import firefliesJson from '../../data/fireflies.json';
import vegetationJson from '../../data/vegetation.json';
import weatherJson from '../../data/weather.json';
import { loadGameData } from '../../src/data';
import { Pathfinder } from '../../src/sim/pathfinder';
import { levelRangeOf } from '../../src/sim/levelRange';
import { Rng } from '../../src/core/rng';
import { rollLevel, ZoneMap } from '../../src/sim/zones';
import { fireflyAt, fireflyGlow, loadFireflies, swarmFireflies } from '../../src/world/fireflies';
import { buildOverworld } from '../../src/world/overworld';
import { worldData } from '../fixtures/overworld';

const def = loadFireflies(firefliesJson);
const night = (weatherJson as { night: { start: number; end: number } }).night;
const data = loadGameData();
const zones = new ZoneMap(data.zones);
const zone = zones.get('sabanas_cocuyera')!;

describe('PN1-26 · zona de la Cocuyera', () => {
    it('existe, dentro de la franja 1–10, y se resuelve en su propio terreno', () => {
        expect(zone).toBeDefined();
        expect(zone.levelMin).toBeGreaterThanOrEqual(1);
        expect(zone.levelMax).toBeLessThanOrEqual(10);
        for (const s of def.swarms) expect(zones.zoneAt({ x: s.x, y: s.y })?.id, s.id).toBe('sabanas_cocuyera');
    });

    it('como las otras franjas locales de Sabanas: misma densidad, grupos y reaparición, y sus monstruos salen solo de 4 a 6', () => {
        const parent = zones.get('sabanas')!;
        // PN1-26c (creador 2026-12-20: «los bichos que afuera no existen»): la zona es pequeña (~0,35 ha)
        // y con la densidad de Sabanas salía un solo bicho; la suya es mayor (PROPUESTA).
        expect(zone.density).toBeGreaterThan(parent.density);
        expect(zone.group).toEqual(parent.group);
        expect(zone.respawnSeconds).toBe(parent.respawnSeconds);
        const rng = new Rng(20261218);
        const at = { x: 245, y: 35 };
        for (const s of zone.spawns) {
            const range = levelRangeOf(data.zones.archetypeLevels!, s.archetype, data.rpg.enemies[s.archetype]!.level);
            for (let i = 0; i < 200; i++) {
                const lv = rollLevel(rng, zone, s.levelBonus ?? 0, at, range);
                expect(lv, s.archetype).toBeGreaterThanOrEqual(zone.levelMin);
                expect(lv, s.archetype).toBeLessThanOrEqual(zone.levelMax);
            }
        }
    });

    it('la flora propia ocupa la misma zona', () => {
        const biome = (vegetationJson as { biomes: { id: string; areas: unknown }[] }).biomes.find((b) => b.id === 'sabanas_cocuyera');
        expect(biome).toBeDefined();
        expect(biome!.areas).toEqual(zone.areas);
    });

    it('tiene su charca', () => {
        const a = zone.areas[0] as { x: number; y: number; radius: number };
        const pond = worldData().terrain.ponds.find((p) => Math.hypot(p.x - a.x, p.y - a.y) < a.radius);
        expect(pond).toBeDefined();
    });

    it('se llega a pie desde el final del camino hasta la charca', () => {
        const local = buildOverworld(worldData());
        local.stream.ensure(180, 0, 300, 90);
        const path = new Pathfinder(local.grid).findPath({ x: 214, y: 46 }, { x: 230, y: 38 });
        expect(path.length).toBeGreaterThan(0);
        const end = path[path.length - 1]!;
        expect(Math.hypot(end.x - 230, end.y - 38)).toBeLessThan(1.5);
    });
});

describe('PN1-26 · luciérnagas', () => {
    it('cada enjambre queda dentro de la zona y siempre sale igual', () => {
        const a = zone.areas[0] as { x: number; y: number; radius: number };
        for (const s of def.swarms) {
            const flies = swarmFireflies(def, s);
            expect(flies).toHaveLength(s.count);
            expect(swarmFireflies(def, s)).toEqual(flies);
            for (const f of flies) {
                expect(Math.hypot(f.x - s.x, f.z - s.y)).toBeLessThanOrEqual(s.radius + 1e-9);
                expect(Math.hypot(f.x - a.x, f.z - a.y)).toBeLessThan(a.radius);
                expect(f.lift).toBeGreaterThanOrEqual(s.height[0]);
                expect(f.lift).toBeLessThanOrEqual(s.height[1]);
            }
        }
    });

    it('apagadas de día, encendidas de noche, con rampas suaves al anochecer y al amanecer', () => {
        expect(fireflyGlow(def, night, 0.5)).toBe(0);
        expect(fireflyGlow(def, night, 0.0)).toBe(1);
        expect(fireflyGlow(def, night, night.start)).toBe(1);
        expect(fireflyGlow(def, night, night.end - 0.001)).toBe(1);
        expect(fireflyGlow(def, night, night.start - def.fade - 0.001)).toBe(0);
        expect(fireflyGlow(def, night, night.end + def.fade + 0.001)).toBe(0);
        const dusk = fireflyGlow(def, night, night.start - def.fade / 2);
        const dawn = fireflyGlow(def, night, night.end + def.fade / 2);
        expect(dusk).toBeGreaterThan(0.2);
        expect(dusk).toBeLessThan(0.8);
        expect(dawn).toBeGreaterThan(0.2);
        expect(dawn).toBeLessThan(0.8);
        // Sin saltos a lo largo del día.
        let prev = fireflyGlow(def, night, 0);
        for (let t = 0.001; t < 1; t += 0.001) {
            const g = fireflyGlow(def, night, t);
            expect(Math.abs(g - prev), `t=${t.toFixed(3)}`).toBeLessThan(0.08);
            prev = g;
        }
    });

    it('también vale con una noche que no cruza la medianoche', () => {
        const n = { start: 0.3, end: 0.5 };
        expect(fireflyGlow(def, n, 0.4)).toBe(1);
        expect(fireflyGlow(def, n, 0.8)).toBe(0);
    });

    it('cada luz deriva cerca de su sitio y parpadea entre 0 y 1', () => {
        const s = def.swarms[0]!;
        const f = swarmFireflies(def, s)[0]!;
        let lit = 0;
        for (let t = 0; t < 60; t += 0.1) {
            const p = fireflyAt(def, f, 10, t);
            expect(Math.hypot(p.x - f.x, p.z - f.z)).toBeLessThanOrEqual(def.drift.radius * Math.SQRT2 + 1e-9);
            expect(p.y).toBeGreaterThan(10);
            expect(p.light).toBeGreaterThanOrEqual(0);
            expect(p.light).toBeLessThanOrEqual(1);
            if (p.light > 0) lit++;
        }
        // Encendida más o menos la fracción `on` del tiempo.
        expect(lit / 600).toBeGreaterThan(def.blink.on - 0.15);
        expect(lit / 600).toBeLessThan(def.blink.on + 0.15);
    });

    it('rechaza datos mal formados', () => {
        expect(() => loadFireflies({ ...firefliesJson, fade: 0.5 })).toThrow(/fade/);
        expect(() => loadFireflies({ ...firefliesJson, swarms: [firefliesJson.swarms[0], firefliesJson.swarms[0]] })).toThrow(/repite/);
    });
});
