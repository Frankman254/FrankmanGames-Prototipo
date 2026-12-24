// PN1-25: las franjas 3–6, 5–7 y 7–10 de la rebanada se encuentran y se anuncian.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Rng } from '../../src/core/rng';
import { rollLevel, ZoneMap } from '../../src/sim/zones';

const data = loadGameData();
const zones = new ZoneMap(data.zones);
const PEDASOL = { x: 438, y: 10 };

describe('PN1-25 · franjas 4–10 de la rebanada', () => {
    it('a la salida de Pedasol los monstruos son 3–6, como decidió el creador (2026-12-04)', () => {
        const rng = new Rng(25);
        for (let a = 0; a < 24; a++)
            for (const r of [30, 45, 60]) {
                const at = { x: PEDASOL.x + Math.cos((a / 24) * Math.PI * 2) * r, y: PEDASOL.y + Math.sin((a / 24) * Math.PI * 2) * r };
                const z = zones.zoneAt(at);
                expect(z?.id, `${at.x.toFixed(0)},${at.y.toFixed(0)}`).toBe('pedasol_loma');
                const lv = rollLevel(rng, z!, 0, at);
                expect(lv).toBeGreaterThanOrEqual(3);
                expect(lv).toBeLessThanOrEqual(6);
            }
        // El pueblo sigue siendo zona segura.
        expect(zones.zoneAt(PEDASOL)?.safe).toBe(true);
    });

    it('cada franja propia tiene nombre propio, distinto del de la región', () => {
        const region = zones.get('sabanas')!.name;
        const names = new Set<string>();
        for (const id of ['pedasol_loma', 'sabanas_gallotes', 'sabanas_comejenal']) {
            const z = zones.get(id)!;
            expect(z.name, id).not.toBe(region);
            names.add(z.name);
        }
        expect(names.size).toBe(3);
    });

    it('de Pedasol al nivel 10 hay franjas que se suceden sin hueco', () => {
        const bands = ['pedasol_loma', 'sabanas_gallotes', 'sabanas_comejenal'].map((id) => zones.get(id)!);
        expect(bands[0]!.levelMin).toBe(3);
        for (let i = 1; i < bands.length; i++) expect(bands[i]!.levelMin).toBeLessThanOrEqual(bands[i - 1]!.levelMax + 1);
        expect(bands[bands.length - 1]!.levelMax).toBe(10);
    });
});
