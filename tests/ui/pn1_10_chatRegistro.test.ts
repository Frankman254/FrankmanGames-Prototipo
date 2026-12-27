// PN1-10: el chat como registro de las misiones (fases, «Misión cumplida», objetos y monedas).
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import type { SessionEvent } from '../../src/rpg/contracts';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/core/rng';
import { sessionChatLines } from '../../src/ui/sessionChat';

const rpg = loadGameData().rpg;
const text = (e: SessionEvent): string[] => sessionChatLines(e, rpg).map((l) => l.parts.map((p) => p.text).join(''));

describe('PN1-10: el chat como registro', () => {
    it('una misión jugada deja en el chat: nueva, cada fase, lista, entregas, cumplida y lo que da', () => {
        const rng = new Rng(3);
        const h = Character.create(rpg, 'mangrove_hunter', 'Prueba', rng);
        const s = new GameSession(rpg, h, rng);
        s.questLog.restore({ active: [], completed: [], tracked: null });
        const lines: string[] = [];
        s.on((e) => lines.push(...text(e)));
        const log = s.questLog;
        // «Percas para la cena»: pescar 3 y entregar 2 percas.
        log.accept('q_perch_supper');
        for (let i = 0; i < 3; i++) {
            h.give('fish_silver_perch', 1);
            log.signal({ type: 'fish', itemId: 'fish_silver_perch' });
        }
        h.emit({ type: 'changed' });
        log.turnIn('q_perch_supper', 'fisher');
        const name = rpg.quests['q_perch_supper']!.name;
        const at = (t: string): number => lines.findIndex((l) => l.startsWith(t));
        expect(lines).toContain(`Nueva misión: ${name}`);
        expect(lines.filter((l) => l.startsWith('Fase cumplida: '))).toHaveLength(2);
        expect(lines).toContain(`${name}: vuelve con ${rpg.npcs['fisher']!.name}`);
        expect(lines.some((l) => l.startsWith('Entregas: ') && l.includes('×2'))).toBe(true);
        expect(lines).toContain(`Misión cumplida: ${name}`);
        // En orden: entrega, «Misión cumplida» y después lo que da.
        expect(at('Entregas: ')).toBeLessThan(at('Misión cumplida: '));
        const reward = rpg.quests['q_perch_supper']!.rewards;
        if (reward.gold > 0) expect(at('+')).toBeGreaterThan(at('Misión cumplida: '));
    });

    it('las cuentas a medias no ensucian el chat; los nombres van marcados como misión', () => {
        expect(text({ type: 'questProgress', questId: 'q_wolf_cull', objective: 0, text: 'Satos', current: 1, required: 3 })).toEqual([]);
        const [l] = sessionChatLines({ type: 'questCompleted', questId: 'q_wolf_cull' }, rpg);
        expect(l!.parts.at(-1)!.kind).toBe('quest');
        // CHAT-02: las misiones tienen su propio canal.
        expect(l!.category).toBe('quests');
        expect(sessionChatLines({ type: 'loot', itemId: 'fang', quantity: 2 }, rpg)[0]!.category).toBe('loot');
    });
});
