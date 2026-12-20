// UI-EDIT-01 (creador, 2026-12-07): «necesitamos un editor de verdad de la interfaz y que no mueva
// las posiciones de las cosas de donde uno las deja». Fallo: «la muevo abajo de todo y cierro el
// candado y vuelve a la posicion anterior». Modelo nuevo: una sola fuente de verdad por perfil,
// posición = ancla (borde o centro) + desplazamiento, escrita solo al soltar; colocar solo lee.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
    anchorFromRect,
    clampCorner,
    clearOf,
    cornerFromAnchor,
    cornerOf,
    defaultAnchors,
    parseHudPos,
    type AnchorPos,
} from '../../src/ui/map/hudAnchor';
import { HudProfileBook, normalizeProfiles } from '../../src/ui/map/hudProfiles';
import { fromFraction } from '../../src/ui/menus/windows';
import type { KeyValueStore } from '../../src/ui/menus/saveStore';

/** Almacén en memoria que cuenta las escrituras. */
function memStore(): KeyValueStore & { writes: number; data: Map<string, string> } {
    const data = new Map<string, string>();
    const s = {
        writes: 0,
        data,
        getItem: (k: string) => data.get(k) ?? null,
        setItem: (k: string, v: string) => {
            s.writes++;
            data.set(k, v);
        },
        removeItem: (k: string) => void data.delete(k),
    };
    return s as KeyValueStore & { writes: number; data: Map<string, string> };
}

/** Dónde queda un elemento `w`×`h` colocado con la posición guardada (como hace `HudLayout.place`). */
function placed(book: HudProfileBook, key: string, w: number, h: number, vw: number, vh: number) {
    const pos = book.active.positions[key]!;
    const c = clampCorner(cornerOf(pos, w, h, vw, vh), w, h, vw, vh);
    return { left: c.x, top: c.y, right: c.x + w, bottom: c.y + h };
}

describe('UI-EDIT-01: la barra al fondo se queda al fondo (candado, recarga, resolución)', () => {
    // Medidas reales de la QA en Electron (1920×1080): con el candado abierto la barra mide 145 px
    // de alto (asas a la vista); fijada, 139 px.
    const VW = 1920;
    const VH = 1080;
    const W = 789;
    const H_SUELTA = 145;
    const H_FIJA = 139;

    it('reproducción con el modelo antiguo: «abajo de todo» se guardaba con hueco debajo', () => {
        // La posición que tenía guardada el creador para la barra (perfil de 5173): fy 0,9946.
        // Con la fracción del hueco libre, ese dato nunca vuelve a tocar el fondo: deja ~5 px
        // debajo, fijada o suelta, y la siguiente corrección de otro escritor la movía de nuevo.
        const old = { x: 699.57, y: 921.3, fx: 0.655305213278813, fy: 0.9945937807525338 };
        const gap = (h: number): number => VH - (fromFraction(old, W, h, VW, VH).y + h);
        expect(gap(H_SUELTA)).toBeGreaterThan(4);
        expect(gap(H_FIJA)).toBeGreaterThan(4);
        // El modelo nuevo guarda el mismo soltado como «pegada abajo, 0 px».
        const a = anchorFromRect({ left: old.x, top: VH - H_FIJA - gap(H_FIJA) + 4.5, width: W, height: H_FIJA }, VW, VH);
        expect(a.ay).toBe('b');
        expect(VH - (cornerFromAnchor(a, W, H_SUELTA, VW, VH).y + H_SUELTA)).toBe(0);
    });

    it('arrastrar al fondo → candado → recargar → otra resolución: siempre pegada abajo', () => {
        const store = memStore();
        const book = new HudProfileBook(store);
        // 1) Con el candado abierto, el jugador la suelta abajo del todo.
        const drop = { left: (VW - W) / 2, top: VH - H_SUELTA, width: W, height: H_SUELTA };
        book.setPosition('hud-bar', anchorFromRect(drop, VW, VH));
        expect(book.active.positions['hud-bar']).toEqual({ ax: 'c', ay: 'b', ox: 0, oy: 0 });
        const writes = store.writes;
        // 2) Cierra el candado: la barra encoge 6 px. Colocar solo lee: sigue tocando el fondo.
        book.setBar(false, true);
        const afterLock = store.writes;
        expect(afterLock).toBe(writes + 1); // solo el estado del candado, no la posición
        expect(placed(book, 'hud-bar', W, H_FIJA, VW, VH).bottom).toBe(VH);
        expect(store.writes).toBe(afterLock);
        // 3) Recarga: un libro nuevo leído del mismo almacén deja la barra en el mismo sitio.
        const again = new HudProfileBook(store);
        expect(placed(again, 'hud-bar', W, H_FIJA, VW, VH)).toEqual(placed(book, 'hud-bar', W, H_FIJA, VW, VH));
        expect(store.writes).toBe(afterLock);
        // 4) Otra resolución: sigue a su ancla (abajo y centrada).
        for (const [vw, vh] of [
            [1280, 720],
            [2560, 1440],
            [3440, 1440],
        ] as const) {
            const r = placed(again, 'hud-bar', W, H_FIJA, vw, vh);
            expect(r.bottom, `${vw}x${vh}`).toBe(vh);
            expect((r.left + r.right) / 2, `${vw}x${vh}`).toBeCloseTo(vw / 2, 6);
        }
        expect(store.writes).toBe(afterLock);
    });

    it('cambiar de perfil y volver no mueve ni escribe posiciones', () => {
        const store = memStore();
        const book = new HudProfileBook(store);
        book.setPosition('hud-bar', { ax: 'c', ay: 'b', ox: 0, oy: 0 });
        const a = book.active.id;
        const b = book.create('Otro');
        book.setPosition('hud-bar', { ax: 'l', ay: 't', ox: 0.1, oy: 0.1 });
        const snapshot = store.getItem('frankmangames.hudProfiles');
        book.switchTo(a);
        expect(placed(book, 'hud-bar', W, H_FIJA, VW, VH).bottom).toBe(VH);
        book.switchTo(b.id);
        book.switchTo(a);
        const saved = normalizeProfiles(JSON.parse(store.getItem('frankmangames.hudProfiles')!));
        const before = normalizeProfiles(JSON.parse(snapshot!));
        expect(saved.profiles).toEqual(before.profiles);
    });
});

describe('UI-EDIT-01: ancla + desplazamiento', () => {
    const views = [
        [1280, 720],
        [1920, 1080],
        [2560, 1440],
        [3440, 1440],
    ] as const;

    it('elige el borde que toca o el tercio donde cae su centro', () => {
        const at = (left: number, top: number, w: number, h: number): Pick<AnchorPos, 'ax' | 'ay'> => {
            const a = anchorFromRect({ left, top, width: w, height: h }, 1920, 1080);
            return { ax: a.ax, ay: a.ay };
        };
        expect(at(0, 0, 300, 200)).toEqual({ ax: 'l', ay: 't' });
        expect(at(1620, 880, 300, 200)).toEqual({ ax: 'r', ay: 'b' });
        expect(at(810, 440, 300, 200)).toEqual({ ax: 'c', ay: 'm' });
        expect(at(100, 700, 300, 200)).toEqual({ ax: 'l', ay: 'b' });
        expect(at(1500, 100, 300, 200)).toEqual({ ax: 'r', ay: 't' });
        // Tocando el borde gana el borde aunque el centro caiga en el tercio de en medio.
        expect(at(0, 880, 1200, 200)).toEqual({ ax: 'l', ay: 'b' });
    });

    it('a menos de un píxel del borde (o del centro) guarda 0 exacto', () => {
        const a = anchorFromRect({ left: 0.6, top: 1080 - 139 - 0.4, width: 300, height: 139 }, 1920, 1080);
        expect(a).toMatchObject({ ax: 'l', ay: 'b', ox: 0, oy: 0 });
        const c = anchorFromRect({ left: (1920 - 789) / 2 + 0.7, top: 6, width: 789, height: 30 }, 1920, 1080);
        expect(c).toMatchObject({ ax: 'c', ox: 0 });
    });

    it('ida y vuelta: colocar con lo guardado devuelve el mismo rectángulo', () => {
        for (const [vw, vh] of views)
            for (const [left, top, w, h] of [
                [10, 20, 300, 200],
                [vw - 320, vh - 150, 300, 140],
                [vw / 2 - 200, vh / 2 - 50, 400, 100],
                [vw * 0.4, 6, 500, 24],
                [vw * 0.8, vh * 0.5, 120, 300],
            ] as const) {
                const a = anchorFromRect({ left, top, width: w, height: h }, vw, vh);
                const c = cornerFromAnchor(a, w, h, vw, vh);
                expect(c.x, `${vw} ${left}`).toBeCloseTo(left, 6);
                expect(c.y, `${vh} ${top}`).toBeCloseTo(top, 6);
            }
    });

    it('si el elemento crece o encoge, el borde anclado no se mueve', () => {
        const right = anchorFromRect({ left: 1600, top: 900, width: 300, height: 160 }, 1920, 1080);
        for (const [w, h] of [
            [300, 160],
            [360, 220],
            [200, 90],
        ] as const) {
            const c = cornerFromAnchor(right, w, h, 1920, 1080);
            expect(c.x + w).toBeCloseTo(1900, 6);
            expect(c.y + h).toBeCloseTo(1060, 6);
        }
        const centre = anchorFromRect({ left: 760, top: 400, width: 400, height: 280 }, 1920, 1080);
        const c = cornerFromAnchor(centre, 600, 100, 1920, 1080);
        expect(c.x + 300).toBeCloseTo(960, 6);
        expect(c.y + 50).toBeCloseTo(540, 6);
    });

    it('al cambiar la resolución cada elemento sigue a su ancla, en proporción a la pantalla', () => {
        const a = anchorFromRect({ left: 1600, top: 30, width: 300, height: 200 }, 1920, 1080);
        const c = cornerFromAnchor(a, 600, 400, 3840, 2160);
        expect(3840 - (c.x + 600)).toBeCloseTo(40, 6); // 20 px de 1920 → 40 px de 3840
        expect(c.y).toBeCloseTo(60, 6);
    });

    it('lee posiciones de ancla, las antiguas y descarta lo roto', () => {
        expect(parseHudPos({ ax: 'r', ay: 'b', ox: 0.01, oy: 0 })).toEqual({ ax: 'r', ay: 'b', ox: 0.01, oy: 0 });
        expect(parseHudPos({ x: 10, y: 20, fx: 0.5, fy: 1 })).toEqual({ x: 10, y: 20, fx: 0.5, fy: 1 });
        expect(parseHudPos({ x: 10, y: 20 })).toEqual({ x: 10, y: 20 });
        expect(parseHudPos({ ax: 'x', ay: 'b', ox: 0, oy: 0 })).toBeNull();
        expect(parseHudPos({ ax: 'l', ay: 'b', ox: 'a', oy: 0 })).toBeNull();
        expect(parseHudPos('basura')).toBeNull();
        const st = normalizeProfiles({
            active: 'p1',
            profiles: [
                {
                    id: 'p1',
                    name: 'A',
                    positions: {
                        'hud-bar': { ax: 'c', ay: 'b', ox: 0, oy: 0 },
                        minimap: { x: 1, y: 2 },
                        'no-existe': { ax: 'l', ay: 't', ox: 0, oy: 0 },
                        chat: { ax: 'q' },
                    },
                    minimapSize: null,
                },
            ],
        });
        expect(st.profiles[0]!.positions).toEqual({
            'hud-bar': { ax: 'c', ay: 'b', ox: 0, oy: 0 },
            minimap: { x: 1, y: 2 },
        });
    });

    it('por defecto: barra abajo y centrada, coordenadas arriba, mascota abajo a la derecha dentro de la zona segura', () => {
        for (const [vw, vh] of views) {
            const d = defaultAnchors(vw, vh);
            expect(d['hud-bar']).toMatchObject({ ax: 'c', ay: 'b', ox: 0 });
            expect(d['world-info']).toMatchObject({ ax: 'c', ay: 't' });
            expect(d['hud-pet']).toMatchObject({ ax: 'r', ay: 'b' });
            const pet = cornerFromAnchor(d['hud-pet']!, 160, 40, vw, vh);
            const safeW = vw / vh > 1.85 ? vh * (16 / 9) : vw;
            expect(pet.x + 160, `${vw}x${vh}`).toBeLessThanOrEqual((vw + safeW) / 2);
        }
        // Los que van por la hoja de estilos (chat, minimapa, registro) no tienen ancla por defecto.
        expect(defaultAnchors(1920, 1080)['chat']).toBeUndefined();
        expect(defaultAnchors(1920, 1080)['minimap']).toBeUndefined();
    });
});

describe('MAPA-RUTA-02: el seguimiento por defecto no queda bajo el minimapa', () => {
    const c = { x: 1706, y: 234 };
    it('a 1920×1080 baja justo debajo; si no se pisan, se queda en su sitio', () => {
        expect(clearOf(c, 206, 124, { left: 1692, top: 52, width: 220, height: 249 }, 1080)).toEqual({ x: 1706, y: 307 });
        expect(clearOf(c, 206, 124, { left: 20, top: 52, width: 220, height: 249 }, 1080)).toEqual(c);
        expect(clearOf(c, 206, 124, { left: 1692, top: 8, width: 220, height: 160 }, 1080)).toEqual(c);
        // Minimapa oculto (sin tamaño): tampoco.
        expect(clearOf(c, 206, 124, { left: 0, top: 0, width: 0, height: 0 }, 1080)).toEqual(c);
    });
    it('si debajo no cabe, a la izquierda del minimapa', () => {
        expect(clearOf({ x: 1066, y: 130 }, 206, 124, { left: 972, top: 47, width: 300, height: 480 }, 600)).toEqual({ x: 760, y: 130 });
    });
    it('el sitio guardado por el jugador no se aparta de nada', () => {
        const src = readFileSync(new URL('../../src/ui/map/hudLayout.ts', import.meta.url), 'utf-8');
        expect(src).toContain("key === 'quest-tracker' && !this.profiles.active.positions[key]");
    });
});

describe('UI-EDIT-01: colocar nunca escribe; una sola fuente de verdad', () => {
    const src = readFileSync(new URL('../../src/ui/map/hudLayout.ts', import.meta.url), 'utf-8');
    /** Cuerpo de un método de la clase (hasta el siguiente método al mismo nivel). */
    const body = (name: string): string => {
        const start = src.search(new RegExp(`\\n    (?:private |readonly )?${name}\\(`));
        expect(start, name).toBeGreaterThan(0);
        const rest = src.slice(start + 1);
        const next = rest.slice(1).search(/\n    (?:private |readonly |get |static )?[a-zA-Z]+\(|\n    \/\*\*/);
        return rest.slice(0, next < 0 ? undefined : next + 1);
    };

    for (const m of ['place', 'placeAll', 'refresh', 'apply', 'applyBar', 'setEditing', 'lockChanged', 'positionOf']) {
        it(`${m}() solo lee: no guarda posiciones`, () => {
            const b = body(m);
            expect(b).not.toMatch(/setPosition\(|this\.save\(|setPositions\(|\.capture\(/);
        });
    }

    it('el candado solo cambia fijada/suelta: no mide ni guarda posiciones', () => {
        const pin = src.slice(src.indexOf('pin: tool('), src.indexOf('};', src.indexOf('pin: tool(')));
        expect(pin).toContain('this.setBar(this.profiles.active.barSplit === true');
        const setBar = body('setBar');
        // Solo al separar o unir se escriben las secciones.
        expect(setBar).toMatch(/if \(split && !this\.profiles\.active\.barSplit\)/);
        expect(setBar).toMatch(/if \(!split\)/);
    });

    it('WindowLayout ya no guarda ni mueve el HUD (sin keepBottom ni setPositions)', () => {
        expect(src).not.toMatch(/keepBottom|windows\.setPositions|windows\.capture|windows\.attach|onMoved/);
        const index = readFileSync(new URL('../../src/ui/menus/index.ts', import.meta.url), 'utf-8');
        expect(index).not.toMatch(/windows\.attach\(minimap/);
        expect(index).not.toMatch(/windows\.restore\((tracker|bar)\.el\)/);
        const worldHud = readFileSync(new URL('../../src/ui/menus/worldHud.ts', import.meta.url), 'utf-8');
        expect(worldHud).not.toMatch(/windows\.attach\([^)]*'combat-bar'/);
    });
});
