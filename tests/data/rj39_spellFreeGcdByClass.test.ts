import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';

const data = loadGameData();

describe('RJ-39: hechizos libres de GCD por clase', () => {
    it('cada clase tiene al menos un hechizo propio libre de GCD en los datos', () => {
        const classes = Object.entries(data.rpg.classes);
        const missing = classes
            .filter(
                ([classId]) =>
                    !Object.values(data.rpg.spells).some(
                        (spell) => spell.classId === classId && spell.offGlobalCooldown === true,
                    ),
            )
            .map(([classId, characterClass]) => `${classId} (${characterClass.name})`);

        expect(classes, 'clases cargadas').not.toHaveLength(0);
        expect(missing, 'clases sin hechizos libres de GCD').toEqual([]);
    });
});
