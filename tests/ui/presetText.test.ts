import { describe, expect, it } from 'vitest';
import { language, setLanguage } from '../../src/i18n';
import { presetDescription, presetName, presetRole } from '../../src/ui/menus/presetText';

describe('texto de partidas de prueba', () => {
    it('traduce títulos generados sin cambiar nombres de sets', () => {
        const previous = language();
        setLanguage('en');
        try {
            expect(presetName('Catálogo de objetos 4')).toBe('Item catalog 4');
            expect(presetName('Ajuar de la Diablica Espeja')).toBe('Ajuar de la Diablica Espeja');
            expect(presetRole('conjunto · ver y probar el set')).toBe('set · view and try the set');
            expect(presetRole('catálogo · objetos e iconos')).toBe('catalog · items and icons');
        } finally {
            setLanguage(previous);
        }
    });

    it('traduce descripciones generadas y preserva los nombres de contenido', () => {
        const previous = language();
        setLanguage('en');
        try {
            expect(
                presetDescription(
                    'Las 8 piezas puestas a nivel 50, con sus bonos de conjunto; puntos libres para repartir.',
                ),
            ).toBe(
                'The 8 pieces are equipped at level 50, with their set bonuses; attribute points are free to distribute.',
            );
            expect(
                presetDescription(
                    '43 hechizos actuales de clase y universales, incluidos los de QA; barra inicial con 30 para revisar iconos y efectos.',
                ),
            ).toBe(
                '43 current class and universal spells, including QA entries; the initial hotbar has 30 for reviewing icons and effects.',
            );
            expect(
                presetDescription(
                    '24 objetos reales · niveles 1–1 · desde Capucha del Aprendiz de Tormenta hasta Ovillo de regreso.',
                ),
            ).toBe('24 actual items · levels 1–1 · from Capucha del Aprendiz de Tormenta to Ovillo de regreso.');
        } finally {
            setLanguage(previous);
        }
    });
});
