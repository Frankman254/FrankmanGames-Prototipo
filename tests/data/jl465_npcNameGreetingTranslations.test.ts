import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { hasTranslation } from '../../src/i18n';

const npcs = loadGameData().rpg.npcs;

describe('JL-465: nombres y saludos de PNJ en español e inglés', () => {
    it('cada PNJ tiene nombre y saludo en ambos idiomas', () => {
        const entries = Object.entries(npcs);
        expect(entries.length, 'PNJ definidos').toBeGreaterThan(0);

        for (const [id, npc] of entries) {
            const subject = `PNJ ${id}`;
            const greeting = npc.dialogue.nodes.hello?.text ?? npc.dialogue.nodes.greet?.text ?? '';

            expect(npc.name.trim(), `${subject}: nombre en español`).not.toBe('');
            expect(hasTranslation('en', npc.name), `${subject}: nombre en inglés`).toBe(true);
            expect(greeting.trim(), `${subject}: saludo en español`).not.toBe('');
            expect(hasTranslation('en', greeting), `${subject}: saludo en inglés`).toBe(true);
        }
    });
});
