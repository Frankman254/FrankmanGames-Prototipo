// UI-12: Filtros de categoría del chat (combate, botín, sistema)
// y verificación de que la regeneración no inunda el chat.
import { describe, expect, it } from 'vitest';
import { ChatLog, type ChatCategory } from '../../src/ui/chatLog';
import { CombatLog } from '../../src/ui/combatLog';

describe('UI-12: filtros de categoría del chat', () => {
    // CHAT-02 (creador, 2026-12-27): cada línea es de un solo canal y el filtro va por canal. Antes
    // había canales y categorías a la vez, y «Combate» y «Sistema» salían dos veces.
    describe('ChatLog.view: «Todo» menos los canales ocultos', () => {
        const filled = (): ChatLog => {
            const log = new ChatLog(200);
            log.add({ channel: 'general', author: 'Yo', text: 'hola' });
            log.add({ channel: 'combat', author: null, text: 'daño' });
            log.add({ channel: 'loot', author: null, text: 'botín' });
            log.add({ channel: 'quests', author: null, text: 'misión' });
            log.add({ channel: 'system', author: null, text: 'zona' });
            return log;
        };
        const texts = (channel: string | null, hidden: string[] = []): string[] =>
            filled()
                .view(channel, new Set(hidden))
                .map((l) => l.text);

        it('sin nada oculto sale todo', () => {
            expect(texts(null)).toEqual(['hola', 'daño', 'botín', 'misión', 'zona']);
        });

        it('ocultar un canal quita ese y ninguno más', () => {
            expect(texts(null, ['combat'])).toEqual(['hola', 'botín', 'misión', 'zona']);
            expect(texts(null, ['loot'])).toEqual(['hola', 'daño', 'misión', 'zona']);
        });

        it('ocultar Sistema no esconde lo que uno escribe', () => {
            expect(texts(null, ['system'])).toContain('hola');
        });

        it('un canal oculto en «Todo» se sigue leyendo en su botón', () => {
            expect(texts('combat', ['combat'])).toEqual(['daño']);
        });

        it('lo mismo dos veces seguidas suma una cuenta; lo escrito por alguien, no', () => {
            const log = new ChatLog(200);
            for (let i = 0; i < 3; i++) log.add({ channel: 'loot', author: null, text: '+5 monedas' });
            for (let i = 0; i < 2; i++) log.add({ channel: 'general', author: 'Yo', text: 'hola' });
            log.add({ channel: 'loot', author: null, text: '+5 monedas' });
            expect(log.lines.map((l) => l.count ?? 1)).toEqual([3, 1, 1, 1]);
        });
    });

    describe('CombatLog: categorías en las líneas', () => {
        it('subir de nivel tiene categoría system', () => {
            const logLines: Array<{ channel: string; category?: ChatCategory }> = [];
            const log = new CombatLog((ch, _parts, cat) => logLines.push({ channel: ch, category: cat }));
            const events = [{ type: 'levelUp' as const, level: 5 }];
            log.handle({} as any, events);
            expect(logLines).toHaveLength(1);
            expect(logLines[0]!.channel).toBe('system');
            expect(logLines[0]!.category).toBe('system');
        });

        it('XP tiene categoría combat', () => {
            const logLines: Array<{ channel: string; category?: ChatCategory }> = [];
            const log = new CombatLog((ch, _parts, cat) => logLines.push({ channel: ch, category: cat }));
            const events = [{ type: 'xp' as const, amount: 50 }];
            log.handle({} as any, events);
            expect(logLines).toHaveLength(1);
            expect(logLines[0]!.category).toBe('combat');
        });

        it('lootPickup de mascota tiene categoría loot', () => {
            const logLines: Array<{ channel: string; category?: ChatCategory }> = [];
            const log = new CombatLog((ch, _parts, cat) => logLines.push({ channel: ch, category: cat }));
            const events = [{ type: 'lootPickup' as const, lootId: 1, byPet: true }];
            log.handle({} as any, events);
            expect(logLines).toHaveLength(1);
            expect(logLines[0]!.category).toBe('loot');
        });

        it('lootPickup del jugador no genera línea', () => {
            const logLines: Array<{ channel: string; category?: ChatCategory }> = [];
            const log = new CombatLog((ch, _parts, cat) => logLines.push({ channel: ch, category: cat }));
            const events = [{ type: 'lootPickup' as const, lootId: 1, byPet: false }];
            log.handle({} as any, events);
            expect(logLines).toHaveLength(0);
        });

        it('regeneración natural no genera línea en el chat', () => {
            const logLines: Array<{ channel: string; category?: ChatCategory }> = [];
            const log = new CombatLog((ch, _parts, cat) => logLines.push({ channel: ch, category: cat }));
            const events = [{ type: 'heal' as const, targetId: 0, amount: 5, source: 'regen' }];
            log.handle({} as any, events);
            expect(logLines).toHaveLength(0);
        });

        it('curas fraccionarias < 1 no generan línea', () => {
            const logLines: Array<{ channel: string; category?: ChatCategory }> = [];
            const log = new CombatLog((ch, _parts, cat) => logLines.push({ channel: ch, category: cat }));
            const events = [{ type: 'heal' as const, targetId: 0, amount: 0.3, source: 'some_status' }];
            log.handle({} as any, events);
            expect(logLines).toHaveLength(0);
        });
    });
});
