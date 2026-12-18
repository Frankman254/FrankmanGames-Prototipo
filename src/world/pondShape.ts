// Forma de un estanque (PN1-20): un círculo principal y, si los tiene, lóbulos que se le suman.
// Todo lo que pregunta «¿está dentro del agua?» o «¿a qué distancia de la orilla?» pasa por aquí,
// para que un estanque irregular se comporte igual que uno redondo.

/** Círculo extra del estanque, en coordenadas del mundo. */
export interface PondLobe {
    x: number;
    y: number;
    radius: number;
}

export interface PondShape {
    x: number;
    y: number;
    radius: number;
    lobes?: readonly PondLobe[];
}

/**
 * Distancia «equivalente» al centro: la que tendría el punto en un estanque redondo de radio
 * `p.radius` con la misma distancia a la orilla. Sin lóbulos es la distancia al centro, así que
 * las fórmulas de siempre (`d < radius + shore`…) sirven igual. Dentro del agua es < `radius`.
 */
export function pondReach(p: PondShape, x: number, z: number): number {
    let edge = Math.hypot(x - p.x, z - p.y) - p.radius;
    if (p.lobes) for (const l of p.lobes) edge = Math.min(edge, Math.hypot(x - l.x, z - l.y) - l.radius);
    return edge + p.radius;
}

/** Caja que contiene toda el agua del estanque, ensanchada `margin` metros. */
export function pondBounds(p: PondShape, margin = 0): { x0: number; y0: number; x1: number; y1: number } {
    let x0 = p.x - p.radius, x1 = p.x + p.radius, y0 = p.y - p.radius, y1 = p.y + p.radius;
    for (const l of p.lobes ?? []) {
        x0 = Math.min(x0, l.x - l.radius);
        x1 = Math.max(x1, l.x + l.radius);
        y0 = Math.min(y0, l.y - l.radius);
        y1 = Math.max(y1, l.y + l.radius);
    }
    return { x0: x0 - margin, y0: y0 - margin, x1: x1 + margin, y1: y1 + margin };
}
