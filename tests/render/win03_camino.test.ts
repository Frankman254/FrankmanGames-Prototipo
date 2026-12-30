import { afterEach, describe, expect, it, vi } from 'vitest';
import { median, probeReport, probeVerdict } from '../../src/dev/pcProbeReport';
import { reuseBoneTextures, useSharedGpuPath } from '../../src/render/gpuPath';
import { resizeWatch } from '../../src/ui/resizeWatch';

afterEach(() => vi.unstubAllGlobals());

describe('WIN-03: mismo camino gráfico en todas partes', () => {
    it('apaga los bloques de uniformes salvo que se pidan', () => {
        const engine = { disableUniformBuffers: false };
        useSharedGpuPath(engine);
        expect(engine.disableUniformBuffers).toBe(true);
        useSharedGpuPath(engine, true);
        expect(engine.disableUniformBuffers).toBe(false);
    });

    it('la textura de huesos se crea una vez y luego solo se reescribe', () => {
        const calls: string[] = [];
        let bound: object = {};
        const gl = {
            TEXTURE_2D: 1,
            FLOAT: 2,
            TEXTURE_BINDING_2D: 3,
            texImage2D: () => calls.push('crea'),
            texSubImage2D: () => calls.push('reescribe'),
            getParameter: () => bound,
        };
        reuseBoneTextures(gl as unknown as WebGL2RenderingContext);
        const up = (w: number, h = 1): void =>
            (gl.texImage2D as unknown as (...a: unknown[]) => void)(1, 0, 9, w, h, 0, 9, 2, new Float32Array(4));
        up(276);
        up(276);
        up(300);
        up(300);
        up(300, 8);
        bound = {};
        up(300);
        expect(calls).toEqual(['crea', 'reescribe', 'crea', 'reescribe', 'crea', 'crea']);
    });
});

describe('WIN-03: medidor', () => {
    const row = (name: string, frame: number, render: number, gpu: number | null) => ({ name, frame, render, gpu });
    it('dice quién manda y cuánto ahorra cada cosa', () => {
        expect(median([5, 1, 3])).toBe(3);
        expect(probeVerdict(row('', 20, 18, 5))).toMatch(/procesador/);
        expect(probeVerdict(row('', 20, 6, 19))).toMatch(/tarjeta gráfica/);
        expect(probeVerdict(row('', 16.7, 3, 4))).toMatch(/Sobra/);
        const text = probeReport(
            [row('normal', 20, 18, 5), row('sin sombras', 12, 10, 4), row('otra vez', 22, 18, null)],
            'x',
        );
        expect(text).toMatch(/sin sombras.*ahorra\s+9\.0/);
    });
});

describe('resizeWatch', () => {
    it('avisa en el fotograma siguiente y una sola vez', () => {
        let fire = (): void => {};
        const frames: (() => void)[] = [];
        vi.stubGlobal(
            'ResizeObserver',
            class {
                constructor(f: () => void) {
                    fire = f;
                }
            },
        );
        vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f));
        const changed = vi.fn();
        resizeWatch(changed);
        fire();
        fire();
        expect(changed).not.toHaveBeenCalled();
        expect(frames).toHaveLength(1);
        frames[0]!();
        expect(changed).toHaveBeenCalledTimes(1);
    });
});
