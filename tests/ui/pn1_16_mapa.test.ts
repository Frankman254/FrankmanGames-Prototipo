// PN1-16: mapa grande (tecla M). Separación de iconos al pasar el ratón, límites de zona que
// siguen la costa y el relieve, signos «!»/«?» dibujados y pantalla completa.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
    clusterPoints,
    easeOffsets,
    spreadOptionsFor,
    spreadTargets,
    thinPoints,
    type SpreadPoint,
} from '../../src/ui/map/mapSpread';
import { WORLD_MAP_ICON } from '../../src/ui/map/worldMap';
import { areaDepth, buildZoneShapes, chaikin, contour, zoneShapeAt } from '../../src/ui/map/zoneShapes';
import type { MapZone } from '../../src/ui/map/mapState';
import { FogOfWar } from '../../src/ui/map/mapLogic';

const src = (p: string): string => readFileSync(new URL(`../../src/${p}`, import.meta.url), 'utf8');

describe('PN1-16 · separación de iconos', () => {
    const pile: SpreadPoint[] = [
        { id: 'npc:b', x: 100, y: 100 },
        { id: 'npc:a', x: 100, y: 100 },
        { id: 'stone:z', x: 104, y: 101 },
        { id: 'flag:lejos', x: 300, y: 300 },
    ];

    it('agrupa los iconos en el mismo sitio o muy cerca, y deja aparte los lejanos', () => {
        const groups = clusterPoints(pile, 14).map((g) => g.map((i) => pile[i]!.id).sort());
        expect(groups).toContainEqual(['npc:a', 'npc:b', 'stone:z']);
        expect(groups).toContainEqual(['flag:lejos']);
    });

    it('sin el ratón encima nadie se mueve', () => {
        for (const o of spreadTargets(pile, null).values()) expect(o).toEqual({ x: 0, y: 0 });
        for (const o of spreadTargets(pile, { x: 200, y: 200 }).values()) expect(o).toEqual({ x: 0, y: 0 });
    });

    it('con el ratón encima, el montón se abre en corro y ningún icono queda encima de otro', () => {
        const t = spreadTargets(pile, { x: 101, y: 100 });
        const placed = pile.slice(0, 3).map((p) => ({ x: p.x + t.get(p.id)!.x, y: p.y + t.get(p.id)!.y }));
        for (let i = 0; i < placed.length; i++)
            for (let j = i + 1; j < placed.length; j++)
                expect(Math.hypot(placed[i]!.x - placed[j]!.x, placed[i]!.y - placed[j]!.y)).toBeGreaterThan(28);
        // El icono lejano no se toca.
        expect(t.get('flag:lejos')).toEqual({ x: 0, y: 0 });
        // Orden estable (por id): el primero, arriba.
        const a = pile[1]!;
        const ta = t.get('npc:a')!;
        expect(a.y + ta.y).toBeLessThan(100);
    });

    it('con el icono del mapa grande, dos iconos que se pisan forman montón y dos que no se tocan, no', () => {
        expect(WORLD_MAP_ICON).toBeGreaterThan(9);
        const o = spreadOptionsFor(WORLD_MAP_ICON);
        // Personaje junto a la lancha, a 15 px (se pisan): se abren; a 40 px (no se tocan): quietos.
        const pisan: SpreadPoint[] = [
            { id: 'npc:nina', x: 618, y: 488 },
            { id: 'lm:lancha', x: 606, y: 497 },
        ];
        const t = spreadTargets(pisan, { x: 612, y: 492 }, o);
        const d = Math.hypot(
            618 + t.get('npc:nina')!.x - (606 + t.get('lm:lancha')!.x),
            488 + t.get('npc:nina')!.y - (497 + t.get('lm:lancha')!.y),
        );
        expect(d).toBeGreaterThanOrEqual(2 * WORLD_MAP_ICON);
        const lejos: SpreadPoint[] = [
            { id: 'a', x: 0, y: 0 },
            { id: 'b', x: 40, y: 0 },
        ];
        expect(clusterPoints(lejos, o.near)).toHaveLength(2);
    });

    it('un icono solo no se aparta aunque el ratón lo toque', () => {
        const t = spreadTargets(pile, { x: 300, y: 300 });
        expect(t.get('flag:lejos')).toEqual({ x: 0, y: 0 });
    });

    it('la animación es suave: se acerca poco a poco y al quitar el ratón vuelve a su sitio', () => {
        const open = spreadTargets(pile, { x: 101, y: 100 });
        let cur = new Map<string, { x: number; y: number }>();
        const first = easeOffsets(cur, open, 1 / 60);
        expect(first.moving).toBe(true);
        const d0 = Math.hypot(open.get('npc:a')!.x, open.get('npc:a')!.y);
        const d1 = Math.hypot(first.offsets.get('npc:a')!.x, first.offsets.get('npc:a')!.y);
        expect(d1).toBeGreaterThan(0);
        expect(d1).toBeLessThan(d0 * 0.5);
        cur = first.offsets;
        for (let i = 0; i < 120; i++) cur = easeOffsets(cur, open, 1 / 60).offsets;
        expect(cur.get('npc:a')).toEqual(open.get('npc:a'));
        // Ratón fuera: vuelven a 0.
        const back = spreadTargets(pile, null);
        let moving = true;
        for (let i = 0; i < 120 && moving; i++) ({ offsets: cur, moving } = easeOffsets(cur, back, 1 / 60));
        expect(moving).toBe(false);
        for (const o of cur.values()) expect(o).toEqual({ x: 0, y: 0 });
    });
});

describe('PN1-16 · límites de zona', () => {
    const circle = (id: string, x: number, y: number, radius: number): MapZone => ({
        id,
        name: id,
        band: '',
        safe: false,
        areas: [{ type: 'circle', x, y, radius }],
    });

    it('distancia con signo a círculos y rectángulos', () => {
        expect(areaDepth({ type: 'circle', x: 0, y: 0, radius: 10 }, 3, 4)).toBeCloseTo(5);
        expect(areaDepth({ type: 'rect', x0: 0, y0: 0, x1: 10, y1: 20 }, 2, 10)).toBe(2);
        expect(areaDepth({ type: 'rect', x0: 0, y0: 0, x1: 10, y1: 20 }, 13, 24)).toBeCloseTo(-5);
    });

    it('el mar no es de ninguna zona: el contorno se pega a la costa', () => {
        // Costa recta en x = 20: a la derecha, mar.
        const s = buildZoneShapes([circle('z', 0, 0, 60)], { relief: () => 0, land: (x) => x < 20 });
        for (let j = 0; j < s.ny; j++)
            for (let i = 0; i < s.nx; i++) {
                const x = s.x0 + (i + 0.5) * s.cell;
                if (x >= 20) expect(s.owner[j * s.nx + i]).toBe(-1);
            }
        expect(zoneShapeAt(s, 0, 0)?.id).toBe('z');
        expect(zoneShapeAt(s, 40, 0)).toBeNull();
        // La etiqueta cae en tierra de la zona.
        expect(s.shapes[0]!.label!.x).toBeLessThan(20);
    });

    it('el borde sigue el relieve: una loma junto al borde queda fuera y un llano se queda dentro', () => {
        // Zona en un llano a 0 m; al este del borde, una loma de 12 m.
        const relief = (x: number): number => (x > 40 ? 12 : 0);
        const flat = buildZoneShapes([circle('z', 0, 0, 50)], { relief: () => 0, land: () => true });
        const hill = buildZoneShapes([circle('z', 0, 0, 50)], { relief, land: () => true });
        // En el llano, la franja se queda dentro más allá del círculo (al oeste, mismo relieve).
        expect(zoneShapeAt(flat, -56, 0)?.id).toBe('z');
        expect(zoneShapeAt(hill, -56, 0)?.id).toBe('z');
        // Al este, la loma (dentro del círculo geométrico) queda fuera.
        expect(zoneShapeAt(flat, 46, 0)?.id).toBe('z');
        expect(zoneShapeAt(hill, 46, 0)).toBeNull();
    });

    it('si dos zonas se pisan, gana la pequeña (el pueblo dentro de la comarca)', () => {
        const s = buildZoneShapes([circle('comarca', 0, 0, 200), circle('pueblo', 0, 0, 30)], {
            relief: () => 0,
            land: () => true,
        });
        expect(zoneShapeAt(s, 0, 0)?.id).toBe('pueblo');
        expect(zoneShapeAt(s, 100, 0)?.id).toBe('comarca');
        // La comarca rodea al pueblo: tiene contorno exterior y el hueco.
        expect(s.shapes.find((z) => z.id === 'comarca')!.lines.length).toBeGreaterThanOrEqual(2);
    });

    it('el contorno de un bloque es una línea cerrada y el suavizado conserva el cierre', () => {
        const nx = 6;
        const ny = 6;
        const owner = new Int16Array(nx * ny).fill(-1);
        for (let j = 2; j < 4; j++) for (let i = 2; i < 4; i++) owner[j * nx + i] = 0;
        const lines = contour(owner, nx, ny, 0);
        expect(lines).toHaveLength(1);
        const l = lines[0]!;
        expect([l[0], l[1]]).toEqual([l[l.length - 2], l[l.length - 1]]);
        const sm = chaikin(l, 2);
        expect([sm[0], sm[1]]).toEqual([sm[sm.length - 2], sm[sm.length - 1]]);
        // Todos los puntos quedan entre los centros de las celdas propias y sus vecinas.
        for (let i = 0; i < sm.length; i += 2) {
            expect(sm[i]).toBeGreaterThanOrEqual(1.5);
            expect(sm[i]).toBeLessThanOrEqual(3.5);
        }
    });
});

describe('PN1-16 · niebla y PNJ fuera de la parcela', () => {
    it('fuera de la rejilla de niebla (sin niebla pintada) los PNJ se ven; dentro, solo lo descubierto', () => {
        const fog = new FogOfWar(256, 256, 4);
        expect(fog.sees(617, 233)).toBe(true);
        expect(fog.sees(-40, 10)).toBe(true);
        expect(fog.sees(100, 100)).toBe(false);
        fog.reveal(100, 100, 10);
        expect(fog.sees(100, 100)).toBe(true);
    });

    it('el mapa grande y el minimapa usan esa regla', () => {
        const wm = readFileSync('src/ui/map/worldMap.ts', 'utf8');
        const mm = readFileSync('src/ui/map/minimap.ts', 'utf8');
        expect(wm).toContain('st.fog.sees(p.x, p.y)');
        expect(mm).toContain('st.fog.sees(p.x, p.y)');
    });
});

describe('PN1-16 · cableado del mapa', () => {
    const wm = src('ui/map/worldMap.ts');
    const draw = src('ui/map/mapDraw.ts');
    const feed = src('ui/map/mapFeed.ts');

    it('el mapa se abre a pantalla completa y no se arrastra', () => {
        expect(wm).toMatch(/windows\.detach\(this\.el\)/);
        expect(wm).toContain("this.el.classList.add('win-fixed')");
        expect(wm).not.toMatch(/windows\.center\(this\.el\)/);
        expect(src('ui/styles/map.css')).toMatch(/\.panel\.panel-worldmap[^{]*\{[^}]*inset:\s*0/);
    });

    it('lleva relieve, marco y escala como el minimapa', () => {
        expect(wm).toMatch(/reliefTile\(/);
        expect(wm).toMatch(/drawVignette\(/);
        expect(wm).toMatch(/drawScaleBar\(/);
        expect(wm).toMatch(/drawBackdrop\(ctx, w\.backdrop\(\), ppm, w\.depth, true\)/);
    });

    it('separa los iconos con spreadTargets/easeOffsets y dibuja zonas con buildZoneShapes', () => {
        expect(wm).toMatch(/spreadTargets\(/);
        expect(wm).toMatch(/easeOffsets\(/);
        expect(wm).toMatch(/zoneShapes\?\.\(\)/);
        expect(feed).toMatch(/buildZoneShapes\(/);
    });

    it('«!», «?» y «?» apagado salen de questLog.markerState y se dibujan sin letras de fuente', () => {
        expect(feed).toMatch(/questLog\??\.markerState\(/);
        expect(draw).toMatch(/drawQuestMarker\(/);
        const fn = draw.slice(draw.indexOf('export function drawQuestMark('));
        expect(fn.slice(0, fn.indexOf('\n}'))).not.toMatch(/fillText|strokeText/);
    });
});

describe('MAPA-04: huellas que se pisan en el minimapa', () => {
    it('junta las que se tapan, cuenta cuántas son y deja sueltas las demás', () => {
        const r = thinPoints(
            [
                { x: 0, y: 0 },
                { x: 5, y: 0 },
                { x: 40, y: 0 },
                { x: 0, y: 6 },
            ],
            10,
        );
        expect(r).toEqual([
            { at: { x: 0, y: 0 }, count: 3 },
            { at: { x: 40, y: 0 }, count: 1 },
        ]);
    });

    it('no pierde a nadie: la suma de los corros es el total', () => {
        const pts = Array.from({ length: 60 }, (_, i) => ({ x: (i * 37) % 100, y: (i * 53) % 100 }));
        expect(thinPoints(pts, 14).reduce((n, k) => n + k.count, 0)).toBe(60);
    });
});
