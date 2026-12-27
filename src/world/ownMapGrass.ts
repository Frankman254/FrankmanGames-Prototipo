// El pasto de un mapa propio: donde el suelo está pintado de «pasto» salen matas modeladas encima de la
// tierra, con los mismos bloques del mundo (creador, 2026-12: el pasto son mallas, no una textura). Puro.
import type { RectObstacle } from '../sim/navGrid';
import { BLOCK_METERS, hash, placeBlock, TILE_METERS, type GrassTuft } from './grassBlocks';
import { SUELOS, SUELO_CELDA, type SueloCeldas } from './ownMap';

const PASTO = SUELOS.indexOf('pasto');

/** ¿Está pintado de pasto el punto local (x, z)? Fuera del mapa, no. */
export function isGrass(s: SueloCeldas, x: number, z: number): boolean {
    const cx = Math.floor(x / SUELO_CELDA);
    const cy = Math.floor(z / SUELO_CELDA);
    return cx >= 0 && cy >= 0 && cx < s.cols && cy < s.rows && s.cells[cy * s.cols + cx] === PASTO;
}

/** ¿Toca pasto el trozo de 16 m con esquina local (x0, z0)? */
export function ownTileHasGrass(s: SueloCeldas, x0: number, z0: number): boolean {
    for (let z = z0 + 0.5; z < z0 + TILE_METERS; z++)
        for (let x = x0 + 0.5; x < x0 + TILE_METERS; x++) if (isGrass(s, x, z)) return true;
    return false;
}

/** Matas del trozo en metros locales; `solids` (locales) se quedan sin pasto dentro. */
export function ownGrassTile(s: SueloCeldas, solids: readonly RectObstacle[], x0: number, z0: number): GrassTuft[] {
    const half = TILE_METERS / 2;
    const near = solids.filter(
        (r) => Math.abs(r.x - x0 - half) < half + r.w / 2 && Math.abs(r.y - z0 - half) < half + r.d / 2,
    );
    const out: GrassTuft[] = [];
    for (let cz = z0 + BLOCK_METERS / 2; cz < z0 + TILE_METERS; cz += BLOCK_METERS)
        for (let cx = x0 + BLOCK_METERS / 2; cx < x0 + TILE_METERS; cx += BLOCK_METERS) {
            const style = hash(cx * 0.37, cz * 0.73) > 0.4 ? 'grama_densa' : 'grama_baja';
            for (const t of placeBlock(style, cx, cz, (Math.floor(hash(cx, cz) * 4) * Math.PI) / 2)) {
                if (!isGrass(s, t.x, t.z)) continue;
                // En la orilla con otro suelo, la mitad de las matas: el borde no queda recto.
                const e = 0.4;
                const border =
                    !isGrass(s, t.x + e, t.z) ||
                    !isGrass(s, t.x - e, t.z) ||
                    !isGrass(s, t.x, t.z + e) ||
                    !isGrass(s, t.x, t.z - e);
                if (border && hash(t.x, t.z) > 0.5) continue;
                if (near.some((r) => Math.abs(t.x - r.x) < r.w / 2 + 0.1 && Math.abs(t.z - r.y) < r.d / 2 + 0.1))
                    continue;
                out.push({ ...t, y: 0, tint: 0.92 + 0.16 * hash(t.z, t.x), tone: [1, 1, 1] });
            }
        }
    return out;
}
