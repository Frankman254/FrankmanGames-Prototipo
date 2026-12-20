import { describe, expect, it } from 'vitest';
import { createFrameLoop, MAX_FRAME_SECONDS, type FramePhases } from '../../src/app/frameLoop';

function setup(cap = 0, paused = false) {
    let t = 1000;
    const calls: string[] = [];
    const perf = { frame: [] as number[], sim: [] as number[], render: [] as number[], paint: [] as number[] };
    const phases: FramePhases = {
        fpsCap: () => cap,
        controls: (dt) => (calls.push(`controls ${dt.toFixed(3)}`), paused),
        simulate: (dt, p) => (calls.push(`simulate ${p}`), (t += 2), { steps: 3, alpha: 0.5 }),
        events: (_dt, steps, p) => void calls.push(`events ${steps} ${p}`),
        present: (_dt, alpha) => ((t += 5), void calls.push(`present ${alpha}`)),
        afterRender: (steps) => void calls.push(`after ${steps}`),
        endFrame: () => void calls.push('end'),
    };
    const loop = createFrameLoop(
        phases,
        {
            frame: (ms) => perf.frame.push(ms),
            sim: (ms) => perf.sim.push(ms),
            render: (ms) => perf.render.push(ms),
            paint: (n) => perf.paint.push(n),
        },
        () => t,
    );
    return { loop, calls, perf, advance: (ms: number) => (t += ms) };
}

describe('ARQ-06: esqueleto del fotograma', () => {
    it('llama las fases en orden y pasa pausa, pasos y alpha', () => {
        const f = setup(0, true);
        f.advance(16);
        f.loop();
        expect(f.calls).toEqual(['controls 0.016', 'simulate true', 'events 3 true', 'present 0.5', 'after 3', 'end']);
    });

    it('mide frame, simulación y render', () => {
        const f = setup();
        f.advance(20);
        f.loop();
        expect(f.perf.frame).toEqual([20]);
        expect(f.perf.sim).toEqual([2]);
        expect(f.perf.render).toEqual([5]);
        expect(f.perf.paint).toEqual([1020]);
    });

    it('limita el paso a MAX_FRAME_SECONDS tras una pausa larga', () => {
        const f = setup();
        f.advance(5000);
        f.loop();
        expect(f.calls[0]).toBe(`controls ${MAX_FRAME_SECONDS.toFixed(3)}`);
    });

    it('con límite de FPS se salta el fotograma que aún no toca, sin tocar la entrada', () => {
        const f = setup(30);
        f.advance(10);
        f.loop();
        expect(f.calls).toEqual([]);
        f.advance(23);
        f.loop();
        expect(f.calls[0]).toBe('controls 0.033');
        expect(f.calls.at(-1)).toBe('end');
    });

    it('si la tarjeta gráfica pierde el contexto a mitad del dibujo, el fotograma se descarta y el bucle sigue', () => {
        let lost = false;
        let t = 0;
        const calls: string[] = [];
        const loop = createFrameLoop(
            {
                fpsCap: () => 0,
                controls: () => false,
                simulate: () => (calls.push('simulate'), { steps: 1, alpha: 0 }),
                events: () => undefined,
                present: () => {
                    if (lost) throw new Error('Unable to create vertex buffer');
                    calls.push('present');
                },
                afterRender: () => void calls.push('after'),
                endFrame: () => void calls.push('end'),
                contextLost: () => lost,
            },
            { frame: () => undefined, sim: () => undefined, render: () => undefined, paint: () => undefined },
            () => (t += 16),
        );
        lost = true;
        expect(() => loop()).not.toThrow();
        expect(calls).toEqual(['simulate', 'end']);
        lost = false;
        loop();
        expect(calls.slice(2)).toEqual(['simulate', 'present', 'after', 'end']);
    });

    it('con el contexto sano, un fallo del dibujo se sigue viendo', () => {
        const loop = createFrameLoop(
            {
                fpsCap: () => 0,
                controls: () => false,
                simulate: () => ({ steps: 0, alpha: 0 }),
                events: () => undefined,
                present: () => {
                    throw new Error('fallo de verdad');
                },
                afterRender: () => undefined,
                endFrame: () => undefined,
                contextLost: () => false,
            },
            { frame: () => undefined, sim: () => undefined, render: () => undefined, paint: () => undefined },
            () => 0,
        );
        expect(() => loop()).toThrow('fallo de verdad');
    });
});
