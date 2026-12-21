// UI-PUL-01 (creador, 2026-12-20): el menú «Más» se despliega a la izquierda, la X de las
// ventanas a pantalla completa no queda bajo los botones del sistema, el icono de Oficios ocupa
// la caja de los demás y los botones de menú no enseñan su tecla (solo la barra de hechizos).
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { keyLabel } from '../../src/ui/menus/keybindings';
import { setReservedCorner } from '../../src/ui/menus/windows';

const css = (f: string): string => readFileSync(new URL(`../../src/ui/styles/${f}`, import.meta.url), 'utf-8');
const rule = (src: string, selector: string): string => {
    const i = src.lastIndexOf(`${selector} {`);
    return i < 0 ? '' : src.slice(i, src.indexOf('}', i));
};

describe('UI-PUL-01 · menú del sistema y botones de menú', () => {
    const g = globalThis as { document?: unknown };
    afterEach(() => {
        delete g.document;
    });

    it('el desplegable «Más» va a la izquierda, en fila con los botones', () => {
        const v = css('ventanas.css');
        expect(rule(v, '.sys-menu')).toContain('flex-direction: row-reverse');
        expect(rule(v, '.sys-more')).toContain('flex-direction: row');
    });

    it('el hueco del menú del sistema llega al CSS, y la X de una ventana a pantalla completa lo esquiva', () => {
        const set: Record<string, string> = {};
        g.document = { documentElement: { style: { setProperty: (k: string, v: string) => (set[k] = v) } } };
        setReservedCorner({ w: 128, h: 52 });
        expect(set['--sys-corner-w']).toBe('128px');
        expect(set['--sys-corner-h']).toBe('52px');
        expect(rule(css('ventanas.css'), '.win-fixed > .panel-head > .panel-close')).toContain('var(--sys-corner-w');
    });

    it('el icono de Oficios no se amplía: su dibujo ya llena la caja como los demás', () => {
        expect(css('ventanas.css')).not.toMatch(/hud-btn-professions[^{]*\{[^}]*scale\(/);
    });

    it('los botones de menú no pintan su tecla (sigue en la ayuda al pasar el ratón)', () => {
        const hud = readFileSync(new URL('../../src/ui/menus/hud.ts', import.meta.url), 'utf-8');
        const btn = hud.slice(hud.indexOf("const btn = (action: GameMenuIconId"), hud.indexOf('menu.appendChild(b)'));
        expect(btn).not.toContain("span.k");
        expect(btn).toContain('keys.label(action)');
        expect(btn).toContain('title: accessibleLabel');
        expect(btn).toContain("'aria-label': accessibleLabel");
    });

    it('las teclas del teclado numérico se entienden («Num 3», no «N3»)', () => {
        expect(keyLabel('Numpad3')).toBe('Num 3');
        expect(keyLabel('Numpad0')).toBe('Num 0');
    });
});
