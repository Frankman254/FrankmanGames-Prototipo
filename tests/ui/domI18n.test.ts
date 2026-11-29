import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLanguage } from '../../src/i18n';
import { retranslate } from '../../src/ui/menus/dom';

class TestElement {
    private readonly attributes = new Map<string, string>();

    constructor(attrs: Record<string, string>) {
        for (const [key, value] of Object.entries(attrs)) this.attributes.set(key, value);
    }

    getAttribute(key: string): string | null {
        return this.attributes.get(key) ?? null;
    }

    setAttribute(key: string, value: string): void {
        this.attributes.set(key, value);
    }
}

afterEach(() => {
    vi.unstubAllGlobals();
    setLanguage('es');
});

describe('atributos dinámicos de la interfaz', () => {
    it('traduce atributos directos y los restaura al volver al español', () => {
        const element = new TestElement({
            'aria-label': 'Spell 1: Embestida; key Q',
            title: 'Mapa (M)',
            placeholder: 'Quick potion: Poción de vida menor; key 1',
        });
        vi.stubGlobal('Element', TestElement);
        vi.stubGlobal('NodeFilter', { SHOW_TEXT: 4, SHOW_ELEMENT: 1 });
        vi.stubGlobal('document', {
            createTreeWalker: (root: Node) => ({ currentNode: root, nextNode: () => null }),
        });

        setLanguage('en');
        retranslate(element as unknown as Node);
        expect(element.getAttribute('aria-label')).toBe('Spell 1: Charge; key Q');
        expect(element.getAttribute('title')).toBe('Map (M)');
        expect(element.getAttribute('placeholder')).toBe('Quick potion: Minor health potion; key 1');

        setLanguage('es');
        retranslate(element as unknown as Node);
        expect(element.getAttribute('aria-label')).toBe('Spell 1: Embestida; key Q');
        expect(element.getAttribute('title')).toBe('Mapa (M)');
        expect(element.getAttribute('placeholder')).toBe('Quick potion: Poción de vida menor; key 1');
    });
});