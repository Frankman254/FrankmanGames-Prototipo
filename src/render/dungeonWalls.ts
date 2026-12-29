// MAZ-DISENO-01: coloca las piezas rectas de muro (de Codex) siguiendo el contorno redondeado del piso.
// Los tramos rectos usan la pieza tal cual, estirada para que no sobre ni falte; en los arcos se dobla
// su geometría una vez por radio y se repite con instancias, así vale para todos los kits.
import { hasStaticPiece, registerStaticPiece, staticGeometry } from './staticModels';
import type { WallCut, WallOutline } from '../world/dungeonContour';

/** Dónde va un tramo de muro: el eje X local mira al suelo y el Z corre por la pared. */
export interface WallSlot {
    x: number;
    z: number;
    /** Hacia el suelo. */
    dx: number;
    dz: number;
    /** Escala a lo largo del muro. */
    stretch: number;
    /** Si es parte de un arco: radio, trozos en que se parte y sentido. Entonces (x, z) es su centro. */
    bend?: Bend;
}

export interface Bend {
    radius: number;
    parts: number;
    /** El centro del arco queda en el suelo (rincón) o en la roca (canto). */
    kind: WallCut['kind'];
}

/** Trozos de muro de largo `tile` que siguen el contorno. */
export function wallSlots(outline: WallOutline, tile: number): WallSlot[] {
    const out: WallSlot[] = [];
    const straight = (ax: number, az: number, bx: number, bz: number, dx: number, dz: number): void => {
        const len = Math.hypot(bx - ax, bz - az);
        const n = Math.max(1, Math.round(len / tile));
        for (let i = 0; i < n; i++) {
            const t = (i + 0.5) / n;
            out.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx, dz, stretch: len / n / tile });
        }
    };
    for (const r of outline.runs) straight(r.a.x, r.a.y, r.b.x, r.b.y, r.n.x, r.n.y);
    for (const k of outline.cuts) {
        const side = k.kind === 'rincon' ? 1 : -1;
        if (!k.round) {
            const ax = k.p.x + k.u.x * k.du;
            const az = k.p.y + k.u.y * k.du;
            const bx = k.p.x + k.v.x * k.dv;
            const bz = k.p.y + k.v.y * k.dv;
            // Perpendicular al tramo, hacia dentro del rincón (o fuera del canto).
            const nx = k.u.x * k.dv + k.v.x * k.du;
            const nz = k.u.y * k.dv + k.v.y * k.du;
            const l = Math.hypot(nx, nz) * side;
            straight(ax, az, bx, bz, nx / l, nz / l);
            continue;
        }
        const r = k.du;
        const parts = Math.max(1, Math.round((r * Math.PI) / 2 / tile));
        const cx = k.p.x + (k.u.x + k.v.x) * r;
        const cz = k.p.y + (k.u.y + k.v.y) * r;
        for (let i = 0; i < parts; i++) {
            const a = ((i + 0.5) / parts) * (Math.PI / 2);
            // Del centro al vértice es −(u, v); el suelo está hacia el centro en un rincón y al revés en un canto.
            const ex = Math.cos(a) * k.u.x + Math.sin(a) * k.v.x;
            const ez = Math.cos(a) * k.u.y + Math.sin(a) * k.v.y;
            out.push({
                x: cx,
                z: cz,
                dx: ex * side,
                dz: ez * side,
                stretch: 1,
                bend: { radius: r, parts, kind: k.kind },
            });
        }
    }
    return out;
}

/** Ángulo máximo que cubre una cara plana de un arco. */
const MAX_FACET = Math.PI / 14;

type Geometry = NonNullable<ReturnType<typeof staticGeometry>>;

/**
 * Copia de la pieza con los triángulos cortados en `n` rebanadas a lo largo del muro. Sin esto, la
 * plancha del fondo (dos triángulos de punta a punta) cortaría el arco en línea recta por delante de los ladrillos.
 */
function sliced(g: Geometry, n: number, tile: number): Geometry {
    const vertex = (i: number): number[] => {
        const v = [...g.positions.slice(i * 3, i * 3 + 3), ...g.normals.slice(i * 3, i * 3 + 3)];
        if (g.uvs) v.push(...g.uvs.slice(i * 2, i * 2 + 2));
        if (g.colors) v.push(...g.colors.slice(i * 4, i * 4 + 4));
        return v;
    };
    /** Parte del polígono con z por debajo (o por encima) del corte. */
    const clip = (poly: number[][], z: number, below: boolean): number[][] => {
        const out: number[][] = [];
        for (let i = 0; i < poly.length; i++) {
            const a = poly[i]!;
            const b = poly[(i + 1) % poly.length]!;
            const da = below ? z - a[2]! : a[2]! - z;
            const db = below ? z - b[2]! : b[2]! - z;
            if (da >= 0) out.push(a);
            if ((da > 0 && db < 0) || (da < 0 && db > 0)) out.push(a.map((x, k) => x + (b[k]! - x) * (da / (da - db))));
        }
        return out;
    };
    const all: number[][] = [];
    const indices: number[] = [];
    const emit = (poly: number[][]): void => {
        if (poly.length < 3) return;
        const base = all.length;
        all.push(...poly);
        for (let i = 1; i + 1 < poly.length; i++) indices.push(base, base + i, base + i + 1);
    };
    for (let t = 0; t < g.indices.length; t += 3) {
        let rest = [vertex(g.indices[t]!), vertex(g.indices[t + 1]!), vertex(g.indices[t + 2]!)];
        const top = Math.max(...rest.map((v) => v[2]!));
        for (let k = 1; k < n && rest.length > 2; k++) {
            const z = (k / n - 0.5) * tile;
            if (z <= Math.min(...rest.map((v) => v[2]!)) + 1e-4) continue;
            if (z >= top - 1e-4) break;
            emit(clip(rest, z, true));
            rest = clip(rest, z, false);
        }
        emit(rest);
    }
    const pick = (from: number, count: number): Float32Array =>
        Float32Array.from(all.flatMap((v) => v.slice(from, from + count)));
    const uvAt = 6;
    const colorAt = g.uvs ? 8 : 6;
    return {
        ...g,
        positions: pick(0, 3),
        normals: pick(3, 3),
        ...(g.uvs ? { uvs: pick(uvAt, 2) } : {}),
        ...(g.colors ? { colors: pick(colorAt, 4) } : {}),
        indices: Uint32Array.from(indices),
    } as Geometry;
}

/**
 * Pieza doblada sobre un arco (se registra la primera vez). `face` es la X local que cae sobre el
 * contorno; el origen de la pieza doblada es el centro del arco.
 */
export function bentPiece(piece: string, bend: Bend, tile: number, face: number, scaleX = 1): string {
    const name = `${piece}~${bend.kind[0]}${bend.radius}x${bend.parts}`;
    if (hasStaticPiece(name)) return name;
    const g = sliced(staticGeometry(piece)!, Math.ceil(Math.PI / 2 / bend.parts / MAX_FACET), tile);
    const { positions, normals } = g;
    const turn = Math.PI / 2 / bend.parts / tile;
    const inner = bend.kind === 'rincon';
    for (let i = 0; i < positions.length; i += 3) {
        const x = (positions[i]! - face) * scaleX;
        const a = positions[i + 2]! * turn * (inner ? -1 : 1);
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        const rho = Math.max(0.02, inner ? bend.radius - x : bend.radius + x) * (inner ? -1 : 1);
        positions[i] = rho * cos;
        positions[i + 2] = rho * sin;
        const nx = normals[i]!;
        const nz = normals[i + 2]!;
        normals[i] = nx * cos - nz * sin;
        normals[i + 2] = nx * sin + nz * cos;
    }
    registerStaticPiece(name, g);
    return name;
}

/** Zona de un rincón que se rellena de roca, en abanico desde el vértice: tapa por arriba. */
export function rinconFan(k: WallCut): Array<[number, number]> {
    const pts: Array<[number, number]> = [[k.p.x, k.p.y]];
    if (!k.round) {
        pts.push([k.p.x + k.u.x * k.du, k.p.y + k.u.y * k.du], [k.p.x + k.v.x * k.dv, k.p.y + k.v.y * k.dv]);
        return pts;
    }
    const n = 10;
    for (let i = 0; i <= n; i++) {
        const a = ((i / n) * Math.PI) / 2;
        const s = k.du * (1 - Math.sin(a));
        const t = k.dv * (1 - Math.cos(a));
        pts.push([k.p.x + k.u.x * s + k.v.x * t, k.p.y + k.u.y * s + k.v.y * t]);
    }
    return pts;
}
