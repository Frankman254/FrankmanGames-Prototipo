import { describe, expect, it } from 'vitest';
import professionsJson from '../../data/rpg/professions.json';

interface RecipeLevel {
    profession: string;
    level: number;
}

function recipeLevelProblems(
    recipes: Record<string, RecipeLevel>,
    professionMaxLevels: Record<string, number>,
): string[] {
    return Object.entries(recipes).flatMap(([id, recipe]) => {
        const maxLevel = professionMaxLevels[recipe.profession];
        if (maxLevel === undefined) return [`${id}: oficio sin máximo "${recipe.profession}"`];
        if (recipe.level > maxLevel) return [`${id} (${recipe.profession}): nivel ${recipe.level} > ${maxLevel}`];
        return [];
    });
}

describe('JL-472: nivel de receta dentro del máximo del oficio', () => {
    it('ninguna receta de professions.json supera el nivel máximo del oficio', () => {
        const data = professionsJson as unknown as {
            rules: { maxLevel: number };
            professions: Record<string, unknown>;
            recipes: Record<string, RecipeLevel>;
        };
        const professionMaxLevels = Object.fromEntries(
            Object.keys(data.professions).map((id) => [id, data.rules.maxLevel]),
        );
        const problems = recipeLevelProblems(data.recipes, professionMaxLevels);

        expect(Object.keys(data.recipes).length).toBeGreaterThan(0);
        expect(problems, `niveles de receta inválidos:\n${problems.join('\n')}`).toEqual([]);
    });

    it('acepta el nivel máximo y detecta una receta que lo supera', () => {
        const problems = recipeLevelProblems(
            {
                receta_en_maximo: { profession: 'smith', level: 20 },
                receta_supera_maximo: { profession: 'smith', level: 21 },
            },
            { smith: 20 },
        );

        expect(problems).toEqual(['receta_supera_maximo (smith): nivel 21 > 20']);
    });
});
