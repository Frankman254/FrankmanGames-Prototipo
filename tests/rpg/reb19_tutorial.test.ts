// REB-19 (creador, 2026-12-04 y 2026-12-20, pregunta 4): tutorial opcional sin bloqueos.
// Saltarlo nunca quita equipo esencial ni bloquea; con o sin él, se llega a la primera pelea
// sabiendo equiparse. Los pasos van en orden fijo y se retoman al cargar.
import { describe, expect, it } from 'vitest';
import { equipHint } from '../../src/rpg/equipHint';
import { RUMBO_FLAGS } from '../../src/rpg/rumbo';
import { RpgSessionFactory, type GameSession, type SessionWorld } from '../../src/rpg/session';
import {
    currentStep,
    needsChoice,
    stepFlag,
    stepsDone,
    TUTORIAL,
    SPELL_FLAG,
    TUTORIAL_FLAGS,
    tutorialLine,
    type TutorialFacts,
} from '../../src/rpg/tutorial';
import { content } from './helpers';

const c = content();
const f = new RpgSessionFactory(c);

/** Un mundo mínimo para que `tick` repase el tutorial. */
function tick(s: GameSession): void {
    s.attach({ night: false } as unknown as SessionWorld);
    s.character.body = { pos: { x: 0, y: 0 } };
    s.tick(1);
}

function start(classId: string, choice: 0 | 1): GameSession {
    const s = f.newGame(classId, 'Prueba', 1);
    s.closeStoryScene('naufragio');
    const q = s.storyScene();
    expect(q?.id).toBe('tutorial');
    expect(q?.choices).toEqual([TUTORIAL.yes.label, TUTORIAL.skip.label]);
    s.closeStoryScene('tutorial', choice);
    expect(s.storyScene()).toBeNull();
    return s;
}

/** Equipa lo que la tarjeta de EQUIPO-AVISO va pidiendo, como haría el jugador. */
function equipAsHinted(s: GameSession): void {
    for (let i = 0; i < 20; i++) {
        const h = equipHint(s.character);
        if (!h) return;
        expect(s.equip(h.uid).ok).toBe(true);
    }
}

/** Unidades del kit de la clase que hay entre mochila y equipo. */
function kitCount(s: GameSession): number {
    const slots = Object.values(s.character.equipment.slots);
    return s.character.classDef.startingItems.reduce(
        (n, si) =>
            n +
            s.character.inventory.count(si.itemId) +
            slots.filter((x) => x?.itemId === si.itemId).reduce((m, x) => m + x!.quantity, 0),
        0,
    );
}

function weaponOn(s: GameSession): boolean {
    return s.character.equipment.slots.weapon != null;
}

const none: TutorialFacts = { weapon: false, garment: false, questTaken: () => false, craft: false };
const all: TutorialFacts = { weapon: true, garment: true, questTaken: () => true, craft: true };

describe('REB-19 · lógica pura', () => {
    it('la pregunta sale sólo en la partida nueva, tras el naufragio, una vez', () => {
        const flags = new Set<string>();
        const has = (x: string) => flags.has(x);
        expect(needsChoice(has)).toBe(false);
        flags.add(RUMBO_FLAGS.inicio);
        expect(needsChoice(has)).toBe(false);
        flags.add(RUMBO_FLAGS.naufragio);
        expect(needsChoice(has)).toBe(true);
        flags.add(TUTORIAL_FLAGS.no);
        expect(needsChoice(has)).toBe(false);
    });

    it('los pasos van en orden: uno posterior no se da por hecho si falta uno anterior', () => {
        const flags = new Set<string>([TUTORIAL_FLAGS.si, TUTORIAL_FLAGS.pelea, SPELL_FLAG]);
        const has = (x: string) => flags.has(x);
        // Tiene la pelea y el oficio, pero no el arma: no avanza nada.
        expect(stepsDone(has, { ...none, craft: true })).toEqual([]);
        expect(stepsDone(has, all).map((s) => s.id)).toEqual(TUTORIAL.steps.map((s) => s.id));
    });

    it('sin elegirlo no hay paso ni línea; terminado, tampoco', () => {
        expect(currentStep(() => false)).toBe(-1);
        expect(tutorialLine(() => false)).toBeNull();
        const flags = new Set<string>([TUTORIAL_FLAGS.si, ...TUTORIAL.steps.map(stepFlag)]);
        expect(currentStep((x) => flags.has(x))).toBe(TUTORIAL.steps.length);
        expect(tutorialLine((x) => flags.has(x))).toBeNull();
    });

    it('enseña a equiparse antes de pelear, y cubre misiones y oficios', () => {
        const checks = TUTORIAL.steps.map((s) => s.check);
        expect(checks.indexOf('arma')).toBe(0);
        expect(checks.indexOf('arma')).toBeLessThan(checks.indexOf('pelea'));
        expect(checks.indexOf('prenda')).toBeLessThan(checks.indexOf('pelea'));
        // HECHIZO-AVISO: el primer hechizo se aprende antes de la primera pelea.
        expect(checks.indexOf('hechizo')).toBeGreaterThanOrEqual(0);
        expect(checks.indexOf('hechizo')).toBeLessThan(checks.indexOf('pelea'));
        expect(checks).toContain('mision');
        expect(checks).toContain('oficio');
    });

    it('las recompensas son objetos que existen y la misión del paso, también', () => {
        for (const s of TUTORIAL.steps) {
            if (s.reward) expect(c.items[s.reward.itemId], s.id).toBeDefined();
            if (s.check === 'mision') expect(c.quests[s.questId!], s.id).toBeDefined();
            expect(s.text.length, s.id).toBeLessThanOrEqual(64);
        }
    });
});

describe('REB-19 · partida', () => {
    for (const classId of Object.keys(c.classes)) {
        it(`${classId}: saltarlo no quita nada y se llega equipado siguiendo el aviso`, () => {
            const s = start(classId, 1);
            const kit = s.character.classDef.startingItems.reduce((n, si) => n + si.quantity, 0);
            // El kit entero sigue en la mochila: saltar no vacía nada.
            expect(kitCount(s)).toBe(kit);
            expect(s.tutorial()).toBeNull();
            // La tarjeta de EQUIPO-AVISO pide el arma; siguiéndola, se llega equipado.
            expect(equipHint(s.character)).not.toBeNull();
            equipAsHinted(s);
            expect(weaponOn(s)).toBe(true);
            expect(kitCount(s)).toBe(kit);
            tick(s);
            expect(s.tutorial()).toBeNull();
        });
    }

    it('con el tutorial: arma, prenda, encargo, hechizo, pelea y oficio, cada uno con su recompensa', () => {
        const s = start('ember_vanguard', 0);
        const potions = () => s.character.inventory.count('minor_health_potion');
        expect(s.tutorial()).toEqual({ text: TUTORIAL.steps[0]!.text, step: 1, total: TUTORIAL.steps.length });
        tick(s);
        expect(s.tutorial()?.step).toBe(1);

        const p0 = potions();
        equipAsHinted(s);
        tick(s);
        // Arma y prenda hechas de una vez (el aviso pone las dos); ahora toca el encargo.
        expect(s.tutorial()?.step).toBe(3);
        expect(potions()).toBe(p0 + 1);

        expect(s.questLog.accept('a1_despertar').ok).toBe(true);
        tick(s);
        expect(s.tutorial()?.step).toBe(4);

        // HECHIZO-AVISO: el golpe básico no cuenta; el primer hechizo de la barra, sí.
        s.character.emit({ type: 'spellCast', spellId: s.character.spellbook.hotbar[0]! });
        tick(s);
        expect(s.tutorial()?.step).toBe(5);

        // La pelea cuenta al vencer a un enemigo con el tutorial en marcha.
        s.character.emit({ type: 'enemyKilled', archetype: 'sato' });
        tick(s);
        expect(s.tutorial()?.step).toBe(6);

        s.character.gainProfessionXp('woodcutter', 5);
        tick(s);
        expect(s.tutorial()).toBeNull();
        for (const step of TUTORIAL.steps) expect(s.questLog.hasFlag(stepFlag(step))).toBe(true);
    });

    it('se retoma donde se quedó al guardar y cargar', () => {
        const s = start('storm_weaver', 0);
        equipAsHinted(s);
        tick(s);
        expect(s.tutorial()?.step).toBe(3);
        const again = f.load(s.save(), 2);
        expect(again.tutorial()?.step).toBe(3);
        expect(again.storyScene()).toBeNull();
    });

    it('quien lo saltó puede pedírselo a Eligio después; quien lo hace no ve la opción', () => {
        const ask = '¿Me enseñas lo básico?';
        const s = start('mangrove_hunter', 1);
        // Sin el tutorial, vencer no deja apuntada la pelea.
        s.character.emit({ type: 'enemyKilled', archetype: 'sato' });
        expect(s.questLog.hasFlag(TUTORIAL_FLAGS.pelea)).toBe(false);
        const view = s.talk('warden_igu')!;
        const opt = view.options.find((o) => o.text === ask);
        expect(opt).toBeDefined();
        s.chooseDialogue(opt!.index);
        s.endDialogue();
        expect(s.tutorial()?.step).toBe(1);
        expect(s.talk('warden_igu')!.options.some((o) => o.text === ask)).toBe(false);
    });
});
