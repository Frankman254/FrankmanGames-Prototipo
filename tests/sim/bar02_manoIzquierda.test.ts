// BAR-02 (creador, 2026-12-24): «agregar mas barras activables con alguna tecla especial para usar las
// filas de letras del teclado, tambien propon alguna solucion para por linea de hechizos hasta 5 rotar
// o acceder de la manera mas rapida a las otras 5 ya que no es lo mismo lanzar un hechizo con la tecla
// Q que con la P que esta muy lejos».
import { describe, expect, it } from 'vitest';
import {
    SPELL_ACCESS_DEFAULTS,
    SpellAccessState,
    handLabel,
    sanitizeSpellAccess,
    thirdRowLabel,
} from '../../src/ui/spellAccess';

const ROW1 = 'QWERTYUIOP';
const ROW2 = 'ASDFGHJKLÑ';
const own = (i: number): string => (i < 10 ? ROW1[i]! : i < 20 ? ROW2[i - 10]! : '');
const label = (st: SpellAccessState, i: number): string => handLabel(st, i, own, thirdRowLabel);

describe('BAR-02: modo «mano izquierda»', () => {
    it('Mayús mantenida lleva Q…P a la fila 3, A…Ñ a la 4 y Z…- a la 5; suelta, todo vuelve', () => {
        const st = new SpellAccessState();
        expect(st.target(0)).toBe(0);
        expect(st.thirdRowSlot('KeyC')).toBeNull();
        st.down('ShiftLeft', 0);
        expect(st.target(0)).toBe(20);
        expect(st.target(13)).toBe(33);
        expect(st.thirdRowSlot('KeyC')).toBe(42);
        expect(st.thirdRowSlot('KeyQ')).toBeNull();
        st.up('ShiftLeft', 50);
        expect(st.target(13)).toBe(13);
        expect(st.thirdRowSlot('KeyC')).toBeNull();
    });

    it('Alt mantenida trae la otra mitad de la fila; un toque la deja cambiada hasta el siguiente', () => {
        const st = new SpellAccessState();
        st.down('AltLeft', 0);
        expect(st.target(0)).toBe(5);
        expect(st.target(5)).toBe(0);
        st.up('AltLeft', 900);
        expect(st.target(0)).toBe(0);
        st.down('AltLeft', 1000);
        st.up('AltLeft', 1100);
        expect(st.target(14)).toBe(19);
        st.down('AltLeft', 2000);
        st.up('AltLeft', 2100);
        expect(st.target(14)).toBe(14);
    });

    it('lanzar rápido con Alt no la deja fijada', () => {
        const st = new SpellAccessState();
        st.down('AltLeft', 0);
        expect(st.press(0, 'KeyQ')).toBe(5);
        st.up('AltLeft', 120);
        expect(st.swapped).toBe(false);
        // Se suelta el hueco que se pulsó, aunque Alt ya no esté.
        expect(st.release(0, 'KeyQ')).toBe(5);
    });

    it('las quince teclas de la mano izquierda llegan a los 50 huecos', () => {
        const got = new Set<number>();
        for (const half of [false, true])
            for (const rows of [false, true]) {
                const st = new SpellAccessState();
                if (half) st.down('AltLeft', 0);
                if (rows) st.down('ShiftLeft', 0);
                for (let i = 0; i < 5; i++) {
                    got.add(st.target(i));
                    got.add(st.target(10 + i));
                    const z = st.thirdRowSlot(['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB'][i]!);
                    if (z !== null) got.add(z);
                }
            }
        expect(got.size).toBe(50);
    });

    it('perder el foco suelta las teclas mantenidas', () => {
        const st = new SpellAccessState();
        st.down('ShiftLeft', 0);
        st.down('AltLeft', 0);
        st.blur();
        expect(st.target(0)).toBe(0);
        expect(st.swapped).toBe(false);
    });

    it('cada hueco enseña la tecla que lo lanza de verdad, en los cuatro estados', () => {
        for (const half of [false, true])
            for (const rows of [false, true]) {
                const st = new SpellAccessState();
                if (half) st.down('AltLeft', 0);
                if (rows) st.down('ShiftLeft', 0);
                for (let i = 0; i < 20; i++) expect(label(st, st.target(i))).toBe(own(i));
            }
        const st = new SpellAccessState();
        expect([20, 34, 41].map((i) => label(st, i))).toEqual(['⇧Q', '⇧G', '⇧X']);
        st.down('ShiftLeft', 0);
        expect([0, 20, 41].map((i) => label(st, i))).toEqual(['', 'Q', 'X']);
    });

    it('«fijo» guardado por la versión anterior pasa a «mano»; elegido a propósito, se respeta', () => {
        expect(sanitizeSpellAccess({ mode: 'fijo' }).mode).toBe('mano');
        expect(sanitizeSpellAccess({ mode: 'fijo', v: 2 }).mode).toBe('fijo');
        expect(sanitizeSpellAccess({ mode: 'rueda' }).mode).toBe('rueda');
        const same = sanitizeSpellAccess({ rowsKey: 'AltLeft', halfKey: 'AltLeft' });
        expect(same.rowsKey).not.toBe(same.halfKey);
        expect(SPELL_ACCESS_DEFAULTS.rowsKey).not.toBe(SPELL_ACCESS_DEFAULTS.halfKey);
    });
});
