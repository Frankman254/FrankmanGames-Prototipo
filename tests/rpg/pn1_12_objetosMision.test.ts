// PN1-12 (creador, 2026-12-15): objetos de misión. Tienen su apartado en la mochila; los da la
// misión (un monstruo, un PNJ o una fase); al entregarla unos se pierden y otros quedan de
// recuerdo. Caso: los robos de «Piedras de día» (la pesa, la campanita y la dentadura).
import { describe, expect, it } from 'vitest';
import { loadGameData, rpgRawFiles } from '../../src/data';
import { Character } from '../../src/rpg/character';
import { parseRpgContent, type RpgContent } from '../../src/rpg/content';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/core/rng';
import { bagGroupOf } from '../../src/ui/menus/bagView';

const rpg: RpgContent = loadGameData().rpg;
const STOLEN = ['q_pesa_chabela', 'q_campanita_cura', 'q_dentadura_tito'];
const KEEPSAKE = 'q_dibujo_duendes';

function session(): GameSession {
    const rng = new Rng(12);
    const c = Character.create(rpg, 'mangrove_hunter', 'Prueba', rng);
    while (c.level < 5) c.gainXp(500);
    const s = new GameSession(rpg, c, rng);
    s.questLog.restore({ active: [], completed: [...rpg.quests['a1_duendes']!.requires], tracked: null });
    c.pickUp(c.items.create('minor_health_potion', 2), true);
    return s;
}
const has = (s: GameSession, id: string) =>
    s.inventory().slots.reduce((n, it) => n + (it?.itemId === id ? it.quantity : 0), 0);

describe('PN1-12 · objetos de misión', () => {
    it('los robos y el recuerdo existen, son de misión y van en su apartado de la mochila', () => {
        for (const id of [...STOLEN, KEEPSAKE]) {
            const def = rpg.items[id]!;
            expect(def.category, id).toBe('quest');
            expect(bagGroupOf(def), id).toBe('quest');
            expect(def.dropWeight, id).toBe(0); // no salen en el botín
        }
    });

    it('«Piedras de día»: los duendes devuelven lo robado en la piedra; al entregar se queda el dibujo', () => {
        const s = session();
        const log = s.questLog;
        expect(log.accept('a1_duendes').ok).toBe(true);
        for (const id of [...STOLEN, KEEPSAKE]) expect(has(s, id), id).toBe(0); // aún no
        for (let i = 0; i < 4; i++) log.signal({ type: 'kill', archetype: 'duende_tirapiedras' });
        for (const id of STOLEN) expect(has(s, id), id).toBe(0); // falta dejar las pociones
        const potions = has(s, 'minor_health_potion');
        log.signal({ type: 'position', x: 406, y: -38 });
        expect(has(s, 'minor_health_potion')).toBe(potions - 2);
        for (const id of [...STOLEN, KEEPSAKE]) expect(has(s, id), id).toBe(1);
        // Otro aviso no los vuelve a dar.
        log.signal({ type: 'position', x: 406, y: -38 });
        log.refresh();
        for (const id of [...STOLEN, KEEPSAKE]) expect(has(s, id), id).toBe(1);
        log.signal({ type: 'talk', npcId: 'tienda_ped' });
        expect(log.turnIn('a1_duendes', 'tienda_ped').ok).toBe(true);
        for (const id of STOLEN) expect(has(s, id), id).toBe(0);
        expect(has(s, KEEPSAKE)).toBe(1);
    });

    it('un guardado los recuerda: al cargar no se duplican ni se pierden', () => {
        const s = session();
        const log = s.questLog;
        log.accept('a1_duendes');
        for (let i = 0; i < 4; i++) log.signal({ type: 'kill', archetype: 'duende_tirapiedras' });
        log.signal({ type: 'position', x: 406, y: -38 });
        const save = log.toSave();
        expect(save.active[0]!.granted).toEqual([true, true, true, true]);
        log.restore(save);
        log.refresh();
        for (const id of [...STOLEN, KEEPSAKE]) expect(has(s, id), id).toBe(1);
        // Un guardado de antes de PN1-12 (sin `granted`) da por dado lo que ya tocaba.
        log.restore({ ...save, active: save.active.map(({ granted: _g, ...a }) => a) });
        log.refresh();
        for (const id of [...STOLEN, KEEPSAKE]) expect(has(s, id), id).toBe(1);
    });

    it('sin `after` se dan al aceptar (lo da el PNJ); `after` fuera de rango u objeto inexistente no cargan', () => {
        const s = session();
        const d = rpg.quests['a1_duendes']!;
        const grants = d.grants!;
        d.grants = [{ itemId: STOLEN[0]!, quantity: 1, keep: false }];
        try {
            s.questLog.accept('a1_duendes');
            expect(has(s, STOLEN[0]!)).toBe(1);
        } finally {
            d.grants = grants;
        }
        const archetypes = Object.keys(loadGameData().enemies.archetypes);
        const bad = (g: unknown) => {
            const raw = JSON.parse(JSON.stringify(rpgRawFiles())) as Record<string, any>;
            raw['quests'].quests.a1_duendes.grants = [g];
            return () => parseRpgContent(raw as never, archetypes);
        };
        expect(bad({ itemId: KEEPSAKE, after: 9 })).toThrow(/grants\[0\]\.after/);
        expect(bad({ itemId: 'no_existe' })).toThrow(/grants\[0\]\.itemId/);
    });
});
