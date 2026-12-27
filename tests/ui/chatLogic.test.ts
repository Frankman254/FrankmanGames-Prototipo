import { describe, expect, it } from 'vitest';
import { nextSpeakChannel, parseHidden } from '../../src/ui/menus/chatLogic';

const ids = ['general', 'group', 'combat', 'loot', 'quests', 'system'];

describe('CHAT-02: canales ocultos guardados', () => {
    it('lee los canales y descarta los que no existen', () => {
        expect([...parseHidden({ hidden: ['loot', 'inventado', 3] }, ids)]).toEqual(['loot']);
    });

    it('entiende los tres filtros de antes; «Sistema» llevaba también las misiones', () => {
        expect([...parseHidden({ combat: false, loot: true, system: true }, ids)]).toEqual(['combat']);
        expect([...parseHidden({ system: false }, ids)]).toEqual(['quests', 'system']);
    });

    it('sin nada guardado, o roto, no oculta nada', () => {
        for (const raw of [null, undefined, 7, 'x', { hidden: 'loot' }]) expect(parseHidden(raw, ids).size).toBe(0);
    });
});

describe('CHAT-02: canal en el que se habla', () => {
    it('pasa por los que dejan escribir y vuelve al primero', () => {
        const ch = [
            { id: 'general', readOnly: false },
            { id: 'group', readOnly: false },
            { id: 'combat', readOnly: true },
        ];
        expect(nextSpeakChannel(ch, 'general')).toBe('group');
        expect(nextSpeakChannel(ch, 'group')).toBe('general');
    });
});
