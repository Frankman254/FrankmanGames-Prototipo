// PN1-02 (creador, 2026-12-15): el hada no aparece al nivel 1. Se gana con la cadena de la zona de
// luciérnagas (PN1-26). Queda listo el uso `unlockFairy`: el objeto que lo lleve (con su icono,
// su inglés y su sitio en las recompensas) lo pone la cadena de PN1-26, dueña de quests.json.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Character } from '../../src/rpg/character';
import { RpgSessionFactory } from '../../src/rpg/session';
import { Rng } from '../../src/sim/rng';
import { content } from './helpers';

/** Objeto de prueba con el uso que dará la cadena de PN1-26. */
const JAR = 'test_fairy_jar';
function withJar() {
    const c = content();
    const base = c.items['minor_health_potion']!;
    return {
        ...c,
        items: { ...c.items, [JAR]: { ...base, id: JAR, name: 'Frasco de prueba', maxStack: 1, use: { kind: 'unlockFairy' as const } } },
    };
}

describe('PN1-02 · el hada se gana', () => {
    const f = new RpgSessionFactory(content());

    for (const classId of Object.keys(content().classes))
        it(`${classId}: una partida nueva no tiene hada ni nada que la invoque`, () => {
            const s = f.newGame(classId, 'Nuevo', 1);
            expect(s.fairyUnlocked()).toBe(false);
            for (const inst of s.character.inventory.slots)
                if (inst) expect(content().items[inst.itemId]!.use?.kind, inst.itemId).not.toBe('unlockFairy');
            // Usar cada amuleto de mascota del kit no trae el hada.
            for (const inst of [...s.character.inventory.slots])
                if (inst && content().items[inst.itemId]!.use?.kind === 'summonPet') s.useItem(inst.uid);
            expect(s.fairyUnlocked()).toBe(false);
        });

    it('un objeto con uso unlockFairy la da una vez y se gasta', () => {
        const s = new RpgSessionFactory(withJar()).newGame('mangrove_hunter', 'Nuevo', 1);
        s.character.give(JAR, 1);
        const jar = () => s.character.inventory.slots.find((i) => i?.itemId === JAR);
        expect(s.useItem(jar()!.uid).ok).toBe(true);
        expect(s.fairyUnlocked()).toBe(true);
        expect(jar()).toBeUndefined();
        s.character.give(JAR, 1);
        expect(s.useItem(jar()!.uid).ok).toBe(false);
        expect(jar()).toBeDefined();
    });

    it('se guarda: la partida nueva sigue sin hada al cargar, y con ella tras ganarla', () => {
        const s = f.newGame('storm_weaver', 'Nuevo', 1);
        const save = s.character.toSave(new Date(0));
        expect(save.fairyUnlocked).toBe(false);
        expect(Character.fromSave(content(), save, new Rng(1)).fairyUnlocked).toBe(false);
        s.character.fairyUnlocked = true;
        const after = s.character.toSave(new Date(0));
        expect('fairyUnlocked' in after).toBe(false);
        expect(Character.fromSave(content(), after, new Rng(1)).fairyUnlocked).toBe(true);
    });

    it('los guardados de antes (sin el campo) conservan el hada', () => {
        const save = f.newGame('ember_vanguard', 'Viejo', 1).character.toSave(new Date(0));
        delete save.fairyUnlocked;
        expect(Character.fromSave(content(), save, new Rng(1)).fairyUnlocked).toBe(true);
    });

    it('ningún objeto del juego da el hada todavía: la dará la cadena de PN1-26', () => {
        for (const it of Object.values(content().items)) expect(it.use?.kind, it.id).not.toBe('unlockFairy');
    });

    it('la vista solo enciende el hada si la opción está puesta y el personaje la ganó', () => {
        const main = readFileSync('src/main.ts', 'utf8');
        expect(main).toMatch(/view\.fairy\.setEnabled\(guideFairyOn && fairyOwned\)/);
        expect(main.match(/view\.fairy\.setEnabled\(/g)?.length).toBe(1);
    });
});
