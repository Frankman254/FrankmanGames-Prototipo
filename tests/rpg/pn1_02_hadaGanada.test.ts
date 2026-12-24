// PN1-02 (creador, 2026-12-15): el hada no aparece al nivel 1. Se gana con la cadena de la zona de
// luciérnagas (PN1-26). El uso `unlockFairy` lo lleva el frasco del hada (`fairy_jar`), premio
// final de la cadena de la Cocuyera (q_coc_cerro, PN1-26).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Character } from '../../src/rpg/character';
import { RpgSessionFactory } from '../../src/rpg/session';
import { Rng } from '../../src/core/rng';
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

    it('solo el frasco del hada la da, y solo sale como premio final de la cadena de PN1-26', () => {
        const c = content();
        const givers = Object.values(c.items).filter((it) => it.use?.kind === 'unlockFairy');
        expect(givers.map((it) => it.id)).toEqual(['fairy_jar']);
        // Ni botín, ni tienda, ni kit de clase, ni objeto de misión entregado por el camino.
        for (const t of Object.values(c.lootTables)) expect(t.entries.map((e) => e.itemId), t.id).not.toContain('fairy_jar');
        for (const m of Object.values(c.merchants)) expect(m.stock.map((e) => e.itemId), m.id).not.toContain('fairy_jar');
        for (const cl of Object.values(c.classes))
            expect((cl.startingItems ?? []).map((e) => e.itemId), cl.id).not.toContain('fairy_jar');
        expect(c.items['fairy_jar']!.dropWeight).toBe(0);
        const rewarding = Object.values(c.quests).filter((q) => q.rewards.items.some((i) => i.itemId === 'fairy_jar'));
        expect(rewarding.map((q) => q.id)).toEqual(['q_coc_cerro']);
        for (const q of Object.values(c.quests)) expect((q.grants ?? []).map((g) => g.itemId), q.id).not.toContain('fairy_jar');
    });

    it('la vista solo enciende el hada si la opción está puesta y el personaje la ganó', () => {
        const main = readFileSync('src/main.ts', 'utf8');
        expect(main).toMatch(/view\.fairy\.setEnabled\(guideFairyOn && fairyOwned\)/);
        expect(main.match(/view\.fairy\.setEnabled\(/g)?.length).toBe(1);
    });
});
