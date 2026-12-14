// ED-02 / ARQ-05: ajuste a rejilla del gizmo del editor, sin Babylon.
// `TransformGizmo` (gizmo.ts) lo llama al soltar cada asa; las pruebas lo
// llaman directamente.

const DEG = Math.PI / 180;

/** Valor ajustado a la rejilla `step`. */
export function snapToGrid(value: number, step: number): number {
    return Math.round(value / step) * step;
}

/** Posición ajustada al soltar el asa de mover; `null` si fue un clic sin arrastre (misma celda). */
export function snapMove(
    start: { x: number; z: number } | null,
    end: { x: number; z: number },
    step: number,
): { x: number; y: number } | null {
    const x = snapToGrid(end.x, step);
    const y = snapToGrid(end.z, step);
    if (start) {
        const sx = snapToGrid(start.x, step);
        const sy = snapToGrid(start.z, step);
        if (Math.abs(x - sx) < 1e-6 && Math.abs(y - sy) < 1e-6) return null;
    }
    return { x, y };
}

/** Giro ajustado a pasos de `stepDeg` grados: el ángulo final y cuántos pasos se giró desde el inicio. */
export function snapRotate(startRad: number, endRad: number, stepDeg = 15): { deg: number; steps: number } {
    const deg = snapToGrid((endRad / DEG) % 360, stepDeg);
    return { deg, steps: Math.round((deg - startRad / DEG) / stepDeg) };
}

/**
 * Escala uniforme a partir de las razones por eje: el documento solo admite escala
 * uniforme, así que gana el eje que más se alejó de 1, ajustado a `step` y nunca menor que `step`.
 */
export function snapUniformScale(ratios: readonly number[], step: number): number {
    const valid = ratios.filter((v) => Number.isFinite(v) && v > 0);
    const changed = valid.reduce((best, v) => (Math.abs(v - 1) > Math.abs(best - 1) ? v : best), 1);
    return Math.max(step, snapToGrid(changed, step));
}
