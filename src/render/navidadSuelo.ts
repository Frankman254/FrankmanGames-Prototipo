// ISLA-NAV-01: el suelo de la isla de Navidad pintado en una sola imagen. La malla solo da la forma; aquí van
// la nieve, la arena y los caminos con el borde roto y pisado, sin depender de cuántos vértices haya.
import { Constants, RawTexture, Texture, type Scene } from '@babylonjs/core';
import { NAVIDAD, navidadPisado } from '../world/navidad';

type Rgb = [number, number, number];

/** Metros que el suelo sigue bajo el agua, por fuera del mapa. */
export const SUELO_FUERA = 30;
/** Puntos de imagen por metro. */
const PPM = 4;
/** Lado de la imagen del grano de la nieve. */
const GRANO = 256;

/** Ruido en rejilla que se repite cada `n` puntos: valores 0–1 ya mezclados a tres tamaños. */
function ruidoRepetido(n: number, celdas: readonly number[]): Float32Array {
    const out = new Float32Array(n * n);
    let total = 0;
    celdas.forEach((c, o) => {
        const peso = 1 / (o + 1);
        total += peso;
        const r = new Float32Array(c * c);
        let s = 7919 * (o + 3);
        for (let i = 0; i < r.length; i++) {
            s = (Math.imul(s, 1103515245) + 12345) >>> 0;
            r[i] = ((s >>> 8) & 0xffff) / 0xffff;
        }
        for (let y = 0; y < n; y++)
            for (let x = 0; x < n; x++) {
                const fx = (x / n) * c;
                const fy = (y / n) * c;
                const ix = Math.floor(fx);
                const iy = Math.floor(fy);
                const tx = fx - ix;
                const ty = fy - iy;
                const sx = tx * tx * (3 - 2 * tx);
                const sy = ty * ty * (3 - 2 * ty);
                const x1 = (ix + 1) % c;
                const y1 = (iy + 1) % c;
                const a = r[iy * c + ix]! + (r[iy * c + x1]! - r[iy * c + ix]!) * sx;
                const b = r[y1 * c + ix]! + (r[y1 * c + x1]! - r[y1 * c + ix]!) * sx;
                out[y * n + x] = out[y * n + x]! + (a + (b - a) * sy) * peso;
            }
    });
    for (let i = 0; i < out.length; i++) out[i] = out[i]! / total;
    return out;
}

/** Imagen del suelo entero: `base` es la nieve o la arena y `camino`, la tierra pisada de cada sitio. */
export function pintaSuelo(
    scene: Scene,
    base: (x: number, y: number) => Rgb,
    camino: (x: number, y: number) => Rgb,
): RawTexture {
    const w = NAVIDAD.ancho + 2 * SUELO_FUERA;
    const h = NAVIDAD.fondo + 2 * SUELO_FUERA;
    // Todo se calcula por metro (siete valores) y se afina por punto con ruido.
    const g = w + 1;
    const c = new Float32Array(g * (h + 1) * 7);
    for (let j = 0; j <= h; j++)
        for (let i = 0; i <= w; i++) {
            const x = NAVIDAD.origen.x - SUELO_FUERA + i;
            const y = NAVIDAD.origen.y - SUELO_FUERA + j;
            const k = (j * g + i) * 7;
            c.set(base(x, y), k);
            c.set(camino(x, y), k + 3);
            c[k + 6] = navidadPisado(x, y);
        }
    const N = 256;
    const ruido = ruidoRepetido(N, [16, 43, 101]);
    const W = w * PPM;
    const H = h * PPM;
    const px = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) {
        const j = Math.floor(y / PPM);
        const ty = y / PPM - j;
        for (let x = 0; x < W; x++) {
            const i = Math.floor(x / PPM);
            const tx = x / PPM - i;
            const k = (j * g + i) * 7;
            const q = k + g * 7;
            const a = (1 - tx) * (1 - ty);
            const b = tx * (1 - ty);
            const d = (1 - tx) * ty;
            const e = tx * ty;
            const v = (n: number): number => c[k + n]! * a + c[k + 7 + n]! * b + c[q + n]! * d + c[q + 7 + n]! * e;
            const n = ruido[(y % N) * N + (x % N)]!;
            // El borde del camino lo rompe el ruido: tierra a la vista en el centro, nieve metida por los lados.
            const m = Math.min(1, Math.max(0, (v(6) + (n - 0.5) * 1.1 - 0.3) / 0.3));
            const mezcla = m * m * (3 - 2 * m);
            const luz = 0.95 + 0.1 * n;
            const o = (y * W + x) * 4;
            for (let s = 0; s < 3; s++) {
                const p = v(s);
                px[o + s] = Math.min(255, (p + (v(s + 3) * (0.86 + 0.28 * n) - p) * mezcla) * luz * 255);
            }
            px[o + 3] = 255;
        }
    }
    const t = RawTexture.CreateRGBATexture(px, W, H, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE);
    t.name = 'navidad-suelo-pintado';
    t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
    t.anisotropicFilteringLevel = 4;
    return t;
}

/** Grano fino que se repite: de cerca la nieve no queda como una lámina lisa. R color, G y A relieve. */
export function granoNieve(scene: Scene): RawTexture {
    const r = ruidoRepetido(GRANO, [12, 37, 90, 128]);
    const px = new Uint8Array(GRANO * GRANO * 4);
    const en = (x: number, y: number): number => r[((y + GRANO) % GRANO) * GRANO + ((x + GRANO) % GRANO)]!;
    for (let y = 0; y < GRANO; y++)
        for (let x = 0; x < GRANO; x++) {
            const o = (y * GRANO + x) * 4;
            px[o] = 128 + (en(x, y) - 0.5) * 150;
            px[o + 1] = 128 + (en(x, y + 1) - en(x, y - 1)) * 300;
            px[o + 2] = 128;
            px[o + 3] = 128 + (en(x + 1, y) - en(x - 1, y)) * 300;
        }
    const t = RawTexture.CreateRGBATexture(
        px,
        GRANO,
        GRANO,
        scene,
        true,
        false,
        Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
    );
    t.name = 'navidad-grano';
    t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
    t.uScale = (NAVIDAD.ancho + 2 * SUELO_FUERA) / 7;
    t.vScale = (NAVIDAD.fondo + 2 * SUELO_FUERA) / 7;
    return t;
}
