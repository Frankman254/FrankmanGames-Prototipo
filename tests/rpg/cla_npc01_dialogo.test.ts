import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import type { SessionEvent } from '../../src/rpg/contracts';
import { GameSession } from '../../src/rpg/session';
import { Rng } from '../../src/core/rng';
import { World } from '../../src/sim/world';

/**
 * CLA-NPC-01 (creador, 2026-12-13): «no debemos poder hablar con npcs en combate, si estamos
 * hablando con un npc no deberiamos poder seguir moviendonos» y la zona clicable del PNJ es el
 * propio PNJ, no un área invisible en el suelo.
 */
function setup() {
    const data = loadGameData();
    data.rpg = {
        ...data.rpg,
        npcs: {},
        merchants: { smith: { ...data.rpg.merchants['smith']!, position: { x: 30, y: 10 } } },
    };
    const rng = new Rng(3);
    const s = new GameSession(data.rpg, Character.create(data.rpg, 'ember_vanguard', 'Prueba', rng), rng);
    const w = new World(data, { encounter: false, character: s.character, seed: 3 });
    s.attach(w);
    w.player.pos = { x: 10, y: 10 };
    w.player.prevPos = { x: 10, y: 10 };
    const events: SessionEvent[] = [];
    s.on((e) => events.push(e));
    return { w, events };
}

function anArchetype(w: World): string {
    return Object.keys(w.content.enemies)[0]!;
}

describe('CLA-NPC-01: no se habla en combate', () => {
    it('fuera de combate, el clic en el PNJ va a hablar', () => {
        const { w } = setup();
        expect(w.inCombat).toBe(false);
        expect(w.commandTalk('smith')).toBeNull();
        expect(w.talkTarget).toBe('smith');
    });

    it('con un enemigo persiguiendo al jugador, commandTalk se niega con «combat»', () => {
        const { w } = setup();
        const e = w.enemies.spawn(9001, anArchetype(w), { x: 14, y: 10 });
        e.state = 'pursue';
        expect(w.inCombat).toBe(true);
        expect(w.commandTalk('smith')).toBe('combat');
        expect(w.talkTarget).toBeNull();
    });

    it('un enemigo en reposo, muerto o volviendo a casa no cuenta como combate', () => {
        const { w } = setup();
        const e = w.enemies.spawn(9002, anArchetype(w), { x: 14, y: 10 });
        expect(w.inCombat).toBe(false);
        e.state = 'attack';
        e.returning = true;
        expect(w.inCombat).toBe(false);
        e.returning = false;
        e.state = 'dead';
        expect(w.inCombat).toBe(false);
    });

    it('si el combate empieza mientras se acerca, al llegar no se abre la tienda', () => {
        const { w, events } = setup();
        expect(w.commandTalk('smith')).toBeNull();
        const e = w.enemies.spawn(9003, anArchetype(w), { x: 70, y: 70 });
        e.state = 'pursue';
        for (let i = 0; i < 60 * 15; i++) {
            e.state = 'pursue';
            w.tick(1 / 60);
        }
        expect(events.some((x) => x.type === 'openMerchant')).toBe(false);
    });
});

describe('CLA-NPC-01: con el diálogo abierto el jugador no se mueve', () => {
    it('setDialogue para la ruta y commandMove queda sin efecto', () => {
        const { w } = setup();
        w.commandMove({ x: 20, y: 20 });
        expect(w.player.path.length).toBeGreaterThan(0);
        w.setDialogue('smith');
        expect(w.player.path).toHaveLength(0);
        expect(w.player.moveTarget).toBeNull();
        const before = { ...w.player.pos };
        w.commandMove({ x: 20, y: 20 });
        for (let i = 0; i < 120; i++) w.tick(1 / 60);
        expect(w.player.pos).toEqual(before);
    });

    it('tampoco ataca, recoge, pesca, recolecta ni habla con otro', () => {
        const { w } = setup();
        const e = w.enemies.spawn(9004, anArchetype(w), { x: 12, y: 10 });
        w.setDialogue('smith');
        w.commandAttack(e.id);
        expect(w.player.attackTarget).toBeNull();
        expect(w.commandTalk('smith')).toBe('dialogue');
        expect(w.commandGather(0)).toBe(false);
        expect(w.commandFish(null)).toBe(true);
        expect(w.fishing).toBeNull();
    });

    it('al cerrar el diálogo vuelve a andar', () => {
        const { w } = setup();
        w.setDialogue('smith');
        w.setDialogue(null);
        w.commandMove({ x: 20, y: 20 });
        expect(w.player.path.length).toBeGreaterThan(0);
    });
});

describe('CLA-NPC-01: la zona de clic es la malla del PNJ', () => {
    const main = readFileSync(new URL('../../src/main.ts', import.meta.url), 'utf8');
    const npcView = readFileSync(new URL('../../src/render/npcView.ts', import.meta.url), 'utf8');

    it('el clic en el suelo ya no busca PNJ por radio (clickTalkRadius)', () => {
        expect(main).not.toMatch(/clickTalkRadius/);
    });

    it('el picking del PNJ solo acepta mallas visibles, activas y marcadas con su id', () => {
        expect(npcView).toMatch(/m\.isPickable && m\.isVisible && m\.isEnabled\(\)/);
    });

    it('el bucle sincroniza el diálogo con el mundo y lo cierra si empieza un combate', () => {
        expect(main).toMatch(/world\.setDialogue\(menus\?\.dialogueOpen \?\? null\)/);
        expect(main).toMatch(/dialogueOpen && world\.inCombat\) menus\.closeDialogue\(\)/);
    });
});
