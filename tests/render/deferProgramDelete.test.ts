import { describe, expect, it } from 'vitest';
import { deferProgramDelete, type ProgramContext } from '../../src/render/deferProgramDelete';

function fake() {
    const done = new Set<object>();
    const deleted: object[] = [];
    const runs: (() => void)[] = [];
    const gl: ProgramContext = {
        getExtension: () => ({ COMPLETION_STATUS_KHR: 1 }),
        getProgramParameter: (p) => done.has(p),
        isContextLost: () => false,
        deleteProgram: (p) => void deleted.push(p!),
    };
    deferProgramDelete(gl, (run) => void runs.push(run));
    const tick = () => runs.splice(0).forEach((r) => r());
    return { gl, done, deleted, tick, runs };
}

describe('borrado de sombreadores en compilación', () => {
    it('borra al momento el programa ya enlazado', () => {
        const f = fake();
        const p = {};
        f.done.add(p);
        f.gl.deleteProgram(p);
        expect(f.deleted).toEqual([p]);
        expect(f.runs).toHaveLength(0);
    });

    it('espera al que aún se enlaza y lo borra una sola vez', () => {
        const f = fake();
        const [a, b] = [{}, {}];
        f.gl.deleteProgram(a);
        f.gl.deleteProgram(a);
        f.gl.deleteProgram(b);
        f.tick();
        expect(f.deleted).toEqual([]);
        f.done.add(b);
        f.tick();
        expect(f.deleted).toHaveLength(1);
        expect(f.deleted[0]).toBe(b);
        f.done.add(a);
        f.tick();
        f.tick();
        expect(f.deleted).toHaveLength(2);
        expect(f.deleted[1]).toBe(a);
        expect(f.runs).toHaveLength(0);
    });
});
