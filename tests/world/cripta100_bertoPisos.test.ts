import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import enContent from '../../data/i18n/en.content.json';
import { CRYPT_WARDEN_NPC } from '../../src/world/dungeon';

// CRIPTA-100 (creador, 2026-11-28): «berto candado solo deja entrar hasta el piso 50, deberia
// salir hasta el piso 100».
describe('CRIPTA-100: Berto baja hasta el piso 100', () => {
    const data = loadGameData();
    const hello = data.rpg.npcs[CRYPT_WARDEN_NPC]!.dialogue!.nodes.hello!;
    const floors = hello.options.flatMap((o) =>
        (o.actions ?? []).flatMap((a) => (a.type === 'enterDungeon' ? [a.floor] : [])),
    );

    it('ofrece el piso 1 y de diez en diez hasta el 100', () => {
        expect(floors).toEqual([null, 9, 19, 29, 39, 49, 59, 69, 79, 89, 99]);
    });

    it('cada opción dice el piso al que lleva y tiene traducción', () => {
        const en = enContent as Record<string, string>;
        for (const o of hello.options) {
            const a = o.actions?.find((x) => x.type === 'enterDungeon');
            if (!a || a.type !== 'enterDungeon' || a.floor === null) continue;
            expect(o.text).toBe(`Bajar al piso ${a.floor + 1}.`);
            expect(en[o.text]).toBe(`Go to floor ${a.floor + 1}.`);
        }
    });
});
