// CHAT-01 (creador, 2026-12-07): «los gestos invaden la ventana interna del chat chuando deberian
// aparecer aparte arriba de la ventana del chat fuera de ella».
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { popOutside } from '../../src/ui/menus/windowDrag';

const overlaps = (
    a: { left: number; top: number; right: number; bottom: number },
    p: { x: number; y: number },
    w: number,
    h: number,
): boolean => p.x < a.right && p.x + w > a.left && p.y < a.bottom && p.y + h > a.top;

describe('CHAT-01: la ventana de gestos se abre fuera del chat', () => {
    // El chat por defecto a 1280×720 (medido en Electron): abajo a la izquierda.
    const chat720 = { left: 5, top: 445, right: 311, bottom: 598 };

    it('encima del chat, alineada con su borde izquierdo, sin tocarlo', () => {
        const p = popOutside(chat720, 236, 200, 1280, 720);
        expect(p).toEqual({ x: 6, y: 445 - 200 - 6 });
        expect(overlaps(chat720, p, 236, 200)).toBe(false);
    });

    it('con el chat arriba del todo, se abre debajo', () => {
        const top = { left: 100, top: 10, right: 400, bottom: 200 };
        const p = popOutside(top, 236, 200, 1280, 720);
        expect(p).toEqual({ x: 100, y: 206 });
        expect(overlaps(top, p, 236, 200)).toBe(false);
    });

    it('con un chat que ocupa todo el alto, a un lado', () => {
        const tall = { left: 10, top: 20, right: 400, bottom: 700 };
        const p = popOutside(tall, 236, 200, 1280, 720);
        expect(p.x).toBe(406);
        expect(overlaps(tall, p, 236, 200)).toBe(false);
        expect(p.y + 200).toBeLessThanOrEqual(714);
    });

    it('nunca se sale de la pantalla', () => {
        const right = { left: 1200, top: 500, right: 1275, bottom: 700 };
        const p = popOutside(right, 236, 200, 1280, 720);
        expect(p.x + 236).toBeLessThanOrEqual(1274);
        expect(p.x).toBeGreaterThanOrEqual(6);
    });

    it('la fila de gestos ya no va dentro del chat y la ventana se ancla al chat', () => {
        const src = readFileSync('src/ui/menus/chat.ts', 'utf8');
        // PN1-28 (creador, 2026-12-16): el chat ya no trae asa de mover propia; la pone HudLayout.
        expect(src).toContain('this.el.append(this.tabs, this.filtersBar, this.lines, row);');
        expect(src).toMatch(/h\('div\.emote-pop-write'[^]*this\.emotes\)/);
        expect(src).toContain('popOutside(chat, box.width, box.height');
    });
});
