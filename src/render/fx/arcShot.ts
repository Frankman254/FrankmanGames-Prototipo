// VFX-04: trayectoria en arco de los hechizos de área a distancia (primero la
// Flecha de pólvora). Solo aspecto: el daño lo resuelve la simulación al lanzar.
// Matemática pura, sin Babylon, para poder probar la parábola.
import type { ArcShotDef } from '../../data/fxSchema';

export interface Point3 {
    x: number;
    y: number;
    z: number;
}

/** Distancia horizontal entre dos puntos. */
export function groundDistance(from: Point3, to: Point3): number {
    return Math.hypot(to.x - from.x, to.z - from.z);
}

/** Altura de la cima sobre la recta que une salida y llegada. */
export function arcApex(distance: number, def: ArcShotDef): number {
    return Math.min(def.heightMax, def.heightBase + def.heightPerMeter * Math.max(0, distance));
}

/** Segundos de vuelo para esa distancia. */
export function arcSeconds(distance: number, def: ArcShotDef): number {
    return Math.max(def.minSeconds, Math.max(0, distance) / def.speed);
}

/**
 * Punto del arco en la fracción `k` (0 salida, 1 llegada): recta entre los dos
 * extremos más una parábola `4·h·k·(1−k)`, que vale 0 en los extremos y `h` en medio.
 */
export function arcPoint(from: Point3, to: Point3, apex: number, k: number, out: Point3): Point3 {
    const t = Math.min(1, Math.max(0, k));
    // Forma a·(1−t) + b·t: exacta en los dos extremos.
    out.x = from.x * (1 - t) + to.x * t;
    out.z = from.z * (1 - t) + to.z * t;
    out.y = from.y * (1 - t) + to.y * t + 4 * apex * t * (1 - t);
    return out;
}

/** Dirección de vuelo (derivada del arco respecto a k), para orientar la flecha. */
export function arcTangent(from: Point3, to: Point3, apex: number, k: number, out: Point3): Point3 {
    const t = Math.min(1, Math.max(0, k));
    out.x = to.x - from.x;
    out.z = to.z - from.z;
    out.y = to.y - from.y + 4 * apex * (1 - 2 * t);
    return out;
}
