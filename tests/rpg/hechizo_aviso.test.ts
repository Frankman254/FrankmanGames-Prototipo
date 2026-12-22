// HECHIZO-AVISO (creador, 2026-12-21: «Sí, enseñarlo»): antes de la pelea de `a1_despertar`
// el jugador aprende a lanzar el primer hechizo de su barra, con tutorial y sin él.
import { describe, expect, it } from 'vitest';
import { equipHint } from '../../src/rpg/equipHint';
import { RpgSessionFactory, type GameSession, type SessionWorld } from '../../src/rpg/session';
import { SPELL_FLAG, firstSpell } from '../../src/rpg/spellHint';
import { TUTORIAL, TUTORIAL_FLAGS, stepFlag } from '../../src/rpg/tutorial';
import { spellHintTexts } from '../../src/ui/menus/spellHintText';
import { setLanguage } from '../../src/i18n';
import { content } from './helpers';

const c = content();
const f = new RpgSessionFactory(c);

function tick(s: GameSession): void {
    s.attach({ night: false } as unknown as SessionWorld);
    s.character.body = { pos: { x: 0, y: 0 } };
    s.tick(1);
}

function start(classId: string, choice: 0 | 1): GameSession {
    const s = f.newGame(classId, 'Prueba', 1);
    s.closeStoryScene('naufragio');
    s.closeStoryScene('tutorial', choice);
    return s;
}

function equipAll(s: GameSession): void {
    for (let i = 0; i < 20; i++) {
        const h = equipHint(s.character);
        if (!h) return;
        expect(s.equip(h.uid).ok).toBe(true);
    }
}

describe('HECHIZO-AVISO', () => {
    for (const classId of Object.keys(c.classes)) {
        it(`${classId}: sin tutorial, la tarjeta sale tras equiparse con el primer hechizo y se va al lanzarlo`, () => {
            const s = start(classId, 1);
            // Primero el equipo: mientras haya arma o prenda por ponerse, no se adelanta.
            expect(s.spellHint()).toBeNull();
            equipAll(s);
            const hint = s.spellHint();
            expect(hint).not.toBeNull();
            // Es el primer hechizo del kit de la clase, en el primer hueco de la barra.
            expect(hint!.spellId).toBe(s.character.classDef.startingHotbar[0]);
            expect(hint!.slot).toBe(0);
            expect(c.spells[hint!.spellId]!.name).toBe(hint!.name);
            // El golpe básico no la cierra; el hechizo sí, y no vuelve.
            s.character.emit({ type: 'spellCast', spellId: hint!.spellId });
            expect(s.questLog.hasFlag(SPELL_FLAG)).toBe(true);
            expect(s.spellHint()).toBeNull();
            const again = f.load(s.save(), 2);
            expect(again.spellHint()).toBeNull();
        });
    }

    it('con tutorial, la tarjeta acompaña su paso y no se adelanta', () => {
        const s = start('storm_weaver', 0);
        equipAll(s);
        tick(s);
        // Toca el encargo: aún no.
        expect(s.spellHint()).toBeNull();
        expect(s.questLog.accept('a1_despertar').ok).toBe(true);
        tick(s);
        const i = TUTORIAL.steps.findIndex((x) => x.check === 'hechizo');
        expect(s.tutorial()?.step).toBe(i + 1);
        expect(s.spellHint()?.spellId).toBe(firstSpell(s.character)!.spellId);
        const tonics = s.character.inventory.count('resource_tonic');
        s.character.emit({ type: 'spellCast', spellId: s.spellHint()!.spellId });
        tick(s);
        expect(s.questLog.hasFlag(stepFlag(TUTORIAL.steps[i]!))).toBe(true);
        expect(s.character.inventory.count('resource_tonic')).toBe(tonics + 1);
        expect(s.spellHint()).toBeNull();
    });

    it('un hechizo lanzado antes de tiempo cuenta cuando el tutorial llega a su paso', () => {
        const s = start('mangrove_hunter', 0);
        s.character.emit({ type: 'spellCast', spellId: s.character.spellbook.hotbar[0]! });
        equipAll(s);
        s.questLog.accept('a1_despertar');
        tick(s);
        const i = TUTORIAL.steps.findIndex((x) => x.check === 'hechizo');
        expect(s.questLog.hasFlag(TUTORIAL_FLAGS.si)).toBe(true);
        expect(s.tutorial()?.step).toBe(i + 2);
    });

    it('las partidas de antes del inicio de historia no ven la tarjeta', () => {
        const s = f.newGame('ember_vanguard', 'Prueba', 1);
        const save = s.save();
        if (save.quests) delete (save.quests as { flags?: string[] }).flags;
        const old = f.load(save, 2);
        equipAll(old);
        expect(old.spellHint()).toBeNull();
    });

    it('textos en español e inglés, con la tecla y el nombre', () => {
        setLanguage('es');
        const es = spellHintTexts('Embestida', 'Q');
        expect(es.title).toBe('Lanza tu primer hechizo: Embestida');
        expect(es.how).toContain('Q');
        setLanguage('en');
        const en = spellHintTexts('Embestida', 'Q');
        expect(en.title).toMatch(/^Cast your first spell: /);
        expect(en.title).not.toContain('Embestida');
        expect(en.how).toBe('Press Q, aim at a critter with the mouse and click.');
        setLanguage('es');
    });
});
