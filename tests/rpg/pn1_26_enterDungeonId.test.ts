// PN1-26: hay más de una mazmorra. La acción y el evento `enterDungeon` llevan el id de la mazmorra
// (`dungeon`); sin él significan la Cripta, como siempre. La Cripta no cambia.
import { describe, expect, it } from 'vitest';
import { loadGameData, rpgRawFiles } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { parseRpgContent, type RpgContent } from '../../src/rpg/content';
import type { SessionEvent } from '../../src/rpg/contracts';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/core/rng';

const archetypes = Object.keys(loadGameData().enemies.archetypes);

function load(edit?: (npcs: Record<string, any>) => void): RpgContent {
    const raw = JSON.parse(JSON.stringify(rpgRawFiles())) as ReturnType<typeof rpgRawFiles>;
    edit?.((raw.npcs as { npcs: Record<string, any> }).npcs);
    return parseRpgContent(raw, archetypes);
}

/** Habla con el portero, salta al nodo de los pisos y elige la opción `index`; devuelve los eventos enterDungeon. */
function enterVia(rpg: RpgContent, index: number): Extract<SessionEvent, { type: 'enterDungeon' }>[] {
    const rng = new Rng(1);
    const s = new GameSession(rpg, Character.create(rpg, 'ember_vanguard', 'Prueba', rng), rng);
    const seen: Extract<SessionEvent, { type: 'enterDungeon' }>[] = [];
    s.character.on((e) => {
        if (e.type === 'enterDungeon') seen.push(e);
    });
    s.talk('crypt_warden');
    (s as any).conversation.node = 'hello';
    s.chooseDialogue(index);
    return seen;
}

describe('PN1-26 · enterDungeon con id de mazmorra', () => {
    it('las entradas de la Cripta no llevan id y el evento sale como antes (sin `dungeon`)', () => {
        const rpg = load();
        const acts = Object.values(rpg.npcs).flatMap((n) =>
            Object.values(n.dialogue.nodes).flatMap((nd) => nd.options.flatMap((o) => o.actions ?? [])),
        );
        const enters = acts.filter((a) => a.type === 'enterDungeon');
        expect(enters.length).toBeGreaterThan(0);
        // PN1-26c (2026-12-20): el guardián de la Cueva de los Cocuyos entra con su id; las de la Cripta, sin él.
        // Las tres de Navidad (2026-12-26), también con el suyo; las cuatro de la isla (ISLA-NAV-01), igual.
        const conId = new Set(enters.flatMap((x) => ('dungeon' in x ? [x.dungeon] : [])));
        expect([...conId].sort()).toEqual(['cueva_cocuyos', 'isla_adornos', 'isla_cumbre', 'isla_duendes', 'isla_espejos', 'navidad_hielo', 'navidad_nacimiento', 'navidad_robado']);
        const sinId = enters.filter((a) => !('dungeon' in a));
        expect(sinId.length).toBeGreaterThan(0);
        const ev = enterVia(rpg, 1);
        expect(ev).toEqual([{ type: 'enterDungeon', floor: 9 }]);
    });

    it('una entrada con `dungeon` lleva el id hasta el evento', () => {
        const rpg = load((npcs) => {
            for (const o of npcs['crypt_warden'].dialogue.nodes.hello.options)
                for (const a of o.actions ?? []) if (a.type === 'enterDungeon') a.dungeon = 'mazmorra_prueba';
        });
        expect(enterVia(rpg, 0)).toEqual([{ type: 'enterDungeon', floor: null, dungeon: 'mazmorra_prueba' }]);
        expect(enterVia(rpg, 1)).toEqual([{ type: 'enterDungeon', floor: 9, dungeon: 'mazmorra_prueba' }]);
    });

    it('un id que no es texto no carga', () => {
        expect(() =>
            load((npcs) => {
                const a = npcs['crypt_warden'].dialogue.nodes.hello.options[0].actions[0];
                a.dungeon = 7;
            }),
        ).toThrow();
    });
});
