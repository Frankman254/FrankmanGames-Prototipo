// RD-06 (creador, 2026-12-04, experimental): estructuras efímeras sólidas. Un muro es un
// rectángulo girado que, mientras dura, marca sus celdas como obstáculo temporal en la rejilla de
// navegación. Así lo respetan sin código propio el A* (los enemigos lo rodean), la línea de visión
// (no se dispara a través), `slide` (nadie lo atraviesa) y el jugador. Al caducar se desmarca.
import type { NavGrid } from './navGrid';
import type { Vec2 } from '../core/vec2';

export interface WallSpec {
    /** Largo, de punta a punta, perpendicular a `dir` (m). */
    length: number;
    /** Grosor, en el sentido de `dir` (m). */
    thickness: number;
    /** Segundos que dura. */
    duration: number;
}

export interface Wall {
    readonly id: number;
    readonly center: Vec2;
    /** Hacia dónde mira la cara del muro (el sentido de su grosor), en radianes. */
    readonly dir: number;
    readonly length: number;
    readonly thickness: number;
    readonly duration: number;
    age: number;
    /** Índices de celda (cy·cols + cx) que marca. */
    readonly cells: readonly number[];
}

/** Distancia de `p` al rectángulo del muro (0 dentro). */
export function wallDistance(w: Pick<Wall, 'center' | 'dir' | 'length' | 'thickness'>, p: Vec2): number {
    const c = Math.cos(w.dir);
    const s = Math.sin(w.dir);
    const rx = p.x - w.center.x;
    const ry = p.y - w.center.y;
    const along = rx * c + ry * s; // en el sentido del grosor
    const across = -rx * s + ry * c; // a lo largo del muro
    const dx = Math.max(Math.abs(along) - w.thickness / 2, 0);
    const dy = Math.max(Math.abs(across) - w.length / 2, 0);
    return Math.hypot(dx, dy);
}

/**
 * Celdas que bloquea un muro para actores de radio `inflate`: las que tienen algún punto a menos
 * de `inflate` del rectángulo (como `NavGrid.stamp`, pero girado; se mide desde el centro de la
 * celda más media diagonal, así que nunca se queda corto).
 */
export function wallCells(
    grid: NavGrid,
    w: Pick<Wall, 'center' | 'dir' | 'length' | 'thickness'>,
    inflate: number,
): number[] {
    const cs = grid.cellSize;
    const reach = Math.hypot(w.length, w.thickness) / 2 + inflate + cs;
    const a = grid.cellOf({ x: w.center.x - reach, y: w.center.y - reach });
    const b = grid.cellOf({ x: w.center.x + reach, y: w.center.y + reach });
    const halfDiag = (cs * Math.SQRT2) / 2;
    const out: number[] = [];
    for (let cy = Math.max(0, a.cy); cy <= Math.min(grid.rows - 1, b.cy); cy++)
        for (let cx = Math.max(0, a.cx); cx <= Math.min(grid.cols - 1, b.cx); cx++) {
            const p = { x: grid.originX + (cx + 0.5) * cs, y: grid.originY + (cy + 0.5) * cs };
            if (wallDistance(w, p) < inflate + halfDiag) out.push(grid.index(cx, cy));
        }
    return out;
}

/** Muros vivos de un mundo. Lleva la cuenta por celda para que dos muros que se pisan no se borren entre sí. */
export class WallSystem {
    readonly list: Wall[] = [];
    private readonly count = new Map<number, number>();
    private nextId = 1;

    constructor(
        private readonly grid: NavGrid,
        /** Radio con el que se infla el muro (el de navegación de los actores). */
        private readonly inflate: number,
    ) {}

    /** Levanta un muro centrado en `center`, con la cara hacia `dir`. */
    add(center: Vec2, dir: number, spec: WallSpec): Wall {
        const shape = { center: { ...center }, dir, length: spec.length, thickness: spec.thickness };
        const cells = wallCells(this.grid, shape, this.inflate);
        const w: Wall = { ...shape, id: this.nextId++, duration: spec.duration, age: 0, cells };
        for (const i of cells) {
            this.count.set(i, (this.count.get(i) ?? 0) + 1);
            this.mark(i, true);
        }
        this.list.push(w);
        return w;
    }

    /** Envejece los muros, quita los caducados y vuelve a marcar los vivos (una página regenerada borra la marca). */
    tick(dt: number): void {
        for (let k = this.list.length - 1; k >= 0; k--) {
            const w = this.list[k]!;
            w.age += dt;
            if (w.age >= w.duration - 1e-9) this.remove(k);
        }
        for (const i of this.count.keys()) this.mark(i, true);
    }

    /** Quita todos los muros (cambio de zona, fin de partida). */
    clear(): void {
        for (let k = this.list.length - 1; k >= 0; k--) this.remove(k);
    }

    /** ¿Está `p` dentro de un muro (sin inflar)? */
    inside(p: Vec2): Wall | null {
        for (const w of this.list) if (wallDistance(w, p) <= 0) return w;
        return null;
    }

    private remove(k: number): void {
        const w = this.list[k]!;
        this.list.splice(k, 1);
        for (const i of w.cells) {
            const n = (this.count.get(i) ?? 1) - 1;
            if (n > 0) this.count.set(i, n);
            else {
                this.count.delete(i);
                this.mark(i, false);
            }
        }
    }

    private mark(i: number, on: boolean): void {
        const cx = i % this.grid.cols;
        this.grid.setTemp(cx, (i - cx) / this.grid.cols, on);
    }
}
