// Navidad (creador, 2026-12-26): criaturas, personajes, misiones y mazmorras de la isla.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { loadDungeons } from '../../src/data/dungeonSchema';
import { Character } from '../../src/rpg/character';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/core/rng';
import { generateFloor } from '../../src/world/dungeon';
import { NAVIDAD, navidadBocas, navidadCriaturas, navidadSolids } from '../../src/world/navidad';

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
        const chain = Object.values(rpg.quests).filter((q) => q.zone === 'navidad');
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
