// SACO-01 (creador, 2026-12-24): medidas del templo de práctica y sitio de los sacos. Puro, sin Babylon.
// El dibujo es `templo_practica_interior.glb` (scripts/blender/templo_practica.py), en las mismas coordenadas.
import type { Vec2 } from '../core/vec2';

/** Arquetipo del saco en `data/enemies.json`. */
export const BAG_ARCHETYPE = 'saco_practica';

/** El más grande de los repartos que ofrece la maestra. */
export const MAX_BAGS = 8;

export const PRACTICA = {
    ancho: 28,
    fondo: 26,
    /** Centro de la arena, con aros pintados cada 2 m. */
    centro: { x: 14, y: 14 },
    inicio: { x: 14, y: 3.4 },
    /** Dónde espera la maestra, a la derecha de la entrada. */
    maestra: { x: 17.4, y: 4.6 },
} as const;

/** Lo que no se pisa: columnas, gong, pebeteros, armeros y costales de repuesto. */
export function practicaSolids(): { x: number; z: number; w: number; d: number }[] {
    const W = PRACTICA.ancho;
    return [
        ...[2.6, W - 2.6].flatMap((x) => [6, 11.4, 16.8, 22.2].map((z) => ({ x, z, w: 0.86, d: 0.86 }))),
        ...[5.2, W - 5.2].flatMap((x) => [4.6, 23].map((z) => ({ x, z, w: 1, d: 1 }))),
        { x: 14, z: 24.25, w: 5.6, d: 3.5 },
        { x: 0.6, z: 14.1, w: 1.2, d: 2.8 },
        { x: W - 0.6, z: 14.1, w: 1.2, d: 2.8 },
        { x: 0.9, z: 8.9, w: 1.7, d: 1.7 },
        { x: W - 0.9, z: 19.4, w: 1.7, d: 1.7 },
    ];
}

/**
 * Sitio de cada saco: uno al centro; con tres, un triángulo de lados de 1,9 m, para que alcancen los
 * hechizos de salto más corto (2 m); con más, uno al centro y el resto en corro, para los de área.
 */
export function bagSpots(count: number): Vec2[] {
    const n = Math.max(0, Math.min(MAX_BAGS, Math.floor(count)));
    const { x, y } = PRACTICA.centro;
    const ring = (k: number, r: number): Vec2[] =>
        Array.from({ length: k }, (_, i) => {
            const a = -Math.PI / 2 + (2 * Math.PI * i) / k;
            return { x: x + r * Math.cos(a), y: y + r * Math.sin(a) };
        });
    if (n === 0) return [];
    if (n === 1) return [{ x, y }];
    if (n <= 3) return ring(n, 1.1);
    return [{ x, y }, ...ring(n - 1, n <= 5 ? 1.9 : 3)];
}
