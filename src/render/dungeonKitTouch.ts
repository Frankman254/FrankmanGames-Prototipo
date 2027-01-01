// Retoques de las piezas de los kits al leerlas (MAZ-DISENO-02): lo que en el visor de Codex se veía
// bien y con la luz del juego no. No se tocan los GLB.
import { VertexBuffer, type Mesh } from '@babylonjs/core';
import type { StaticGeometry } from './staticModels';

/** El canto del muro solo recibe la luz de ambiente, azulada: sin compensarla salía azul marino. */
const CAP_TINT = [1.72, 1.5, 1.12] as const;

/** La piedra fría lleva el canto casi negro: se confundía con el vacío y no se leía como muro. */
const COLD_CAP_LEAST = 0.52;

/** Tiñe de piedra neutra las caras de un remate que miran arriba. El color ya está en gamma. */
export function warmCap(g: StaticGeometry, cold = false): void {
    if (!g.colors) return;
    for (let v = 0; v < g.colors.length / 4; v++) {
        if (g.normals[v * 3 + 1]! < 0.6) continue;
        const i = v * 4;
        const own = 0.2126 * g.colors[i]! + 0.7152 * g.colors[i + 1]! + 0.0722 * g.colors[i + 2]!;
        // Lo oscuro sube mucho y lo claro, casi nada: conserva el dibujo. Puede pasar de 1; recortarlo lo azulaba.
        const grey = cold ? COLD_CAP_LEAST + own * (1 - COLD_CAP_LEAST) : own;
        const top = cold ? Infinity : 1;
        for (let j = 0; j < 3; j++) g.colors[i + j] = Math.min(top, grey * CAP_TINT[j]!);
    }
}

/** Claridad mínima del fondo de los muros, en fracción de la piedra: al pie quedaba una franja negra. */
const WALL_SHADE_FLOOR = 0.42;

/** Sube lo casi negro de un muro a piedra en sombra. `stone` = color medio del muro en gamma. */
export function liftWallShade(g: StaticGeometry, stone: readonly number[]): void {
    if (!g.colors) return;
    const least = stone.map((s) => s * WALL_SHADE_FLOOR);
    const floor = least[0]! * 0.2126 + least[1]! * 0.7152 + least[2]! * 0.0722;
    for (let i = 0; i < g.colors.length; i += 4) {
        const l = 0.2126 * g.colors[i]! + 0.7152 * g.colors[i + 1]! + 0.0722 * g.colors[i + 2]!;
        if (l < floor) for (let j = 0; j < 3; j++) g.colors[i + j] = least[j]!;
    }
}

/** Aclara las sombras pintadas de una pieza sin tocar sus claros: `power` < 1 levanta sobre todo lo oscuro. */
export function liftDarks(mesh: Mesh, power: number): void {
    const colors = mesh.getVerticesData(VertexBuffer.ColorKind);
    if (!colors) return;
    mesh.setVerticesData(
        VertexBuffer.ColorKind,
        Float32Array.from(colors, (c, i) => (i % 4 === 3 ? c : Math.max(0, c) ** power)),
    );
}

/** Caja girada un cuarto de vuelta o no, en el plano del muro: centro (z, y), medias medidas y hasta dónde asoma. */
interface Slab {
    z: number;
    y: number;
    w: number;
    h: number;
    /** Plano trasero y delantero (m desde el eje del muro). */
    back: number;
    front: number;
    /** Claridad respecto de la piedra. */
    shade: number;
}

/** Nicho de `dz_losa_muro_c`: hueco de 0,75 × 1,6 m que dejaba ver el fondo negro del muro. */
const NICHE: readonly Slab[] = [
    { z: 0, y: 2, w: 0.345, h: 0.77, back: 0.19, front: 0.212, shade: 0.95 },
    // Cruz en relieve y una peana: se lee como lápida de nicho.
    { z: 0, y: 2.16, w: 0.045, h: 0.36, back: 0.21, front: 0.23, shade: 1.3 },
    { z: 0, y: 2.26, w: 0.17, h: 0.045, back: 0.21, front: 0.23, shade: 1.3 },
    { z: 0, y: 1.5, w: 0.24, h: 0.05, back: 0.21, front: 0.23, shade: 1.15 },
];

/** Cierra los nichos vacíos con una lápida por cada cara del muro. `stone` = color de la piedra en gamma. */
export function sealNiches(g: StaticGeometry, stone: readonly number[]): StaticGeometry {
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const quad = (corners: ReadonlyArray<readonly number[]>, n: readonly number[], shade: number): void => {
        const base = (g.positions.length + pos.length) / 3;
        for (const c of corners) {
            pos.push(...c);
            nor.push(...n);
            col.push(...stone.map((s) => Math.min(1, s * shade)), 1);
        }
        // El orden de los vértices sigue a la normal (mano izquierda de Babylon).
        const [a, b, c] = corners as [readonly number[], readonly number[], readonly number[]];
        const u = b.map((q, i) => q - a[i]!);
        const v = c.map((q, i) => q - a[i]!);
        const facing =
            (u[1]! * v[2]! - u[2]! * v[1]!) * n[0]! +
            (u[2]! * v[0]! - u[0]! * v[2]!) * n[1]! +
            (u[0]! * v[1]! - u[1]! * v[0]!) * n[2]!;
        const order = facing < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
        idx.push(...order.map((o) => base + o));
    };
    for (const side of [1, -1])
        for (const s of NICHE) {
            const x0 = s.back * side;
            const x1 = s.front * side;
            const [z0, z1, y0, y1] = [s.z - s.w, s.z + s.w, s.y - s.h, s.y + s.h];
            quad(
                [
                    [x1, y0, z0],
                    [x1, y1, z0],
                    [x1, y1, z1],
                    [x1, y0, z1],
                ],
                [side, 0, 0],
                s.shade,
            );
            quad(
                [
                    [x0, y1, z0],
                    [x1, y1, z0],
                    [x1, y1, z1],
                    [x0, y1, z1],
                ],
                [0, 1, 0],
                s.shade * 1.2,
            );
            quad(
                [
                    [x0, y0, z0],
                    [x1, y0, z0],
                    [x1, y0, z1],
                    [x0, y0, z1],
                ],
                [0, -1, 0],
                s.shade * 0.5,
            );
            quad(
                [
                    [x0, y0, z0],
                    [x1, y0, z0],
                    [x1, y1, z0],
                    [x0, y1, z0],
                ],
                [0, 0, -1],
                s.shade * 0.7,
            );
            quad(
                [
                    [x0, y0, z1],
                    [x1, y0, z1],
                    [x1, y1, z1],
                    [x0, y1, z1],
                ],
                [0, 0, 1],
                s.shade * 0.7,
            );
        }
    const join = (a: Float32Array, b: number[]): Float32Array => {
        const out = new Float32Array(a.length + b.length);
        out.set(a);
        out.set(b, a.length);
        return out;
    };
    const indices = new Uint32Array(g.indices.length + idx.length);
    indices.set(g.indices);
    indices.set(idx, g.indices.length);
    // Las UV del relieve: a escala de la lápida (z, y).
    const uv: number[] = [];
    for (let i = 0; i < pos.length; i += 3) uv.push(pos[i + 2]! / 1.5, pos[i + 1]! / 1.5);
    return {
        positions: join(g.positions, pos),
        normals: join(g.normals, nor),
        colors: g.colors && join(g.colors, col),
        uvs: g.uvs && join(g.uvs, uv),
        indices,
    };
}
