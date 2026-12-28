// NAV-PUL-01: suelo, empedrado, bosque, cerca, decorado y luces del mapa de Navidad.
import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { NavGrid } from '../../src/sim/navGrid';
import {
    NAVIDAD,
    guirnaldaEscala,
    navidadAltura,
    navidadCosta,
    navidadArboles,
    navidadBombillos,
    navidadBounds,
    navidadGuirnaldasPaseo,
    navidadInicio,
    navidadLosas,
    navidadLuces,
    navidadMatas,
    navidadPisado,
    navidadSolids,
} from '../../src/world/navidad';

const o = NAVIDAD.origen;

function nodos(glb: string): Set<string> {
    const b = readFileSync(`assets/models/${glb}.glb`);
    const json = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as {
        nodes: Array<{ name?: string }>;
    };
    return new Set(json.nodes.map((n) => n.name ?? ''));
}

describe('NAV-PUL-01 mapa de Navidad', () => {
    it('cada pieza prestada es un nodo real de su archivo', () => {
        for (const d of NAVIDAD.decorado) expect(nodos(d.glb).has(d.modelo), `${d.glb}/${d.modelo}`).toBe(true);
        expect(nodos('utileria').has('prop_fogata')).toBe(true);
        expect(nodos('caminos_rurales').has('camino_cerca_4m')).toBe(true);
        const flora = nodos('flora_rebanada');
        for (const n of [
            'pasto_seco_a',
            'pasto_seco_b',
            'pasto_mata_c',
            'flores_rojas_a',
            'heliconia_a',
            'matorral_verde_a',
        ])
            expect(flora.has(n), n).toBe(true);
    });

    it('la cerca cierra el mapa y desde la llegada se alcanzan plaza, nacimiento, fogatas y puestos', () => {
        const b = navidadBounds();
        const g = new NavGrid(b.x1 - b.x0, b.y1 - b.y0, 0.5, b.x0, b.y0);
        for (const s of navidadSolids()) g.stamp(s, 0.5);
        const libre = (x: number, y: number): boolean => {
            const c = g.cellOf({ x, y });
            return g.walkableCell(c.cx, c.cy);
        };
        const i0 = navidadInicio();
        const vistos = new Set<string>();
        const cola: Array<[number, number]> = [[i0.x, i0.y]];
        while (cola.length) {
            const [x, y] = cola.pop()!;
            const k = `${x},${y}`;
            if (vistos.has(k) || x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1 || !libre(x, y)) continue;
            vistos.add(k);
            cola.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
        }
        const cerca = (x: number, y: number, r: number): boolean =>
            [...vistos].some((k) => {
                const [a, c] = k.split(',').map(Number) as [number, number];
                return Math.hypot(a - x, c - y) <= r;
            });
        const metas = [
            { x: NAVIDAD.plaza.x, y: NAVIDAD.plaza.y + 8 },
            { x: NAVIDAD.nacimiento.x, y: NAVIDAD.nacimiento.y },
            ...NAVIDAD.fogatas,
            ...NAVIDAD.decorado,
        ];
        for (const m of metas) expect(cerca(o.x + m.x, o.y + m.y, 5.5), `${m.x},${m.y}`).toBe(true);
        // Nadie llega al borde: siempre queda la cerca por medio.
        const m = NAVIDAD.cerca.margen;
        for (const k of vistos) {
            const [x, y] = k.split(',').map(Number) as [number, number];
            expect(x > b.x0 + m && x < b.x1 - m && y > b.y0 + m && y < b.y1 - m, k).toBe(true);
        }
    });

    // ISLA-NAV-01 (creador, 2026-12-28): ahora es una isla; en vez de lomas, la cierra el mar.
    it('se camina en llano y el mar cierra la isla', () => {
        const b = navidadBounds();
        for (let x = b.x0; x <= b.x1; x += 10)
            for (let y = b.y0; y <= b.y1; y += 10)
                if (navidadCosta(x, y) <= 0) expect(navidadAltura(x, y)).toBe(0);
                else if (navidadCosta(x, y) > 3 && x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1)
                    expect(
                        navidadSolids().some((s) => Math.abs(x - s.x) <= s.w / 2 && Math.abs(y - s.y) <= s.d / 2),
                    ).toBe(true);
        expect(navidadAltura(b.x0 - 5, b.y0 + 50)).toBeLessThan(-1);
    });

    it('el centro de la plaza es tierra pisada y el campo es nieve', () => {
        expect(navidadPisado(o.x + NAVIDAD.plaza.x, o.y + NAVIDAD.plaza.y + 10)).toBeGreaterThan(0.7);
        expect(navidadPisado(o.x + 180, o.y + 240)).toBe(0);
    });

    it('bosque, matas y losas salen siempre iguales, y las matas no crecen en el camino', () => {
        expect(navidadArboles()).toEqual(navidadArboles());
        expect(navidadLosas()).toEqual(navidadLosas());
        expect(navidadArboles().length).toBeLessThan(1000);
        for (const m of navidadMatas()) expect(navidadPisado(m.x, m.y), `${m.tipo} ${m.x},${m.y}`).toBeLessThan(0.5);
        for (const l of navidadLosas())
            expect(Math.hypot(l.x - o.x - NAVIDAD.arbol.x, l.y - o.y - NAVIDAD.arbol.y)).toBeGreaterThan(5);
    });

    it('las guirnaldas del paseo no estiran la tela y los bombillos van a la altura de la cuerda', () => {
        for (const g of navidadGuirnaldasPaseo()) {
            expect(guirnaldaEscala(g)).toBeGreaterThan(0.6);
            expect(guirnaldaEscala(g)).toBeLessThan(1.7);
        }
        for (const b of navidadBombillos()) {
            expect(b.y).toBeGreaterThan(2.3);
            expect(b.y).toBeLessThan(3.2);
        }
    });

    it('hay luz en faroles, fogatas, nacimiento y árbol', () => {
        const luces = navidadLuces();
        expect(luces.length).toBeGreaterThanOrEqual(24);
        for (const f of NAVIDAD.fogatas)
            expect(luces.some((l) => Math.hypot(l.x - o.x - f.x, l.z - o.y - f.y) < 0.1)).toBe(true);
    });
});
