import { describe, expect, it } from 'vitest';
import { content, hero } from '../rpg/helpers';

describe('RJ-17: la barra conserva sus hechizos al progresar', () => {
    const ct = content();

    it('mantiene los huecos ocupados al subir de nivel y aprender otro hechizo', () => {
        for (const classId of Object.keys(ct.classes)) {
            const character = hero(classId);
            const before = character.spellbook.view().hotbar;
            const nextClassSpell = Object.values(ct.spells)
                .filter(
                    (spell) => spell.classId === classId && !spell.devOnly && !character.spellbook.known.has(spell.id),
                )
                .sort((a, b) => (a.unlockLevel ?? 1) - (b.unlockLevel ?? 1))[0];

            expect(nextClassSpell, classId).toBeDefined();
            while (character.level < (nextClassSpell!.unlockLevel ?? 1)) character.gainXp(character.xpToNext);

            expect(character.spellbook.rank(nextClassSpell!.id)).toBeGreaterThan(0);
            const afterLevel = character.spellbook.view().hotbar;
            for (let i = 0; i < before.length; i++) {
                if (before[i] !== null) expect(afterLevel[i], `${classId} hueco ${i}`).toBe(before[i]);
            }
            expect(afterLevel).toContain(nextClassSpell!.id);

            const newUniversal = Object.values(ct.spells).find(
                (spell) =>
                    spell.classId === null &&
                    !spell.devOnly &&
                    !character.spellbook.known.has(spell.id) &&
                    (spell.unlockLevel ?? 1) <= character.level,
            );
            expect(newUniversal, classId).toBeDefined();
            expect(character.learnSpell(newUniversal!.id).ok, `${classId} ${newUniversal!.id}`).toBe(true);

            const afterLearning = character.spellbook.view().hotbar;
            for (let i = 0; i < before.length; i++) {
                if (before[i] !== null) expect(afterLearning[i], `${classId} hueco ${i}`).toBe(before[i]);
            }
            expect(afterLearning).toContain(nextClassSpell!.id);
            expect(afterLearning).toContain(newUniversal!.id);
        }
    });
});
