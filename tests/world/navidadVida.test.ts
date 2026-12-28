// Navidad (creador, 2026-12-26): criaturas, personajes, misiones y mazmorras de la isla.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { loadDungeons } from '../../src/data/dungeonSchema';
import { Character } from '../../src/rpg/character';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/core/rng';
import { generateFloor } from '../../src/world/dungeon';
import {
    NAVIDAD,
    navidadBocas,
    navidadCriaturas,
    navidadInicio,
    navidadSitio,
    navidadSolids,
} from '../../src/world/navidad';

const data = loadGameData();
const dungeons = loadDungeons(data);
const rpg = data.rpg;
const mapa = Object.values(dungeons).filter((d) => d.mapa === 'navidad');
const solid = (p: { x: number; y: number }, r: number) =>
    navidadSolids().some((s) => Math.abs(p.x - s.x) < s.w / 2 + r && Math.abs(p.y - s.y) < s.d / 2 + r);

describe('Navidad · vida de la isla', () => {
    it('cada boca del mapa es la entrada de su mazmorra, y al revés', () => {
        const bocas = navidadBocas();
        expect(bocas.map((b) => b.dungeon).sort()).toEqual(mapa.map((d) => d.id).sort());
        for (const b of bocas) {
            const e = dungeons[b.dungeon]!.entrance;
            expect([e.x, e.y, e.facingDeg], b.dungeon).toEqual([b.x, b.y, b.facingDeg]);
        }
    });

    it('cada mazmorra tiene un guardián de puerta de la isla, a su lado y fuera de los muros', () => {
        for (const d of mapa) {
            const npc = rpg.npcs[d.entranceNpc!]!;
            expect(npc.navidad, d.id).toBe(true);
            expect(Math.hypot(npc.position.x - d.entrance.x, npc.position.y - d.entrance.y)).toBeLessThan(7);
            expect(solid(npc.position, 0.4), d.id).toBe(false);
        }
    });

    it('las criaturas existen, caben y no salen encima de la plaza ni de quien guarda la puerta', () => {
        const plaza = { x: NAVIDAD.origen.x + NAVIDAD.plaza.x, y: NAVIDAD.origen.y + NAVIDAD.plaza.y };
        const wardens = Object.values(rpg.npcs).filter((n) => n.navidad);
        for (const c of navidadCriaturas()) {
            const label = `${c.archetype} ${c.at.x},${c.at.y}`;
            expect(data.enemies.archetypes[c.archetype], label).toBeDefined();
            expect(solid(c.at, 0.6), label).toBe(false);
            expect(Math.hypot(c.at.x - plaza.x, c.at.y - plaza.y), label).toBeGreaterThan(NAVIDAD.plaza.radio + 8);
            for (const w of wardens)
                expect(Math.hypot(c.at.x - w.position.x, c.at.y - w.position.y), label).toBeGreaterThan(8);
        }
    });

    it('todos los pisos se generan con sus bichos y el último tiene su jefe', () => {
        for (const d of mapa)
            d.floors.forEach((_, i) => {
                const f = generateFloor(d, i);
                expect(f.spawns.length, `${d.id} ${i}`).toBeGreaterThan(0);
                expect(f.spawns.some((s) => s.guardian)).toBe(i === d.floors.length - 1);
            });
    });
});

describe('Navidad · la cadena de misiones se puede terminar', () => {
    it('del árbol a la estrella, en orden, dejando la estrella al pie del árbol', () => {
        const rng = new Rng(4);
        const h = Character.create(rpg, 'mangrove_hunter', 'Prueba', rng);
        const s = new GameSession(rpg, h, rng);
        const log = s.questLog;
        while (h.level < 20) h.gainXp(h.xpToNext - h.xp);
        const chain = Object.values(rpg.quests).filter((q) => q.chain === 'Navidad del istmo');
        expect(chain).toHaveLength(8);
        for (const [i, q] of chain.entries()) {
            // Cada una pide la anterior, y quien la da y la recibe vive en la isla.
            expect(q.requires).toEqual(i ? [chain[i - 1]!.id] : []);
            expect(rpg.npcs[q.giver]!.navidad && rpg.npcs[q.turnIn]!.navidad, q.id).toBe(true);
            expect(log.accept(q.id).ok, q.id).toBe(true);
            for (const o of q.objectives) {
                if (o.type === 'kill')
                    for (let n = 0; n < o.count; n++) log.signal({ type: 'kill', archetype: o.archetypes[0]! });
                else if (o.type === 'talk') log.signal({ type: 'talk', npcId: o.npcId });
                else if (o.type === 'dungeon')
                    log.signal({ type: 'dungeon', dungeonId: o.dungeon, floor: 2, last: true });
                else if (o.type === 'leave') {
                    expect(h.inventory.count(o.itemId)).toBe(1);
                    expect(solid(o, 0) || Math.hypot(o.x - 7110, o.y - 120) < 10).toBe(true);
                    log.signal({ type: 'position', x: o.x, y: o.y });
                    expect(h.inventory.count(o.itemId)).toBe(0);
                } else throw new Error(`${q.id}: objetivo ${o.type} sin probar`);
            }
            expect(log.turnIn(q.id, q.turnIn).ok, q.id).toBe(true);
        }
    });
});

describe('ISLA-NAV-01 · las cuatro zonas grandes', () => {
    const zonas = NAVIDAD.rincones.filter((r) => r.campo);
    const o = NAVIDAD.origen;

    it('cada zona llega como mucho a su tope: 50, 100, 150 y 200', () => {
        const topes = zonas.map((z) => navidadSitio(o.x + z.x, o.y + z.y)!.levelMax);
        topes.forEach((t, i) => expect(t, zonas[i]!.id).toBeLessThanOrEqual([50, 100, 150, 200][i]!));
        zonas.forEach((z, i) => {
            const d = dungeons[z.boca.dungeon]!;
            expect(d.floors).toHaveLength(10);
            expect(data.enemies.archetypes[d.floors[9]!.guardian!.archetype]).toBeDefined();
            expect(rpg.enemies[d.floors[9]!.guardian!.archetype]!.level).toBe([50, 100, 150, 200][i]);
        });
    });

    it('en el piso 10 hay un vecino que saca a la entrada, y no aparece en la isla', () => {
        for (const z of zonas) {
            const npc = rpg.npcs[dungeons[z.boca.dungeon]!.exitNpc!]!;
            expect(npc.salida && !npc.navidad, z.id).toBe(true);
            const acts = Object.values(npc.dialogue.nodes).flatMap((n) => n.options.flatMap((x) => x.actions ?? []));
            expect(acts.map((a) => a.type)).toEqual(['leaveDungeon']);
        }
    });

    it('desde la llegada se camina hasta cada boca y cada criatura', () => {
        const paso = 1;
        const cerrado = new Set<string>();
        const R = 0.45;
        for (const s of navidadSolids())
            for (let x = Math.ceil(s.x - s.w / 2 - R); x <= s.x + s.w / 2 + R; x += paso)
                for (let y = Math.ceil(s.y - s.d / 2 - R); y <= s.y + s.d / 2 + R; y += paso) cerrado.add(`${x},${y}`);
        const ini = navidadInicio();
        const cola: [number, number][] = [[Math.round(ini.x), Math.round(ini.y)]];
        const visto = new Set([cola[0]!.join()]);
        for (let i = 0; i < cola.length; i++) {
            const [x, y] = cola[i]!;
            for (const [a, b] of [
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1],
            ] as const) {
                const k = `${x + a},${y + b}`;
                if (visto.has(k) || cerrado.has(k)) continue;
                expect(visto.size, 'se sale de la isla').toBeLessThan(200000);
                visto.add(k);
                cola.push([x + a, y + b]);
            }
        }
        const llega = (x: number, y: number, m: number): boolean => {
            for (let a = -m; a <= m; a++)
                for (let b = -m; b <= m; b++) if (visto.has(`${Math.round(x) + a},${Math.round(y) + b}`)) return true;
            return false;
        };
        for (const b of navidadBocas()) expect(llega(b.x, b.y, 3), b.dungeon).toBe(true);
        for (const c of navidadCriaturas())
            expect(llega(c.at.x, c.at.y, 1), `${c.archetype} ${c.at.x},${c.at.y}`).toBe(true);
    });

    it('las misiones de cada zona piden terminar su mazmorra y matar a su jefe', () => {
        const isla = Object.values(rpg.quests).filter((q) => q.chain === 'La isla sorpresa');
        expect(isla).toHaveLength(8);
        for (const z of zonas) {
            const q = isla.find((x) => x.objectives.some((k) => k.type === 'dungeon' && k.dungeon === z.boca.dungeon))!;
            const jefe = dungeons[z.boca.dungeon]!.floors[9]!.guardian!.archetype;
            expect(
                q.objectives.some((k) => k.type === 'kill' && k.archetypes.includes(jefe)),
                z.id,
            ).toBe(true);
            expect(q.giver).toBe(dungeons[z.boca.dungeon]!.entranceNpc);
            expect(q.requires).toHaveLength(1);
        }
    });
});
