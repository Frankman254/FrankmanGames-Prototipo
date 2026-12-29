/**
 * MAZ-DISENO-01 (creador, 2026-12-28): las salas dejan de ser siempre rectángulos y cada jefe pelea en
 * una arena con su propia planta. Aquí sólo se decide qué baldosas son suelo; el contorno las redondea
 * después (`dungeonContour.ts`). Lógica pura, sin Babylon.
 */
import type { Rng } from '../core/rng';
import type { ArenaShape } from '../data/dungeonSchema';

export type RoomShape = 'recta' | 'ochavada' | 'redonda' | 'cruz' | 'ele' | 'columnas' | 'natural';

/** 1 = suelo, por filas (`w` columnas). */
export type Mask = Uint8Array;

const fill = (w: number, h: number, on: (c: number, r: number) => boolean): Mask => {
    const m = new Uint8Array(w * h);
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (on(c, r)) m[r * w + c] = 1;
    return m;
};

/** Distancia al centro en unidades de medio lado (1 = tocando el borde). */
const polar = (w: number, h: number, c: number, r: number): { d: number; a: number } => {
    const x = (c + 0.5 - w / 2) / (w / 2);
    const y = (r + 0.5 - h / 2) / (h / 2);
    return { d: Math.hypot(x, y), a: Math.atan2(y, x) };
};

const octagon = (w: number, h: number, cut: number): Mask =>
    fill(w, h, (c, r) => Math.min(c, w - 1 - c) + Math.min(r, h - 1 - r) >= cut);

/** Quita baldosas sueltas (pilares) dejando siempre tres libres alrededor. */
const pillars = (m: Mask, w: number, spots: ReadonlyArray<readonly [number, number]>): Mask => {
    for (const [c, r] of spots) m[Math.round(r) * w + Math.round(c)] = 0;
    return m;
};

/** Formas que caben en una sala de `w`×`h`; la recta siempre cabe. */
export function shapesFor(w: number, h: number, natural: boolean, plain: boolean): RoomShape[] {
    const min = Math.min(w, h);
    const out: RoomShape[] = ['recta'];
    if (min >= 6) out.push('ochavada');
    // Llegadas y estanques: hace falta muro recto para la escalera y orilla ancha para rodear el agua.
    if (plain) return out;
    if (min >= 7) out.push(natural ? 'natural' : 'redonda');
    if (natural && min >= 7) out.push('natural', 'natural');
    if (min >= 9) out.push('cruz');
    if (min >= 8) out.push('ele');
    if (min >= 7 && Math.max(w, h) >= 11) out.push('columnas', 'columnas');
    return out;
}

export function roomMask(shape: RoomShape, w: number, h: number, rng: Rng): Mask {
    const min = Math.min(w, h);
    switch (shape) {
        case 'recta':
            return fill(w, h, () => true);
        case 'ochavada':
            return octagon(w, h, Math.max(1, Math.floor(min / 4)));
        case 'redonda':
            return fill(w, h, (c, r) => polar(w, h, c, r).d <= 1.02);
        case 'cruz': {
            const cw = Math.floor((w - 3) / 3);
            const ch = Math.floor((h - 3) / 3);
            return fill(w, h, (c, r) => Math.min(c, w - 1 - c) >= cw || Math.min(r, h - 1 - r) >= ch);
        }
        case 'ele': {
            const cw = Math.floor((w - 3) / 2);
            const ch = Math.floor((h - 3) / 2);
            const right = rng.chance(0.5);
            const low = rng.chance(0.5);
            return fill(w, h, (c, r) => (right ? w - 1 - c : c) >= cw || (low ? h - 1 - r : r) >= ch);
        }
        case 'columnas': {
            const xs = w >= 11 ? [3, w - 4] : [(w - 1) / 2];
            const ys = h >= 11 ? [3, h - 4] : [Math.floor((h - 1) / 2)];
            return pillars(
                octagon(w, h, 1),
                w,
                xs.flatMap((x) => ys.map((y) => [x, y] as const)),
            );
        }
        case 'natural':
            return blob(w, h, rng, 0.14);
    }
}

/** Mancha irregular: un óvalo con tres ondas de fase al azar. */
function blob(w: number, h: number, rng: Rng, rough: number): Mask {
    const waves = [2, 3, 5].map((n) => ({ n, p: rng.next() * Math.PI * 2, k: rough / Math.sqrt(n / 2) }));
    return fill(w, h, (c, r) => {
        const { d, a } = polar(w, h, c, r);
        return d <= 1.06 - rough + waves.reduce((s, o) => s + Math.cos(a * o.n + o.p) * o.k, 0);
    });
}

/** Planta de la arena de un jefe. Las columnas dejan libres los dos ejes, por donde se entra. */
export function arenaMask(shape: ArenaShape, w: number, h: number, rng: Rng): Mask {
    const cx = (w - 1) / 2;
    const cy = (h - 1) / 2;
    /** Cuatro puntos simétricos a (dx, dy) del centro. */
    const four = (dx: number, dy: number): Array<readonly [number, number]> => [
        [cx - dx, cy - dy],
        [cx + dx, cy - dy],
        [cx - dx, cy + dy],
        [cx + dx, cy + dy],
    ];
    switch (shape) {
        // Claro en flor: cinco pétalos de raíz.
        case 'claro':
            return fill(w, h, (c, r) => {
                const { d, a } = polar(w, h, c, r);
                return d <= 0.88 + 0.14 * Math.cos(a * 5 + Math.PI / 2);
            });
        // Nave de fiesta: larga, con dos hileras de columnas.
        case 'salon': {
            const long = h >= w;
            const n = Math.floor(((long ? h : w) - 7) / 8);
            const spots: Array<readonly [number, number]> = [];
            for (let i = 0; i <= n; i++) {
                const along = 4 + i * 4;
                spots.push(...(long ? four(cx - 3, cy - along + 1) : four(cx - along + 1, cy - 3)));
            }
            return pillars(octagon(w, h, 2), w, spots);
        }
        // Pista de circo: un círculo limpio.
        case 'circo':
            return fill(w, h, (c, r) => polar(w, h, c, r).d <= 1.01);
        // Galería de espejos: un rombo con cuatro columnas.
        case 'espejos':
            return pillars(
                octagon(w, h, Math.floor(Math.min(w, h) / 2) - 2),
                w,
                four(Math.floor(w / 5), Math.floor(h / 5)),
            );
        // Lago helado: orilla irregular y témpanos.
        case 'lago':
            return pillars(blob(w, h, rng, 0.09), w, four(Math.floor(w / 4), Math.floor(h / 4)));
        // Caja de juguetes: cuadrada, con un bloque en cada esquina.
        case 'juguetes':
            return fill(w, h, (c, r) => {
                const x = Math.min(c, w - 1 - c);
                const y = Math.min(r, h - 1 - r);
                return !(x >= 3 && x <= 4 && y >= 3 && y <= 4);
            });
        // Capilla: planta de cruz con brazos anchos.
        case 'capilla': {
            const cw = Math.floor(w / 4);
            const ch = Math.floor(h / 4);
            return fill(w, h, (c, r) => Math.min(c, w - 1 - c) >= cw || Math.min(r, h - 1 - r) >= ch);
        }
        // Plaza escalonada, como el pie de una huaca.
        case 'plaza':
            return pillars(
                octagon(w, h, Math.floor(Math.min(w, h) / 3)),
                w,
                four(Math.floor(w / 4), Math.floor(h / 4)),
            );
        // Caverna.
        case 'caverna':
            return blob(w, h, rng, 0.11);
    }
}
