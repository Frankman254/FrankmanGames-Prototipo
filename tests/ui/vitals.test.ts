import { describe, expect, it } from 'vitest';
import { MAX_FIGURES, parseVitalChoice, toggleFigure, VITAL_DESIGNS, VITAL_FIGURES } from '../../src/ui/menus/vitals';
import { formatStatValue, statLabel } from '../../src/ui/menus/format';

describe('UI-LOTE-24: diseño de la vida y el recurso', () => {
    it('sin elección, o con una rota, enseña enfriamiento y velocidad', () => {
        for (const raw of [null, '', '{', '5', '{"design":"tablas","figures":["pulso"]}'])
            expect(parseVitalChoice(raw)).toEqual({ design: 'corazon', figures: ['cooldownReduction', 'moveSpeed'] });
    });

    it('recuerda cada diseño y no pasa de tres cifras', () => {
        for (const d of VITAL_DESIGNS) expect(parseVitalChoice(JSON.stringify({ design: d.id })).design).toBe(d.id);
        expect(parseVitalChoice(JSON.stringify({ figures: VITAL_FIGURES })).figures).toHaveLength(MAX_FIGURES);
    });

    it('pone y quita cifras: siempre queda una y nunca hay más de tres', () => {
        expect(toggleFigure(['moveSpeed'], 'moveSpeed')).toEqual(['moveSpeed']);
        expect(toggleFigure(['moveSpeed'], 'cooldownReduction')).toEqual(['cooldownReduction', 'moveSpeed']);
        const three = VITAL_FIGURES.slice(0, 3);
        expect(toggleFigure(three, 'power')).toEqual(three);
        expect(toggleFigure(three, 'moveSpeed')).toEqual(['cooldownReduction', 'critChance']);
    });

    it('cada cifra tiene nombre y se lee con su unidad', () => {
        for (const f of VITAL_FIGURES) expect(statLabel(f)).not.toBe(f);
        expect(formatStatValue('cooldownReduction', 0.08)).toBe('8 %');
        expect(formatStatValue('moveSpeed', 7.8)).toBe('7,8 m/s');
    });
});
