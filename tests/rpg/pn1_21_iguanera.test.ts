// PN1-21: Iguanera tiene recursos de nivel 1 y su propio yunque, telar y alambique, para que los
// PNJ tutoriales de cada oficio enseñen a recoger y a fabricar sin ir a Villa Raspadura.
import { describe, expect, it } from 'vitest';
import { loadGameData, rpgRawFiles } from '../../src/data';
import { parseRpgContent } from '../../src/rpg/content';
import { Character } from '../../src/rpg/character';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/sim/rng';
import { World } from '../../src/sim/world';
import zones from '../../data/zones.json';

const data = loadGameData();
const jobs = data.rpg.professions;
const igu = (zones as unknown as { zones: Array<{ id: string; areas?: Array<{ x: number; y: number; radius: number }> }> }).zones.find(
    (z) => z.id === 'iguanera',
)!.areas![0]!;
const inIguanera = (p: { x: number; y: number }): boolean => Math.hypot(p.x - igu.x, p.y - igu.y) <= igu.radius;

describe('PN1-21 · oficios en Iguanera', () => {
    it('hay recursos de nivel 1 de leñador, minero y campesino en la isla', () => {
        for (const job of ['woodcutter', 'miner', 'farmer']) {
            const grove = jobs.groves.find(
                (g) => inIguanera(g) && jobs.nodes[g.node]!.profession === job && jobs.nodes[g.node]!.level === 1,
            );
            expect(grove, job).toBeDefined();
            expect(grove!.count).toBeGreaterThan(0);
        }
    });

    it('cada taller original tiene una copia en la isla, del mismo oficio y forma', () => {
        for (const id of ['forge', 'loom', 'still']) {
            const copy = Object.values(jobs.stations).find((s) => s.of === id);
            expect(copy, id).toBeDefined();
            expect(inIguanera(copy!)).toBe(true);
            expect(copy!.profession).toBe(jobs.stations[id]!.profession);
            expect(copy!.shape).toBe(jobs.stations[id]!.shape);
        }
    });

    it('una copia que apunta a un taller que no existe no pasa la validación', () => {
        const raw = JSON.parse(JSON.stringify(rpgRawFiles())) as Record<string, any>;
        raw['professions'].stations.forge_iguanera.of = 'no_existe';
        expect(() => parseRpgContent(raw as never, Object.keys(data.enemies.archetypes))).toThrow(/forge_iguanera\.of/);
    });

    it('junto al yunque de Iguanera se fabrica una receta del yunque original', () => {
        const rng = new Rng(4);
        const s = new GameSession(data.rpg, Character.create(data.rpg, 'storm_weaver', 'Forja', rng), rng);
        const w = new World(data, { encounter: false, character: s.character, seed: 4 });
        s.attach(w);
        const anvil = Object.values(jobs.stations).find((x) => x.of === 'forge')!;
        s.character.give('ore', 3);
        s.character.give('wood_cedar', 1);
        w.player.pos = { x: anvil.x + 1, y: anvil.y };
        expect(s.nearStation('forge')).toBe(true);
        expect(s.craft('short_sword').ok).toBe(true);
        expect(s.character.inventory.count('short_sword')).toBe(1);
        // Lejos de cualquier yunque, no.
        w.player.pos = { x: anvil.x + 40, y: anvil.y };
        expect(s.nearStation('forge')).toBe(false);
    });
});
