// MARCHA-02 (creador, 2026-12-29): a más velocidad, más inclinación, por franjas.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseAssets } from '../../src/data/worldSchema';
import { GRIP_POSES } from '../../src/render/characters/gripPose';
import { pickStride, STRIDE_MARGIN, type Stride } from '../../src/world/locomotion';

const LIST: Stride[] = [
    { clip: 'a', speed: 3, from: 0 },
    { clip: 'b', speed: 6, from: 5 },
    { clip: 'c', speed: 8, from: 7 },
];

describe('estilo de marcha por velocidad', () => {
    it('sin estilo previo aplica los cortes exactos', () => {
        expect([0, 4.99, 5, 6.99, 7, 40].map((v) => pickStride(LIST, -1, v))).toEqual([0, 0, 1, 1, 2, 2]);
    });

    it('no parpadea alrededor de un corte, y cambia al pasarlo con holgura', () => {
        const m = 5 * STRIDE_MARGIN;
        expect(pickStride(LIST, 0, 5 + m / 2)).toBe(0);
        expect(pickStride(LIST, 1, 5 - m / 2)).toBe(1);
        expect(pickStride(LIST, 0, 5 + m * 1.1)).toBe(1);
        expect(pickStride(LIST, 1, 5 - m * 1.1)).toBe(0);
    });

    it('un acelerón o un frenazo salta varias franjas', () => {
        expect(pickStride(LIST, 0, 9)).toBe(2);
        expect(pickStride(LIST, 2, 2)).toBe(0);
    });
});

describe('estilos de los seis héroes', () => {
    const raw = JSON.parse(readFileSync(join(__dirname, '..', '..', 'data', 'assets.json'), 'utf8')) as unknown;
    const heroes = Object.entries(parseAssets(raw)).flatMap(([id, e]) =>
        e.kind === 'gltf' && e.file.includes('heroes_vroid') ? [{ id, e }] : [],
    );

    it('los seis tienen franjas y sus clips están en el GLB', () => {
        expect(heroes).toHaveLength(6);
        for (const { id, e } of heroes) {
            const b = readFileSync(join(__dirname, '..', '..', e.file));
            const doc = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as {
                animations: Array<{ name: string }>;
            };
            const names = doc.animations.map((a) => a.name);
            for (const s of [...e.strides.walk!, ...e.strides.run!]) expect(names, id).toContain(s.clip);
        }
    });

    it('la velocidad base (6 m/s) usa «Correr» a su ritmo y ninguna franja fuerza el clip', () => {
        for (const { e } of heroes) {
            const run = e.strides.run!;
            expect(run[pickStride(run, -1, 6)]).toMatchObject({ clip: 'Correr', speed: 6 });
            // De la carga lenta (2,3 m/s) a las botas con prisa (9 m/s).
            for (let v = 2.3; v <= 9; v += 0.1) {
                const ratio = v / run[pickStride(run, -1, v)]!.speed;
                expect(ratio).toBeGreaterThan(0.55);
                expect(ratio).toBeLessThan(e.maxAnimRate);
            }
        }
    });
});

describe('lectura de `strides`', () => {
    const load = (strides: unknown) => () =>
        parseAssets({
            assets: { h: { kind: 'gltf', file: 'assets/models/h.glb', runSpeed: 2, clips: { idle: 'Reposo' }, strides } },
        });

    it('acepta franjas crecientes desde 0 y rechaza las demás con su ruta', () => {
        expect(load({ run: LIST })).not.toThrow();
        expect(load({ run: LIST.slice(1) })).toThrow(/assets\.h\.strides\.run\.0/);
        expect(load({ run: [LIST[0], LIST[2], LIST[1]] })).toThrow(/assets\.h\.strides\.run\.2/);
        expect(load({ run: [] })).toThrow(/assets\.h\.strides\.run/);
        expect(load({ trot: LIST })).toThrow(/assets\.h\.strides\.trot/);
    });
});

describe('muñeca al correr', () => {
    it('solo lo largo cambia de giro, sin pasar de lo que da una muñeca', () => {
        const con = Object.keys(GRIP_POSES).filter((k) => GRIP_POSES[k]!.run);
        expect(con.sort()).toEqual(['bow', 'spear', 'staff']);
        for (const k of con) {
            const { wrist, run } = GRIP_POSES[k]!;
            expect(Math.abs(wrist.flex + run!.flex), k).toBeLessThanOrEqual(45);
            expect(Math.abs(wrist.deviate + run!.deviate), k).toBeLessThanOrEqual(45);
        }
    });
});
