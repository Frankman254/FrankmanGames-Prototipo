import { describe, expect, it } from 'vitest';
import { setAttributeIfChanged, setHidden } from '../../src/ui/menus/dom';

describe('WIN-04: la interfaz solo escribe lo que cambia', () => {
    it('setHidden no repite el mismo valor', () => {
        let writes = 0;
        let value = false;
        const el = {
            get hidden(): boolean {
                return value;
            },
            set hidden(v: boolean) {
                writes++;
                value = v;
            },
        };
        for (const v of [false, false, true, true, true, false]) setHidden(el, v);
        expect(writes).toBe(2);
        expect(value).toBe(false);
    });

    it('setAttributeIfChanged no repite el mismo texto', () => {
        const attrs = new Map<string, string>();
        let writes = 0;
        const el = {
            getAttribute: (k: string) => attrs.get(k) ?? null,
            setAttribute: (k: string, v: string) => {
                writes++;
                attrs.set(k, v);
            },
        };
        for (const v of ['a', 'a', 'b', 'b']) setAttributeIfChanged(el, 'aria-label', v);
        expect(writes).toBe(2);
        expect(attrs.get('aria-label')).toBe('b');
    });
});
