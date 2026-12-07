import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { avoidCorner } from '../../src/ui/menus/windowDrag';

// UI-PUL-01 (creador, 2026-12-07): «el menu superior derecho tapa la ventana del mapa y eso no
// deberia pasar … unos 3 maximo y desplegado se agregan mas».
describe('UI-PUL-01: ninguna ventana queda debajo del menú del sistema', () => {
    const box = { w: 130, h: 48 };

    it('una ventana que no pisa la esquina no se mueve', () => {
        expect(avoidCorner({ x: 100, y: 10 }, 400, 300, 1920, 1080, box)).toEqual({ x: 100, y: 10 });
        expect(avoidCorner({ x: 1600, y: 60 }, 300, 300, 1920, 1080, box)).toEqual({ x: 1600, y: 60 });
    });

    it('el mapa centrado a 720p que pisa el menú se aparta', () => {
        // 1100×696 centrado en 1280×720 → esquina (90, 12): pisaba los botones. No cabe bajando,
        // así que se corre a la izquierda hasta dejar libre el menú (1280 − 130 − 1100 = 50).
        expect(avoidCorner({ x: 90, y: 12 }, 1100, 696, 1280, 720, box)).toEqual({ x: 50, y: 12 });
        // Cabe bajando si la ventana es un poco más baja.
        expect(avoidCorner({ x: 90, y: 12 }, 1100, 640, 1280, 720, box)).toEqual({ x: 90, y: 48 });
    });

    it('si no cabe bajando, se aparta a la izquierda del menú', () => {
        expect(avoidCorner({ x: 1500, y: 0 }, 300, 1060, 1920, 1080, box)).toEqual({ x: 1490, y: 0 });
    });

    it('sin hueco reservado no cambia nada', () => {
        expect(avoidCorner({ x: 1800, y: 0 }, 300, 300, 1920, 1080, { w: 0, h: 0 })).toEqual({ x: 1800, y: 0 });
    });

    it('a la vista hay tres botones y el resto va en el desplegable', () => {
        const src = readFileSync('src/ui/menus/index.ts', 'utf8');
        const row = src.slice(src.indexOf("'div.sys-row'"), src.indexOf('sysMoreList,\n    );'));
        expect(row.match(/sysButton\(/g)?.length ?? 0).toBe(2);
        expect(row).toContain('sysMoreBtn');
        const more = src.slice(src.indexOf("'div.sys-more'"), src.indexOf('const sysMoreBtn'));
        expect(more.match(/sysItem\(/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
    });
});
