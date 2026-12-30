// Los sombreadores se compilan en paralelo. Si se borra un programa cuando aún se está
// enlazando, el proceso gráfico de Chromium escribe en la terminal
// «GL_INVALID_VALUE: Program object expected» (medido: unas 12 líneas por programa; 0 si se
// espera a que termine). Aquí el borrado espera a que el enlace acabe, sin parar el fotograma.

/** Lo que se usa del contexto WebGL (los tests pasan uno falso). */
export interface ProgramContext {
    getExtension(name: 'KHR_parallel_shader_compile'): { COMPLETION_STATUS_KHR: number } | null;
    getProgramParameter(program: WebGLProgram, pname: number): unknown;
    isContextLost(): boolean;
    deleteProgram(program: WebGLProgram | null): void;
}

const RETRY_MS = 50;

/** Hace que `gl.deleteProgram` espere a los programas que aún se están enlazando. */
export function deferProgramDelete(
    gl: ProgramContext | null | undefined,
    later: (run: () => void) => void = (run) => void setTimeout(run, RETRY_MS),
): void {
    const ext = gl?.getExtension('KHR_parallel_shader_compile');
    if (!gl || !ext) return;
    const remove = gl.deleteProgram.bind(gl);
    const ready = (p: WebGLProgram): boolean =>
        gl.isContextLost() || !!gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR);
    let waiting = new Set<WebGLProgram>();
    const sweep = (): void => {
        const still = new Set<WebGLProgram>();
        for (const p of waiting) {
            if (ready(p)) remove(p);
            else still.add(p);
        }
        waiting = still;
        if (waiting.size) later(sweep);
    };
    gl.deleteProgram = (p) => {
        if (!p || waiting.has(p)) return;
        if (ready(p)) return remove(p);
        waiting.add(p);
        if (waiting.size === 1) later(sweep);
    };
}
