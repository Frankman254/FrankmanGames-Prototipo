// PN1-15 (creador, 2026-12-15): en «Editar interfaz» no se podían mover el seguimiento de misión
// («Diario de misiones» en su rótulo) ni la ventanita de la mascota con el amuleto activo.
// Causas vistas en Electron: los dos rehacen su contenido al cambiar (`replaceChildren`, `clear`) y
// se llevaban por delante el asa del modo edición; la mascota, además, vivía en la franja de encima
// de la barra, que encoge al sacarla y la arrastraba. Se mueven y guardan como el resto (UI-EDIT-01).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { anchorFromRect, clampCorner, cornerOf } from '../../src/ui/map/hudAnchor';
import { HudProfileBook, HUD_KEYS } from '../../src/ui/map/hudProfiles';
import type { KeyValueStore } from '../../src/ui/menus/saveStore';
import { missingChrome } from '../../src/ui/map/hudLayout';

function memStore(): KeyValueStore {
    const data = new Map<string, string>();
    return {
        getItem: (k: string) => data.get(k) ?? null,
        setItem: (k: string, v: string) => void data.set(k, v),
        removeItem: (k: string) => void data.delete(k),
    };
}

/** Dónde queda un elemento `w`×`h` con su posición guardada (como `HudLayout.place`). */
function placed(book: HudProfileBook, key: string, w: number, h: number, vw: number, vh: number) {
    const c = clampCorner(cornerOf(book.active.positions[key]!, w, h, vw, vh), w, h, vw, vh);
    return { x: c.x, y: c.y };
}

describe('PN1-15: seguimiento de misión y mascota se mueven y conservan su sitio', () => {
    // Medidas de la QA en Electron (1920×1080): seguimiento 206×124, mascota activa 192×48.
    const cases = [
        { key: 'quest-tracker', w: 206, h: 124, drop: { left: 672, top: 186 } },
        { key: 'hud-pet', w: 192, h: 48, drop: { left: 272, top: 426 } },
    ];

    it('los dos son elementos del editor de interfaz', () => {
        expect(HUD_KEYS).toContain('quest-tracker');
        expect(HUD_KEYS).toContain('hud-pet');
    });

    for (const c of cases) {
        it(`${c.key}: soltado → recarga → en el mismo sitio; otra resolución, dentro de la pantalla`, () => {
            const store = memStore();
            const book = new HudProfileBook(store);
            book.setPosition(c.key, anchorFromRect({ ...c.drop, width: c.w, height: c.h }, 1920, 1080));
            const again = new HudProfileBook(store);
            const p = placed(again, c.key, c.w, c.h, 1920, 1080);
            expect(p.x).toBeCloseTo(c.drop.left, 6);
            expect(p.y).toBeCloseTo(c.drop.top, 6);
            for (const [vw, vh] of [
                [1280, 720],
                [2560, 1440],
                [3440, 1440],
            ] as const) {
                const q = placed(again, c.key, c.w, c.h, vw, vh);
                expect(q.x, `${vw}x${vh}`).toBeGreaterThanOrEqual(0);
                expect(q.y, `${vw}x${vh}`).toBeGreaterThanOrEqual(0);
                expect(q.x + c.w, `${vw}x${vh}`).toBeLessThanOrEqual(vw);
                expect(q.y + c.h, `${vw}x${vh}`).toBeLessThanOrEqual(vh);
            }
        });
    }

    it('la mascota cambia de tamaño al activarse y sigue a su ancla, no salta', () => {
        // El sitio guardado con el hueco vacío (sin mascota) sirve igual con la mascota activa.
        const book = new HudProfileBook(memStore());
        book.setPosition('hud-pet', anchorFromRect({ left: 672, top: 662, width: 192, height: 48 }, 1920, 1080));
        const empty = placed(book, 'hud-pet', 192, 48, 1920, 1080);
        const active = placed(book, 'hud-pet', 131, 34, 1920, 1080);
        expect(Math.abs(active.x - empty.x)).toBeLessThan(40);
        expect(Math.abs(active.y - empty.y)).toBeLessThan(20);
    });
});

describe('PN1-15: las asas del modo edición sobreviven al repintado del contenido', () => {
    it('missingChrome devuelve solo las asas que el contenido quitó', () => {
        const grip = { id: 'grip' };
        const scale = { id: 'scale' };
        const children = new Set([scale]);
        expect(missingChrome([grip, scale], (n) => children.has(n))).toEqual([grip]);
        children.add(grip);
        expect(missingChrome([grip, scale], (n) => children.has(n))).toEqual([]);
    });

    const layout = readFileSync(new URL('../../src/ui/map/hudLayout.ts', import.meta.url), 'utf-8');
    const index = readFileSync(new URL('../../src/ui/menus/index.ts', import.meta.url), 'utf-8');

    it('attach vigila el elemento y repone sus asas; unir la barra las quita y deja de vigilar', () => {
        const attach = layout.slice(layout.indexOf('    attach(el: HTMLElement'), layout.indexOf('    private keepChrome('));
        expect(attach).toContain('this.keepChrome(el)');
        expect(layout).toMatch(/new MutationObserver\([\s\S]*missingChrome\(entry\.nodes/);
        expect(layout).toMatch(/observe\(el, \{ childList: true \}\)/);
        expect(layout).toMatch(/private dropChrome[\s\S]*observer\?\.disconnect\(\)/);
        // El asa no deja pasar su clic: soltar el seguimiento no abre el diario.
        expect(layout).toMatch(/grip\.addEventListener\('click', \(e\) => e\.stopPropagation\(\)\)/);
    });

    it('la mascota pasa a la capa del HUD y se vuelve a enganchar al rehacer el HUD', () => {
        const pet = index.slice(index.indexOf('function attachPet('), index.indexOf('function applyFullscreen('));
        expect(pet).toContain("if (pet.parentElement !== hud.el) hud.el.appendChild(pet)");
        expect(pet).toContain("hudLayout.attach(pet, 'hud-pet')");
        const rebuild = index.slice(index.indexOf('function rebuildHud('), index.indexOf('function openSlots('));
        expect(rebuild).toContain('attachPet()');
        const attachHud = index.slice(index.indexOf('function attachHud('), index.indexOf('function attachPet('));
        expect(attachHud).toContain('attachPet()');
        expect(attachHud).toContain("hudLayout.attach(tracker.el, 'quest-tracker')");
    });
});
