import { describe, expect, it } from 'vitest';
import json from '../../data/ui/keybindings.json';
import {
    ACTIONS,
    ACTION_GROUPS,
    HOTBAR_SLOTS,
    KeyMap,
    type Action,
    applyOverrides,
    diffBindings,
    hotbarIndex,
    itemBarIndex,
    keyLabel,
    parseKeybindings,
    setKeyboardLayout,
} from '../../src/ui/menus/keybindings';

describe('atajos de teclado', () => {
    const kb = parseKeybindings(json);
    const map = new KeyMap(parseKeybindings(json));

    it('el JSON del repo es válido y cubre todas las acciones', () => {
        // BAR-01: las filas 3 a 5 (hotbar21-50) salen sin tecla propia: se lanzan con Mayús y Alt (BAR-02, creador, 2026-12-24).
        // JL-101: castModeNext sale sin tecla por defecto; el jugador la asigna en Opciones.
        for (const a of ACTIONS) {
            if (/^hotbar(2[1-9]|[34]\d|50)$/.test(a) || a === 'castModeNext') {
                expect(kb[a].length).toBe(0);
            } else {
                expect(kb[a].length).toBeGreaterThan(0);
            }
        }
        // La pantalla de atajos enseña todas las acciones.
        expect(ACTION_GROUPS.flatMap((g) => g.actions.map((x) => x.action)).sort()).toEqual([...ACTIONS].sort());
    });

    it('los atajos predeterminados no asignan un código a dos acciones', () => {
        const codes = ACTIONS.flatMap((action) => kb[action]);
        expect(new Set(codes).size).toBe(codes.length);
    });

    it('la barra son cinco filas: QWERTYUIOP, ASDFGHJKLÑ y las otras tres sin tecla propia', () => {
        const row1 = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP'];
        const row2 = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'];
        [...row1, ...row2].forEach((code, i) => expect(map.action(code)).toBe(`hotbar${i + 1}`));
        // BAR-02: 50 huecos.
        expect(HOTBAR_SLOTS).toBe(50);
        for (let i = 21; i <= 50; i++) expect(map.label(`hotbar${i}` as Action)).toBe('');
        for (let i = 1; i <= 9; i++) expect(map.action(`Digit${i}`)).toBe(`itembar${i}`);
        expect(map.action('Digit0')).toBe('itembar10');
        expect(map.action('F9')).toBe('restartArena');
    });

    it('rechaza una tecla en dos acciones, acciones desconocidas o que falten', () => {
        const dup = { actions: { ...json.actions, inventory: ['KeyQ'] } };
        expect(() => parseKeybindings(dup)).toThrow(/KeyQ/);
        expect(() => parseKeybindings({ actions: { ...json.actions, fly: ['KeyX'] } })).toThrow(/desconocida/);
        const { pause: _p, ...missing } = json.actions;
        expect(() => parseKeybindings({ actions: missing })).toThrow(/pause/);
        expect(() => parseKeybindings({})).toThrow();
    });

    it('etiquetas cortas, Ñ y huecos de la barra', () => {
        setKeyboardLayout(null);
        expect(keyLabel('Digit3')).toBe('3');
        expect(keyLabel('KeyQ')).toBe('Q');
        expect(keyLabel('Escape')).toBe('Esc');
        expect(keyLabel('Semicolon')).toBe('Ñ');
        expect(keyLabel('F9')).toBe('F9');
        expect(map.label('pause')).toBe('F10');
        expect(map.label('closeWindow')).toBe('Esc');
        expect(hotbarIndex('hotbar1')).toBe(0);
        expect(hotbarIndex('hotbar20')).toBe(19);
        expect(hotbarIndex('pause')).toBeNull();
        expect(itemBarIndex('itembar1')).toBe(0);
        expect(itemBarIndex('itembar10')).toBe(9);
        expect(itemBarIndex('pause')).toBeNull();
        // Con el mapa de distribución del sistema manda el nombre real (p. ej. teclado inglés).
        setKeyboardLayout(new Map([['Semicolon', ';']]));
        expect(keyLabel('Semicolon')).toBe(';');
        setKeyboardLayout(null);
    });

    it('reasignar intercambia con la acción que tenía la tecla', () => {
        const m = new KeyMap(parseKeybindings(json));
        expect(m.rebind('fish', 'KeyQ')).toBe('hotbar1');
        expect(m.action('KeyQ')).toBe('fish');
        expect(m.action('Numpad9')).toBe('hotbar1');
        expect(m.rebind('fish', 'KeyQ')).toBeNull();
        // Tecla libre: no hay intercambio.
        expect(m.rebind('inventory', 'PageDown')).toBeNull();
        expect(m.action('PageDown')).toBe('inventory');
        expect(m.action('KeyB')).toBeNull();
    });

    it('invierte movimiento y cámara como un par sin perder ninguna acción', () => {
        const m = new KeyMap(parseKeybindings(json));
        expect(m.action('MouseLeft')).toBe('moveClick');
        expect(m.action('MouseRight')).toBe('cameraDrag');
        expect(m.rebind('moveClick', 'MouseRight')).toBe('cameraDrag');
        expect(m.action('MouseRight')).toBe('moveClick');
        expect(m.action('MouseLeft')).toBe('cameraDrag');
    });

    it('los cambios se guardan como diferencias y se vuelven a aplicar', () => {
        const m = new KeyMap(parseKeybindings(json));
        m.rebind('fish', 'KeyQ');
        const diff = diffBindings(kb, m.bindings);
        expect(Object.keys(diff).sort()).toEqual(['fish', 'hotbar1']);
        const again = new KeyMap(applyOverrides(kb, JSON.parse(JSON.stringify(diff))));
        expect(again.action('KeyQ')).toBe('fish');
        expect(again.action('Numpad9')).toBe('hotbar1');
        // Basura guardada: se ignora sin romper nada.
        const safe = applyOverrides(kb, { noExiste: ['KeyQ'], fish: 'x', pause: [3] });
        expect(new KeyMap(safe).action('KeyQ')).toBe('hotbar1');
        m.reset(kb);
        expect(m.action('KeyQ')).toBe('hotbar1');
    });
});
