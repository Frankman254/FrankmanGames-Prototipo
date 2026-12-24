// AUD-PUL-01: pasos por superficie, sus variaciones y el reparto sin repetición.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadAudioData, parseSfx } from '../../src/audio/data';
import { bundledFootsteps, loadFootsteps } from '../../src/audio/samples';
import {
    DOCK_RADIUS,
    MIN_STEP_GAP,
    SURFACES,
    footstepSurface,
    pickVariant,
    stepAllowed,
    type SurfaceProbe,
} from '../../src/audio/surface';
import { Rng } from '../../src/core/rng';

const DIR = 'src/audio/sfx/pasos';

function probe(over: Partial<SurfaceProbe> = {}): SurfaceProbe {
    return {
        interior: false,
        paths: [
            {
                width: 2,
                points: [
                    { x: 0, y: 0 },
                    { x: 20, y: 0 },
                ],
            },
        ] as SurfaceProbe['paths'],
        ponds: [{ x: 50, y: 50, radius: 5 }],
        docks: [{ x: 100, y: 0 }],
        seaLevel: -8,
        height: (x) => (x > 200 ? -7 : 3),
        ...over,
    };
}

describe('superficie de los pasos', () => {
    it('distingue camino, hierba, arena, agua, madera y piedra', () => {
        const s = probe();
        expect(footstepSurface(s, 10, 0)).toBe('path');
        expect(footstepSurface(s, 10, 30)).toBe('grass');
        expect(footstepSurface(s, 250, 30)).toBe('sand');
        expect(footstepSurface(s, 52, 49)).toBe('water');
        expect(footstepSurface(s, 100 + DOCK_RADIUS - 0.1, 0)).toBe('wood');
        expect(footstepSurface({ ...s, interior: true }, 10, 30)).toBe('stone');
    });

    it('el muelle manda sobre la arena y el agua (se pisa sobre las tablas)', () => {
        const s = probe({ docks: [{ x: 250, y: 30 }], ponds: [{ x: 250, y: 30, radius: 6 }] });
        expect(footstepSurface(s, 251, 30)).toBe('wood');
        expect(footstepSurface(s, 250, 35)).toBe('water');
    });

    it('un clip acelerado no dispara una ráfaga: como mucho un paso cada MIN_STEP_GAP', () => {
        // Medido en Electron (2026-12-03): centinela.glb a 6,18 m/s con runSpeed 1,3 daba un paso cada 0,1 s.
        let last = -Infinity;
        let sonaron = 0;
        for (let t = 0; t < 3; t += 0.1) {
            if (stepAllowed(t, last)) {
                last = t;
                sonaron++;
            }
        }
        expect(sonaron).toBeLessThanOrEqual(Math.ceil(3 / MIN_STEP_GAP));
        expect(sonaron).toBeGreaterThan(9);
        // Andar normal (paso cada 0,5625 s) no pierde ninguno.
        expect(stepAllowed(0.5625, 0)).toBe(true);
        expect(stepAllowed(0, -Infinity)).toBe(true);
    });

    it('nunca repite la misma variación dos pasos seguidos y las usa todas', () => {
        const rng = new Rng(3);
        let last = -1;
        const seen = new Set<number>();
        for (let i = 0; i < 400; i++) {
            const k = pickVariant(rng, 6, last);
            expect(k).toBeGreaterThanOrEqual(0);
            expect(k).toBeLessThan(6);
            expect(k).not.toBe(last);
            seen.add(k);
            last = k;
        }
        expect(seen.size).toBe(6);
        expect(pickVariant(rng, 1, 0)).toBe(0);
    });
});

describe('archivos de pasos', () => {
    const data = loadAudioData();
    const wavs = readdirSync(DIR).filter((f) => f.endsWith('.wav'));

    it('cada superficie tiene de 4 a 6 variaciones que existen, van en el build y tienen receta de respaldo', () => {
        const bundled = bundledFootsteps();
        for (const s of SURFACES) {
            const def = data.sfx.footsteps[s];
            expect(def, s).toBeDefined();
            expect(def!.files.length, s).toBeGreaterThanOrEqual(4);
            expect(def!.files.length, s).toBeLessThanOrEqual(6);
            expect(new Set(def!.files).size, s).toBe(def!.files.length);
            expect(data.sfx.sounds[`footstep_${s}`], s).toBeDefined();
            for (const f of def!.files) {
                expect(wavs, f).toContain(f);
                expect(bundled[f], f).toBeTruthy();
            }
        }
    });

    it('son WAV PCM mono a 44,1 kHz con su origen escrito dentro (render_pasos.py)', () => {
        for (const f of wavs) {
            const b = readFileSync(`${DIR}/${f}`);
            expect(b.toString('ascii', 0, 4), f).toBe('RIFF');
            expect(b.readUInt16LE(20), f).toBe(1);
            expect(b.readUInt16LE(22), f).toBe(1);
            expect(b.readUInt32LE(24), f).toBe(44100);
            expect(b.toString('latin1'), f).toContain('FrankmanGames scripts/audio/render_pasos.py');
        }
        expect(readFileSync('scripts/audio/render_pasos.py', 'utf8')).toContain('SURFACES');
    });

    it('superficies desconocidas, archivos raros o sin receta no pasan la validación', () => {
        const raw = JSON.parse(readFileSync('data/audio/sfx.json', 'utf8')) as Record<string, unknown>;
        expect(() => parseSfx({ ...raw, footsteps: { lava: { files: ['a.wav'] } } })).toThrow(/footsteps\.lava/);
        expect(() => parseSfx({ ...raw, footsteps: { grass: { files: ['../x.mp3'] } } })).toThrow(
            /footsteps\.grass\.files/,
        );
        expect(() => parseSfx({ ...raw, footsteps: { grass: { files: [] } } })).toThrow(/footsteps\.grass/);
    });

    it('loadFootsteps agrupa por superficie y deja fuera lo que no decodifica', async () => {
        const ctx = {
            decodeAudioData: (b: ArrayBuffer): Promise<AudioBuffer> =>
                new TextDecoder().decode(new Uint8Array(b, 0, 4)) === 'RIFF'
                    ? Promise.resolve({ duration: b.byteLength } as AudioBuffer)
                    : Promise.reject(new Error('mal')),
        };
        const url = (t: string): string => `data:audio/wav;base64,${Buffer.from(t).toString('base64')}`;
        const sfx = {
            ...data.sfx,
            footsteps: {
                grass: { files: ['a.wav', 'b.wav', 'roto.wav'], gain: 1 },
                sand: { files: ['roto.wav'], gain: 1 },
            },
        };
        const m = await loadFootsteps(ctx, sfx, {
            'a.wav': url('RIFF1'),
            'b.wav': url('RIFF22'),
            'roto.wav': url('no'),
        });
        expect([...m.keys()]).toEqual(['grass']);
        expect(m.get('grass')!.map((b) => b.duration)).toEqual([5, 6]);
    });
});
