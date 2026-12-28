import { describe, expect, it } from 'vitest';
import { apartMap, inApart } from '../../src/ui/map/apartMaps';
import { dungeonFacts, mapEnemyMarkers } from '../../src/ui/map/mapFeedLogic';
import {
    compassWord,
    distanceText,
    iconScale,
    thingCard,
    thingsUnder,
    type MapThing,
} from '../../src/ui/map/mapThings';
import { ATLAS_ZOOM_MAX, NO_ZOOM, zoomAtlas, zoomedFit } from '../../src/ui/map/panamaMap';

const AT = { x: 0, y: 0 };
const texts = (under: MapThing[], extra = {}): string[] =>
    (thingCard(under, { player: AT, ...extra }) ?? []).map((l) => ('text' in l ? l.text : ''));

describe('MAPA-02 · tarjeta de los iconos del mapa', () => {
    it('elige lo más cercano al ratón y deja fuera lo que no toca', () => {
        const spot = (x: number, name: string) => ({ x, y: 0, r: 10, thing: { x, y: 0, kind: 'npc', name } });
        const under = thingsUnder([spot(9, 'Lejos'), spot(1, 'Cerca'), spot(40, 'Fuera')], AT);
        expect(under.map((t) => t.name)).toEqual(['Cerca', 'Lejos']);
        expect(texts(under)).toContain('También aquí: Lejos');
    });

    it('un personaje enseña su oficio, su misión, y a qué distancia está', () => {
        const t = texts([{ x: 0, y: 34, kind: 'npc', name: 'Ana', title: 'Herrera', marker: 'available' }]);
        expect(t).toEqual([
            'Ana',
            'Personaje · Herrera',
            'Acércate para hablar.',
            'Tiene una misión para ti.',
            'A 34 m al norte',
        ]);
    });

    it('un monstruo enseña su nivel; uno sin nombre, qué es', () => {
        expect(texts([{ x: 5, y: 0, kind: 'enemy', name: 'Sato', level: 4 }])[1]).toBe('Monstruo · nivel 4');
        expect(texts([{ x: 5, y: 0, kind: 'enemy' }])).toEqual(['Monstruo', 'A 5 m al este']);
    });

    it('la piedra dice si ya se puede viajar a ella, y el cofre abierto no invita a abrirlo', () => {
        expect(texts([{ x: 0, y: 0, kind: 'stone', known: true }])[1]).toContain('puedes viajar');
        expect(texts([{ x: 0, y: 0, kind: 'stone', known: false }])[1]).toContain('Aún no la conoces');
        expect(texts([{ x: 0, y: 0, kind: 'chest', opened: true }]).join()).not.toContain('Acércate');
    });

    it('sin nada debajo no hay tarjeta', () => expect(thingCard([], { player: AT })).toBeNull());

    it('zona, coordenadas y qué hace el clic', () => {
        const t = texts([{ x: 0, y: 0, kind: 'bank', name: 'Banco' }], {
            zone: { name: 'Villa', band: 'Segura' },
            coords: () => [3, -2],
            hint: 'Clic: caminar hasta aquí',
        });
        expect(t).toContain('Villa (Segura) · [3, -2]');
        expect(t.at(-1)).toBe('Clic: caminar hasta aquí');
    });

    it('los ocho rumbos', () => {
        expect(compassWord(AT, { x: 0, y: 1 })).toBe('norte');
        expect(compassWord(AT, { x: 1, y: 0 })).toBe('este');
        expect(compassWord(AT, { x: 0, y: -1 })).toBe('sur');
        expect(compassWord(AT, { x: -1, y: 1 })).toBe('noroeste');
        expect(distanceText(AT, { x: 1, y: 0 })).toBeNull();
    });
});

describe('MAPA-02 · datos y zoom', () => {
    it('la mazmorra cuenta niveles, pisos y su llave', () => {
        const d = {
            name: 'X',
            entrance: AT,
            floors: [
                { levelMin: 3, levelMax: 5 },
                { levelMin: 6, levelMax: 9 },
            ],
        };
        expect(dungeonFacts(d)).toEqual({ detail: 'Niveles 3–9 · 2 pisos' });
        expect(dungeonFacts({ ...d, key: { hint: 'La tiene Ana.' } }).note).toBe('Pide llave. La tiene Ana.');
    });

    it('el monstruo lleva nombre y nivel solo si se pasan los nombres', () => {
        const e = { dead: false, pos: { x: 1, y: 2 }, level: 4, state: 'idle', def: { id: 'sato' } };
        const colors = [{ maxDelta: 99, color: '#fff' }] as never;
        const [plain] = mapEnemyMarkers([e] as never, 1, colors);
        const [named] = mapEnemyMarkers([e] as never, 1, colors, { sato: { name: 'Sato' } });
        expect(plain).not.toHaveProperty('name');
        expect(named).toMatchObject({ name: 'Sato', level: 4 });
    });

    it('los iconos no se quedan en un punto al alejar ni tapan el mapa al acercar', () => {
        expect(iconScale(0.01)).toBe(0.85);
        expect(iconScale(1)).toBe(1);
        expect(iconScale(100)).toBe(1.5);
    });

    it('Panamá: acercar deja quieto el punto bajo el ratón, y nunca deja un hueco', () => {
        const f = { scale: 2, ox: 10, oy: 20 };
        const p = { x: 300, y: 200 };
        const z = zoomAtlas(NO_ZOOM, p, 2, 800, 600);
        const before = (p.x - f.ox) / f.scale;
        const g = zoomedFit(f, z);
        expect((p.x - g.ox) / g.scale).toBeCloseTo(before);
        expect(zoomAtlas(z, p, 0.01, 800, 600)).toEqual({ k: 1, x: 0, y: 0 });
        expect(zoomAtlas(z, p, 100, 800, 600).k).toBe(ATLAS_ZOOM_MAX);
    });

    it('la barriada y la Navidad tienen su propio mapa, con su piedra dentro', () => {
        expect(apartMap(null)).toBeNull();
        expect(apartMap('Casa de alguien')).toBeNull();
        const m = apartMap('Praderas del Norte')!;
        expect(inApart(m, m.stone())).toBe(true);
    });
});
