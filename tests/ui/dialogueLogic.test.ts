import { describe, expect, it } from 'vitest';
import type { DialogueView } from '../../src/rpg/contracts';
import { hasTranslation } from '../../src/i18n';
import {
    dialogueChoiceIndex,
    dialogueOptionsPage,
    dialoguePortraitId,
    dialogueTransition,
} from '../../src/ui/menus/dialogueLogic';

const view: DialogueView = {
    npcId: 'npc',
    name: 'Vecina',
    title: 'Artesana',
    text: 'Buenas.',
    quest: null,
    options: [{ index: 0, text: 'Seguir', kind: 'talk' }],
};
const eightOptions: DialogueView = {
    ...view,
    options: Array.from({ length: 8 }, (_, index) => ({
        ...view.options[0]!,
        text: `Opción ${index + 1}`,
    })),
};

describe('dialogueLogic', () => {
    it('elige el retrato por el id del PNJ', () => {
        expect(dialoguePortraitId('la_espeja')).toBe('npc_la_espeja');
    });

    it('solo devuelve el índice de una opción existente en la vista actual', () => {
        expect(dialogueChoiceIndex(null, 0)).toBeNull();
        expect(dialogueChoiceIndex(view, -1)).toBeNull();
        expect(dialogueChoiceIndex(view, 1)).toBeNull();
        expect(dialogueChoiceIndex(view, 0)).toBe(0);
    });

    it('mantiene visibles todas las opciones hasta cinco', () => {
        for (const count of [3, 5]) {
            const page = dialogueOptionsPage(eightOptions.options.slice(0, count), false);

            expect(page.options).toHaveLength(count);
            expect(page.canToggle).toBe(false);
        }
    });

    it('página las opciones adicionales y permite desplegarlas', () => {
        const collapsed = dialogueOptionsPage(eightOptions.options, false);
        const expanded = dialogueOptionsPage(eightOptions.options, true);

        expect(collapsed.options).toHaveLength(5);
        expect(collapsed.canToggle).toBe(true);
        expect(collapsed.expanded).toBe(false);
        expect(expanded.options).toHaveLength(8);
        expect(expanded.canToggle).toBe(true);
        expect(expanded.expanded).toBe(true);
    });

    it('no permite seleccionar con número una opción aún oculta', () => {
        expect(dialogueChoiceIndex(eightOptions, 5, 5)).toBeNull();
        expect(dialogueChoiceIndex(eightOptions, 5, 8)).toBe(5);
    });

    it('tiene las dos etiquetas del control traducidas al inglés', () => {
        expect(hasTranslation('en', 'Ver más')).toBe(true);
        expect(hasTranslation('en', 'Ver menos')).toBe(true);
    });

    it('avanza a la vista siguiente cuando la sesión devuelve otro nodo', () => {
        const next = { ...view, text: '¿Qué necesitas?' };

        expect(dialogueTransition(next)).toEqual({ type: 'next', view: next });
    });

    it('cierra la transición cuando la sesión no devuelve otro nodo', () => {
        expect(dialogueTransition(null)).toEqual({ type: 'close' });
    });
});
