// UI-PUL-04 (creador, 2026-12-07): chat dentro de la pantalla, FPS solo en desarrollo, sin filas
// vacías en la barra, nombres del mapa sin pisarse y minimapa con relieve, costa y senderos.
import { describe, it, expect } from 'vitest';
import { placeOnScreen } from '../../src/ui/map/hudAnchor';
import { DEFAULT_OPTIONS, loadOptions, MemoryStore, saveOptions } from '../../src/ui/menus/saveStore';
import { unusedHotbarRows } from '../../src/ui/menus/hotbarRows';
import { layoutLabels } from '../../src/ui/map/mapDraw';
import { reliefNeedsUpdate, reliefTile } from '../../src/ui/map/minimapRelief';

const NONE = { w: 0, h: 0 };

describe('UI-PUL-04 · chat siempre dentro de la pantalla', () => {
    const sizes: [number, number][] = [
        [1280, 720],
        [1920, 1080],
        [2560, 1440],
    ];
    it('la fila de escribir del recorrido (acababa en y=1088 a 1920×1080) queda dentro', () => {
        // Chat de ~240×184 px en (27, 904): sobresalía 8 px.
        const q = placeOnScreen({ x: 27, y: 904 }, 240, 184, 1920, 1080, NONE);
        expect(q.y + 184).toBeLessThanOrEqual(1080);
        expect(q.x).toBe(27);
    });
    for (const [vw, vh] of sizes)
        it(`cualquier sitio a ${vw}×${vh} acaba entero dentro`, () => {
            for (const c of [
                { x: -50, y: -50 },
                { x: vw - 10, y: vh - 10 },
                { x: 30, y: vh + 200 },
                { x: vw * 0.4, y: vh * 0.98 },
            ]) {
                const q = placeOnScreen(c, 360, 230, vw, vh, { w: 200, h: 48 });
                expect(q.x).toBeGreaterThanOrEqual(0);
                expect(q.y).toBeGreaterThanOrEqual(0);
                expect(q.x + 360).toBeLessThanOrEqual(vw);
                expect(q.y + 230).toBeLessThanOrEqual(vh);
            }
        });
    it('lo que ya cabe no se mueve', () => {
        expect(placeOnScreen({ x: 28, y: 700 }, 340, 170, 1920, 1080, NONE)).toEqual({ x: 28, y: 700 });
    });
    it('sigue esquivando el hueco del menú del sistema', () => {
        const q = placeOnScreen({ x: 1800, y: 0 }, 100, 100, 1920, 1080, { w: 200, h: 48 });
        expect(q.y).toBeGreaterThanOrEqual(48);
    });
});

describe('UI-PUL-04 · contador de FPS solo con la opción de desarrollo', () => {
    it('por defecto está apagado', () => {
        expect(DEFAULT_OPTIONS.devInfo).toBe('off');
    });
    it('las opciones antiguas con el contador simple pasan a apagado', () => {
        const mem = new MemoryStore();
        mem.setItem('frankmangames.options', JSON.stringify({ ...DEFAULT_OPTIONS, devInfo: 'simple', optionsRev: 2 }));
        expect(loadOptions(mem).devInfo).toBe('off');
    });
    it('quien eligió el modo completo de desarrollo lo conserva', () => {
        const mem = new MemoryStore();
        mem.setItem('frankmangames.options', JSON.stringify({ ...DEFAULT_OPTIONS, devInfo: 'full', optionsRev: 2 }));
        expect(loadOptions(mem).devInfo).toBe('full');
    });
    it('elegir «simple» tras la migración se respeta', () => {
        const mem = new MemoryStore();
        saveOptions(mem, { ...DEFAULT_OPTIONS, devInfo: 'simple' });
        expect(loadOptions(mem).devInfo).toBe('simple');
    });
});

describe('UI-PUL-04 · barra de hechizos sin filas vacías', () => {
    it('nivel 1: solo la primera fila con hechizos, la segunda y tercera vacías se esconden', () => {
        const ids = ['golpe', 'chispa', null, null, null, null, null, null, null, null, null, null, ...Array(12).fill(null), ...Array(12).fill(null)];
        expect(unusedHotbarRows(ids, 12)).toEqual([false, true, true]);
    });
    it('una fila vacía entre dos usadas se queda (el jugador la dejó así)', () => {
        const ids = ['a', ...Array(11).fill(null), ...Array(12).fill(null), 'b', ...Array(11).fill(null)];
        expect(unusedHotbarRows(ids, 12)).toEqual([false, false, false]);
    });
    it('la primera fila nunca se esconde aunque esté vacía', () => {
        expect(unusedHotbarRows(Array(24).fill(null), 12)).toEqual([false, true]);
    });
});

describe('UI-PUL-04 · nombres del mapa sin pisarse', () => {
    const box = (l: { x: number; y: number; w: number; h: number }) => ({
        l: l.x - l.w / 2,
        r: l.x + l.w / 2,
        t: l.y - l.h / 2,
        b: l.y + l.h / 2,
    });
    const overlap = (a: ReturnType<typeof box>, b: ReturnType<typeof box>) =>
        a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
    it('«Muelle de Iguanera» y «Piedra Pintada de Iguanera» ya no se tapan', () => {
        const labels = [
            { text: 'Piedra Pintada de Iguanera', x: 400, y: 300, w: 190, h: 15 },
            { text: 'Muelle de Iguanera', x: 410, y: 304, w: 130, h: 15 },
            { text: 'Zona segura', x: 395, y: 296, w: 90, h: 13 },
        ];
        const out = layoutLabels(labels);
        expect(out.map((l) => l.text)).toContain('Muelle de Iguanera');
        for (let i = 0; i < out.length; i++)
            for (let j = i + 1; j < out.length; j++) expect(overlap(box(out[i]!), box(out[j]!))).toBe(false);
    });
    it('el de más prioridad (el primero) no se mueve', () => {
        const out = layoutLabels([
            { x: 100, y: 100, w: 80, h: 14 },
            { x: 100, y: 100, w: 80, h: 14 },
        ]);
        expect(out[0]).toMatchObject({ x: 100, y: 100 });
        expect(out[1]!.y).not.toBe(100);
    });
    it('REVISION-07: el nombre de un icono no se aleja de él ni tapa a otro; el de una zona busca hueco', () => {
        const icons = [
            { x: 100, y: 100, half: 18 },
            { x: 100, y: 130, half: 18 },
        ];
        // Pegado al primer icono: abajo está el otro icono, así que se calla.
        expect(layoutLabels([{ x: 100, y: 128, w: 80, h: 14, near: true }], 2, 4, icons)).toEqual([]);
        // La zona se aparta de los dos iconos.
        const [zone] = layoutLabels([{ x: 100, y: 100, w: 80, h: 32 }], 2, 4, icons);
        expect(zone!.y + 16 <= 82 || zone!.y - 16 >= 148).toBe(true);
        // Sin hueco libre, el nombre de la zona sale igual en su sitio.
        const wall = Array.from({ length: 30 }, (_, i) => ({ x: 100, y: i * 20 - 200, half: 18 }));
        expect(layoutLabels([{ x: 100, y: 100, w: 80, h: 32 }], 2, 4, wall)[0]!.y).toBe(100);
    });
});

describe('UI-PUL-04 · relieve del minimapa', () => {
    it('lo llano no se sombrea y una ladera sí', () => {
        const flat = reliefTile(() => 5, 0, 0, 16, 2);
        expect(flat.rgba.every((v) => v === 0)).toBe(true);
        // Sube hacia el este: la ladera mira al oeste (la luz viene del noroeste) → se aclara.
        const west = reliefTile((x) => x * 0.5, 0, 0, 16, 2);
        const a = west.rgba[(8 * 16 + 8) * 4 + 3]!;
        expect(a).toBeGreaterThan(0);
        expect(west.rgba[(8 * 16 + 8) * 4]).toBe(255);
        // Sube hacia el oeste: ladera de sombra → oscura.
        const east = reliefTile((x) => -x * 0.5, 0, 0, 16, 2);
        expect(east.rgba[(8 * 16 + 8) * 4]).toBe(0);
        expect(east.rgba[(8 * 16 + 8) * 4 + 3]!).toBeGreaterThan(0);
    });
    it('la parcela (que ya trae su relieve) queda sin sombrear', () => {
        const t = reliefTile((x) => x * 0.5, 0, 0, 16, 2, { x0: -100, z0: -100, x1: 100, z1: 100 });
        expect(t.rgba.every((v) => v === 0)).toBe(true);
    });
    it('se rehace solo al alejarse un cuarto del lado', () => {
        const t = reliefTile(() => 0, 100, 100, 192, 2);
        expect(reliefNeedsUpdate(null, 0, 0)).toBe(true);
        expect(reliefNeedsUpdate(t, 110, 90)).toBe(false);
        expect(reliefNeedsUpdate(t, 100 + 120, 100)).toBe(true);
    });
});
