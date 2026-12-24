// PN1-28 (creador, 2026-12-16): auditoría de la interfaz. «+» y «−» en la barra de hechizos, una sola
// forma de mover las cosas y contraste y centrado de lo que se veía mal.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
    addRow,
    canAddRow,
    canRemoveRow,
    parseRowStates,
    removeRow,
    rowVisible,
    serializeRowStates,
    type RowState,
} from '../../src/ui/menus/hotbarRowControls';

const read = (p: string): string => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const visible = (s: readonly RowState[], unused: readonly boolean[]): number[] =>
    s.map((_, r) => r).filter((r) => rowVisible(s, unused, r));

describe('PN1-28: «+» y «−» en la barra de hechizos', () => {
    const none = [false, false, false];

    it('lee lo guardado antes (número de filas) y lo nuevo (una cifra por fila)', () => {
        // BAR-02 (creador, 2026-12-24): de serie se ven todas las filas con hechizos, no solo dos.
        expect(parseRowStates(null, 3)).toEqual([1, 1, 1]);
        expect(parseRowStates('1', 3)).toEqual([1, 0, 0]);
        expect(parseRowStates('3', 3)).toEqual([1, 1, 1]);
        expect(parseRowStates('102', 3)).toEqual([1, 0, 2]);
        expect(parseRowStates('basura', 3)).toEqual([1, 1, 1]);
        // La fila 1 no se puede quitar ni guardada.
        expect(parseRowStates('000', 3)[0]).toBe(1);
        expect(serializeRowStates([1, 0, 2])).toBe('102');
    });

    it('«+» enseña una fila vacía aunque UI-PUL-04 la escondería (antes el botón no hacía nada)', () => {
        // Personaje nuevo: solo la fila 1 tiene hechizos; las otras dos están «sin usar».
        const unused = [false, true, true];
        const s0 = parseRowStates(null, 3);
        expect(visible(s0, unused)).toEqual([0]);
        const s1 = addRow(s0, unused)!;
        expect(visible(s1, unused)).toEqual([0, 1]);
        const s2 = addRow(s1, unused)!;
        expect(visible(s2, unused)).toEqual([0, 1, 2]);
        expect(canAddRow(s2, unused)).toBe(false);
        expect(addRow(s2, unused)).toBeNull();
    });

    it('«−» de la barra unida quita la última que se ve; la fila 1 se queda siempre', () => {
        let s: RowState[] = [1, 1, 1];
        s = removeRow(s, none)!;
        expect(visible(s, none)).toEqual([0, 1]);
        s = removeRow(s, none)!;
        expect(visible(s, none)).toEqual([0]);
        expect(canRemoveRow(s, none)).toBe(false);
        expect(removeRow(s, none)).toBeNull();
    });

    it('barra separada: el «−» de cada fila quita esa fila, no otra', () => {
        const s = removeRow([1, 1, 1], none, 1)!;
        expect(visible(s, none)).toEqual([0, 2]);
        expect(canRemoveRow(s, none, 0)).toBe(false);
        expect(canRemoveRow(s, none, 1)).toBe(false);
        // «+» vuelve a poner justo la que falta.
        expect(visible(addRow(s, none)!, none)).toEqual([0, 1, 2]);
    });

    it('la barra usa «+» y «−» en vez de 1, 2 y 3, y cada fila suelta lleva los suyos', () => {
        const hud = read('src/ui/menus/hud.ts');
        expect(hud).not.toMatch(/b\.textContent = String\(r \+ 1\)/);
        expect(hud).toContain("text: '+'");
        expect(hud).toContain("text: '−'");
        expect(hud).toContain("rowEls.forEach((line, r) => line.appendChild(rowControls('hud-row-ctl', r)))");
        // Con la barra separada las filas 2 y 3 ya no están en el contenedor: se buscan por número.
        expect(hud).not.toContain('rowsContainer.children');
        const css = read('src/ui/styles/menus.css');
        expect(css).toMatch(/\.hud-slot-row\.hud-section > \.hud-row-ctl[^{]*\{[^}]*display: flex/);
        expect(css).toMatch(/\.hud-slots\.hud-section \.hud-row-toggles \{\s*display: none/);
        expect(css).toContain('.hud-slot-row.unused:not(.access-shown):not(.chosen)');
    });
});

describe('PN1-28: contraste y centrado', () => {
    it('el botón principal de inicio conserva su fondo claro en los diseños «tallado» y «limpio»', () => {
        const css = read('src/ui/styles/menuLayouts.css');
        expect(css.match(/:is\(\.title-menu, \.modal-menu\) \.btn:not\(\.primary\) \{\s*background/g)?.length).toBe(2);
        expect(css).not.toMatch(/:is\(\.title-menu, \.modal-menu\) \.btn \{[^}]*background/);
    });

    it('el seguimiento de misión y la barra de combate llevan tinta clara sobre su fondo oscuro', () => {
        const css = read('src/ui/styles/ventanas.css');
        expect(css).toContain(
            ":root:not([data-theme='claro']) :is(.hud-actionbar, .hud-pet, .minimap, .world-info, .quest-tracker, .combat-bar) {\n    --ink: #f3ede2;",
        );
    });

    it('la × de cerrar va centrada, sin relleno lateral', () => {
        const css = read('src/ui/styles/ventanas.css');
        expect(css).toMatch(/\.panel-close \{\s*display: grid;\s*place-items: center;\s*padding: 0;/);
    });
});

describe('PN1-28: una sola forma de mover', () => {
    it('el chat ya no trae su propio botón de mover', () => {
        const chat = read('src/ui/menus/chat.ts');
        expect(chat).not.toContain("h('div.hud-grip'");
        expect(chat).not.toContain('Mover: Chat');
        const css = read('src/ui/styles/ventanas.css');
        expect(css).not.toContain('.chat:hover > .hud-grip');
        expect(css).not.toContain('⠿ mover');
    });

    it('Alt + arrastrar mueve igual el HUD y las ventanas, sin pasar por el bloqueo', () => {
        const hl = read('src/ui/map/hudLayout.ts');
        // El modo se pone y se quita con Alt, y se suelta si la ventana pierde el foco.
        expect(hl).toContain("document.body.classList.toggle('ui-move-mode', on)");
        expect(hl).toContain("window.addEventListener('blur', () => set(false))");
        // Con Alt, primero el elemento del HUD que está debajo y si no, la ventana.
        expect(hl).toContain('if (this.dragFrom(e) || this.windows.dragFrom(e)) e.stopPropagation();');
        // Ese camino no consulta el bloqueo: `canDrag()` solo guarda el arrastre por el asa.
        const alt = hl.slice(hl.indexOf('private installMoveMode'), hl.indexOf('/** Arrastrar el asa cambia el tamaño por eje'));
        expect(alt).toContain('private dragFrom(e: PointerEvent)');
        expect(alt).not.toContain('canDrag');
        expect(alt).not.toContain('locked');
        const win = read('src/ui/menus/windows.ts');
        const dragFrom = win.slice(win.indexOf('dragFrom(e: PointerEvent)'), win.indexOf('private drag('));
        expect(dragFrom).toContain('this.drag(n, n, key, e)');
        expect(dragFrom).not.toContain('locked');
        // Lo que ocupa la pantalla entera (`win-fixed`) no se mueve ni por la cabecera ni con Alt.
        expect(dragFrom).toContain('if (isFixed(n)) return false;');
        expect(win).toContain('this.locked || isFixed(el)');
        // Escribiendo en el chat, Alt no es para mover.
        expect(hl).toContain('function isTyping(');
    });

    it('con Alt, los elementos del HUD y las ventanas se marcan igual', () => {
        const map = read('src/ui/styles/map.css');
        expect(map).toContain('body.ui-move-mode .hud-editable > .hud-grip,');
        expect(map).toMatch(/body\.ui-move-mode \.menus-root \.layer \.panel:not\(\.panel-worldmap\) \{\s*outline: 2px dashed/);
        const css = read('src/ui/styles/ventanas.css');
        expect(css).toContain('body.ui-move-mode .hud-grip span,');
    });
});
