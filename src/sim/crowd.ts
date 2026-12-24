// Separación básica entre actores: empuje entre pares solapados y cuerpos inmóviles.
import { slide } from './movement';
import type { NavGrid } from './navGrid';
import type { SpatialHash } from './spatialHash';
import type { Vec2 } from '../core/vec2';

export interface Body {
    pos: Vec2;
    radius: number;
}

export function separate<T extends Body>(
    grid: NavGrid,
    hash: SpatialHash,
    bodies: readonly T[],
    maxRadius: number,
    fixed?: Body,
    isImmovable: (body: T) => boolean = () => false,
): void {
    hash.rebuild(bodies);
    for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i]!;
        hash.query(a.pos.x, a.pos.y, a.radius + maxRadius, (j) => {
            if (j <= i) return;
            const b = bodies[j]!;
            const aImmovable = isImmovable(a);
            const bImmovable = isImmovable(b);
            if (aImmovable && bImmovable) return;
            let dx = b.pos.x - a.pos.x;
            let dy = b.pos.y - a.pos.y;
            const minD = a.radius + b.radius;
            const d2 = dx * dx + dy * dy;
            if (d2 >= minD * minD) return;
            const d = Math.sqrt(d2);
            let nx: number;
            let ny: number;
            let push: number;
            if (d < 1e-6) {
                // Superpuestos exactos: separar en una dirección determinista.
                nx = Math.cos(i * 2.399);
                ny = Math.sin(i * 2.399);
                push = minD / (aImmovable || bImmovable ? 1 : 2);
            } else {
                nx = dx / d;
                ny = dy / d;
                push = (minD - d) / (aImmovable || bImmovable ? 1 : 2);
            }
            if (!aImmovable) a.pos = slide(grid, a.pos, { x: a.pos.x - nx * push, y: a.pos.y - ny * push });
            if (!bImmovable) b.pos = slide(grid, b.pos, { x: b.pos.x + nx * push, y: b.pos.y + ny * push });
        });
        if (fixed) pushFrom(grid, a, i, fixed, isImmovable(a));
    }
}

/** Aparta `a` (el cuerpo `i` de su lista) de un cuerpo que manda; si `a` no se mueve, cede `fixed`. */
function pushFrom<T extends Body>(grid: NavGrid, a: T, i: number, fixed: Body, immovable: boolean): void {
    const dx = a.pos.x - fixed.pos.x;
    const dy = a.pos.y - fixed.pos.y;
    const minD = a.radius + fixed.radius;
    const d2 = dx * dx + dy * dy;
    if (d2 < minD * minD) {
        if (immovable) {
            const d = Math.sqrt(d2);
            const nx = d > 1e-6 ? dx / d : Math.cos(i * 2.399);
            const ny = d > 1e-6 ? dy / d : Math.sin(i * 2.399);
            const push = minD - d;
            fixed.pos = slide(grid, fixed.pos, { x: fixed.pos.x - nx * push, y: fixed.pos.y - ny * push });
        } else if (d2 > 1e-12) {
            const d = Math.sqrt(d2);
            const push = minD - d;
            a.pos = slide(grid, a.pos, { x: a.pos.x + (dx / d) * push, y: a.pos.y + (dy / d) * push });
        }
    }
}

/** Aparta de `fixed` a los cuerpos cercanos. `hash` debe estar al día (lo deja `separate`). */
export function separateFrom<T extends Body>(
    grid: NavGrid,
    hash: SpatialHash,
    bodies: readonly T[],
    maxRadius: number,
    fixed: Body,
    isImmovable: (body: T) => boolean,
): void {
    hash.query(fixed.pos.x, fixed.pos.y, fixed.radius + maxRadius, (i) => {
        const a = bodies[i]!;
        pushFrom(grid, a, i, fixed, isImmovable(a));
    });
}
