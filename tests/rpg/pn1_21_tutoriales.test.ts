// PN1-21: un PNJ por oficio en Iguanera, cada uno con una misión que enseña a recolectar o a
// fabricar con los recursos y talleres de la isla (publicados por «PN1 · Oficios y pesca»).
// Nombres, textos y recompensas: PROPUESTA.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import type { RpgContent } from '../../src/rpg/content';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/core/rng';
import { ZoneMap } from '../../src/sim/zones';

const data = loadGameData();
const rpg: RpgContent = data.rpg;
const raw = (await import('../../data/rpg/professions.json')).default as unknown as {
    stations: Record<string, { x: number; y: number; of?: string }>;
    groves: { node: string; x: number; y: number; radius: number }[];
    recipes: Record<string, { profession: string; level: number; output: string }>;
};

const TUTOR: Record<string, { npc: string; quest: string }> = {
    woodcutter: { npc: 'lena_igu', quest: 'q_ofi_lena' },
    farmer: { npc: 'campo_igu', quest: 'q_ofi_campo' },
    miner: { npc: 'mina_igu', quest: 'q_ofi_mina' },
    fisher: { npc: 'pesca_igu', quest: 'q_ofi_pesca' },
    smith: { npc: 'forja_igu', quest: 'q_ofi_forja' },
    tailor: { npc: 'telar_igu', quest: 'q_ofi_telar' },
};

describe('PN1-21 · tutoriales de oficio en Iguanera', () => {
    it('cada oficio tiene su PNJ en el muelle seguro, con una misión que él da y recibe', () => {
        const zones = new ZoneMap(data.zones);
        expect(Object.keys(TUTOR).sort()).toEqual(Object.keys(rpg.professions.professions).sort());
        for (const [prof, { npc, quest }] of Object.entries(TUTOR)) {
            const n = rpg.npcs[npc]!;
            expect(n, npc).toBeDefined();
            expect(zones.zoneAt(n.position)?.id, npc).toBe('iguanera_muelle');
            const q = rpg.quests[quest]!;
            expect([q.giver, q.turnIn, q.zone, q.chain], `${prof}`).toEqual([npc, npc, 'iguanera', 'Oficios de Iguanera']);
            expect(q.objectives.at(-1), quest).toMatchObject({ type: 'talk', npcId: npc });
        }
    });

    it('ningún PNJ queda encima de un taller ni dentro de un bosque', () => {
        for (const { npc } of Object.values(TUTOR)) {
            const p = rpg.npcs[npc]!.position;
            for (const [id, s] of Object.entries(raw.stations))
                expect(Math.hypot(p.x - s.x, p.y - s.y), `${npc} junto a ${id}`).toBeGreaterThan(8);
            for (const g of raw.groves)
                expect(Math.hypot(p.x - g.x, p.y - g.y), `${npc} en el bosque ${g.node}`).toBeGreaterThan(g.radius + 2);
        }
    });

    it('los que fabrican piden la receta de nivel 1 de su oficio que se puede hacer en Iguanera', () => {
        const made: Record<string, string> = { farmer: 'seco_del_regreso', smith: 'short_sword', tailor: 'padded_vest' };
        for (const [prof, item] of Object.entries(made)) {
            const recipe = raw.recipes[item]!;
            expect([recipe.profession, recipe.level, recipe.output]).toEqual([prof, 1, item]);
            const objs = rpg.quests[TUTOR[prof]!.quest]!.objectives;
            expect(objs.some((o) => o.type === 'collect' && o.itemId === item), prof).toBe(true);
        }
        const gathered: Record<string, string> = { woodcutter: 'wood_cedar', miner: 'ore' };
        for (const [prof, item] of Object.entries(gathered)) {
            const objs = rpg.quests[TUTOR[prof]!.quest]!.objectives;
            expect(objs[0], prof).toMatchObject({ type: 'collect', itemId: item });
        }
        expect(rpg.quests['q_ofi_pesca']!.objectives[0]!.type).toBe('fish');
    });

    it('se juega el del leñador: los leños se quedan y se entrega a Tomás', () => {
        const rng = new Rng(21);
        const h = Character.create(rpg, 'storm_weaver', 'Prueba', rng);
        const s = new GameSession(rpg, h, rng);
        const log = s.questLog;
        expect(log.accept('q_ofi_lena').ok).toBe(false); // antes, los satos de Eligio
        log.restore({ active: [], completed: ['q_igu_satos'], tracked: null });
        expect(log.accept('q_ofi_lena').ok).toBe(true);
        h.give('wood_cedar', 5);
        log.signal({ type: 'talk', npcId: 'lena_igu' });
        expect(log.turnIn('q_ofi_lena', 'lena_igu').ok).toBe(true);
        expect(h.inventory.count('wood_cedar')).toBe(5);
    });
});
