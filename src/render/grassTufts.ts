// CDX-GRAMA-01: macollas de pasto hechas con las seis matas de Codex (assets/models/grama_matas.glb).
// Cada ejemplar de `hierba` dibuja una macolla de varias matas separadas: tupe el suelo sin
// multiplicar las instancias ni las llamadas de dibujo. Babylon no se importa: es geometría pura.
import type { StaticGeometry } from './staticModels';

/** Una mata dentro de la macolla: pieza, posición en metros, giro y escala. */
export type TuftPlace = readonly [piece: string, x: number, z: number, turn: number, scale: number];

/** Dos macollas distintas; el giro de cada ejemplar da el resto de la variedad. */
export const GRASS_CLUMPS: Readonly<Record<string, readonly TuftPlace[]>> = {
    macolla_a: [
        ['mata_05', 0, 0.02, 0.4, 1.1],
        ['mata_02', 0.34, -0.2, 2.1, 0.95],
        ['mata_04', -0.3, -0.24, 4.0, 0.9],
    ],
    macolla_b: [
        ['mata_05', 0.05, 0.3, 1.2, 1.05],
        ['mata_04', -0.34, -0.06, 3.3, 1],
        ['mata_01', 0.28, -0.26, 0.2, 1],
    ],
};

/** Une varias matas en una sola geometría con vértices y colores propios. */
export function mergeTufts(
    places: readonly TuftPlace[],
    piece: (name: string) => Readonly<StaticGeometry> | undefined,
): StaticGeometry {
    const parts = places.map((place) => {
        const g = piece(place[0]);
        if (!g?.colors) throw new Error(`[pasto] falta la mata ${place[0]} o su color por vértice`);
        return { place, g, colors: g.colors };
    });
    const floats = parts.reduce((n, p) => n + p.g.positions.length, 0);
    const out = {
        positions: new Float32Array(floats),
        normals: new Float32Array(floats),
        uvs: null,
        colors: new Float32Array((floats / 3) * 4),
        indices: new Uint32Array(parts.reduce((n, p) => n + p.g.indices.length, 0)),
    };
    let v = 0;
    let i = 0;
    for (const { place, g, colors } of parts) {
        const [, x, z, turn, scale] = place;
        const c = Math.cos(turn);
        const s = Math.sin(turn);
        for (let k = 0; k < g.positions.length; k += 3) {
            const px = g.positions[k]! * scale;
            const pz = g.positions[k + 2]! * scale;
            out.positions.set([px * c + pz * s + x, g.positions[k + 1]! * scale, pz * c - px * s + z], v * 3 + k);
            const nx = g.normals[k]!;
            const nz = g.normals[k + 2]!;
            out.normals.set([nx * c + nz * s, g.normals[k + 1]!, nz * c - nx * s], v * 3 + k);
        }
        out.colors.set(colors, v * 4);
        for (const index of g.indices) out.indices[i++] = index + v;
        v += g.positions.length / 3;
    }
    return out;
}
