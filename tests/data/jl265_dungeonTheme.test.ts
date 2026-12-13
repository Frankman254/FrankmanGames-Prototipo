// JL-265 (OMP-POL-02b): tema por profundidad en la cripta.
// Verifica que los temas nuevos cargan floorTex/wallTex, que los temas
// antiguos usan el default y que los pisos profundos eligen el tema
// según el nivel del enemigo.
import { describe, it, expect } from 'vitest';
import { loadDungeon } from '../../src/data/dungeonSchema';
import { loadGameData } from '../../src/data';

describe('JL-265: tema por profundidad en la cripta', () => {
    const data = loadGameData();
    const def = loadDungeon(data);

    it('conserva los 6 temas antiguos (los 4 que salen del ciclo quedan como alias)', () => {
        const ids = Object.keys(def.themes);
        for (const id of ['losa', 'osario', 'musgo', 'raices', 'humedo', 'oro']) expect(ids).toContain(id);
    });

    describe('temas originales sin textura', () => {
        it('losa no define floorTex ni wallTex', () => {
            expect(def.themes.losa!.floorTex).toBeUndefined();
            expect(def.themes.losa!.wallTex).toBeUndefined();
        });

        it('osario no define floorTex ni wallTex', () => {
            expect(def.themes.osario!.floorTex).toBeUndefined();
            expect(def.themes.osario!.wallTex).toBeUndefined();
        });

        it('musgo no define floorTex ni wallTex', () => {
            expect(def.themes.musgo!.floorTex).toBeUndefined();
            expect(def.themes.musgo!.wallTex).toBeUndefined();
        });
    });

    describe('temas nuevos con textura', () => {
        it('raices tiene floorTex y wallTex', () => {
            expect(def.themes.raices!.floorTex).toBe('baldosa_raices');
            expect(def.themes.raices!.wallTex).toBe('muro_raices');
        });

        it('humedo tiene floorTex y wallTex', () => {
            expect(def.themes.humedo!.floorTex).toBe('baldosa_humedo');
            expect(def.themes.humedo!.wallTex).toBe('muro_humedo');
        });

        it('oro tiene floorTex y wallTex', () => {
            expect(def.themes.oro!.floorTex).toBe('baldosa_oro');
            expect(def.themes.oro!.wallTex).toBe('muro_oro');
        });
    });

    describe('pisos manuales conservan su tema', () => {
        it('piso 0 (índice 0) usa losa', () => {
            expect(def.floors[0]?.theme).toBe('losa');
        });

        it('los 5 pisos manuales existen', () => {
            expect(def.floors.length).toBeGreaterThanOrEqual(5);
        });
    });

    // DUN-TEMA-01 (creador, 2026-12-09) sustituye el tema por nivel: el piso n usa el tema
    // (n − 1) mod 10 del ciclo y cada diez pisos vuelve a empezar.
    describe('ciclo de diez temas (DUN-TEMA-01)', () => {
        const ciclo = ['losa', 'osario', 'casona', 'bodega', 'bosque', 'mina', 'tunel', 'pantano', 'huaca', 'lava'];

        it('el ciclo tiene los diez temas en orden y cada uno su kit', () => {
            expect(def.themeCycle).toEqual(ciclo);
            for (const id of ciclo) expect(def.themes[id]!.kit).toBe(`mazmorra_${id}`);
        });

        it('pisos 1, 10, 11, 20 y 21', () => {
            expect(def.floors[0]!.theme).toBe('losa');
            expect(def.floors[9]!.theme).toBe('lava');
            expect(def.floors[10]!.theme).toBe('losa');
            expect(def.floors[19]!.theme).toBe('lava');
            expect(def.floors[20]!.theme).toBe('losa');
        });

        it('todos los pisos siguen el ciclo', () => {
            def.floors.forEach((f, i) => expect(f.theme).toBe(ciclo[i % 10]));
        });

        it('los monstruos siguen por tramo de nivel, no por tema', () => {
            const a = def.floors[10]!;
            const b = def.floors[60]!;
            expect(a.theme).toBe(b.theme);
            expect(a.spawns).not.toEqual(b.spawns);
        });
    });

    describe('tintes de los temas nuevos', () => {
        it('raices tiene tinte gris tibia', () => {
            const th = def.themes.raices!;
            expect(th.floor[0]).toBeCloseTo(0.34);
            expect(th.floor[1]).toBeCloseTo(0.33);
            expect(th.floor[2]).toBeCloseTo(0.32);
        });

        it('humedo tiene tinte verdín de musgo', () => {
            const th = def.themes.humedo!;
            expect(th.floor[0]).toBeCloseTo(0.24);
            expect(th.floor[1]).toBeCloseTo(0.29);
            expect(th.floor[2]).toBeCloseTo(0.28);
        });

        it('oro tiene tinte ocre cálido', () => {
            const th = def.themes.oro!;
            expect(th.floor[0]).toBeCloseTo(0.42);
            expect(th.floor[1]).toBeCloseTo(0.34);
            expect(th.floor[2]).toBeCloseTo(0.20);
        });
    });
});
