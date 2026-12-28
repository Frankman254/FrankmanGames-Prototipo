// DANO-02 (creador, 2026-12-28: «icono de critico con mejores animaciones sin tumbar las actuales»):
// avisos de crítico con volumen. Cada pieza es una silueta con fondo, caras de distinta luz y filo claro.
import { CRIT_ART, type Ctx } from './critCanvas';

const M = CRIT_ART / 2;
type P = readonly [number, number];

const path = (c: Ctx, pts: readonly P[]): void => {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
};
const vertical = (c: Ctx, y0: number, y1: number, stops: readonly [number, string][]): CanvasGradient => {
    const g = c.createLinearGradient(0, y0, 0, y1);
    for (const [at, p] of stops) g.addColorStop(at, p);
    return g;
};
const GOLD = [
    [0, 'rgb(255,253,228)'],
    [0.35, 'rgb(255,220,100)'],
    [0.7, 'rgb(246,172,38)'],
    [1, 'rgb(196,96,12)'],
] as const satisfies readonly [number, string][];

/** Silueta con fondo: contorno oscuro, capas hacia abajo y la cara por encima. */
function slab(c: Ctx, pts: readonly P[], depth: number, face: string | CanvasGradient): void {
    c.lineJoin = 'round';
    for (const d of [depth, depth * 0.5, 0]) {
        c.save();
        c.translate(d * 0.45, d);
        path(c, pts);
        c.lineWidth = 26;
        c.strokeStyle = 'rgb(66,22,6)';
        c.stroke();
        c.restore();
    }
    for (let i = depth; i >= 1; i--) {
        const k = i / depth;
        c.save();
        c.translate(i * 0.45, i);
        path(c, pts);
        c.fillStyle = `rgb(${190 - 80 * k},${88 - 44 * k},${16 - 6 * k})`;
        c.fill();
        c.restore();
    }
    path(c, pts);
    c.fillStyle = face;
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = 'rgb(255,250,216)';
    c.stroke();
}

/** Caras de una estrella: cada punta partida en una mitad con luz y otra en sombra. */
export function drawEstrella(c: Ctx): void {
    const at = (i: number): P => {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 ? 100 : 224;
        return [M + Math.cos(a) * r, M - 6 + Math.sin(a) * r];
    };
    const pts = Array.from({ length: 10 }, (_, i) => at(i));
    slab(c, pts, 26, 'rgb(250,190,50)');
    for (let i = 0; i < 10; i++) {
        const a = pts[i]!;
        const b = pts[(i + 1) % 10]!;
        path(c, [[M, M - 6], a, b]);
        // La luz llega de arriba a la izquierda.
        const mx = (a[0] + b[0]) / 2 - M;
        const my = (a[1] + b[1]) / 2 - M;
        const lit = 0.5 + 0.5 * ((-mx * 0.6 - my * 0.8) / Math.hypot(mx, my)) * 0.6 + (i % 2 ? -0.2 : 0.2);
        const v = Math.max(0, Math.min(1, lit));
        c.fillStyle = `rgb(${200 + 55 * v},${104 + 140 * v},${14 + 150 * v * v})`;
        c.fill();
    }
    path(c, pts);
    c.lineWidth = 6;
    c.strokeStyle = 'rgb(255,252,226)';
    c.stroke();
}

/** Rayo grueso partido en dos caras. */
export function drawRayo(c: Ctx): void {
    const pts: P[] = [
        [308, 26],
        [130, 276],
        [240, 276],
        [178, 470],
        [388, 206],
        [272, 206],
        [372, 26],
    ];
    const g = c.createRadialGradient(M, M, 20, M, M, 250);
    g.addColorStop(0, 'rgba(255,226,120,0.75)');
    g.addColorStop(1, 'rgba(255,170,30,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, CRIT_ART, CRIT_ART);
    slab(c, pts, 24, vertical(c, 26, 470, GOLD));
    path(c, [
        [372, 26],
        [272, 206],
        [388, 206],
        [178, 470],
        [262, 236],
        [226, 236],
    ]);
    c.fillStyle = 'rgba(196,84,6,0.38)';
    c.fill();
}

/** Tres zarpazos al rojo con filo de oro. */
export function drawGarra(c: Ctx): void {
    const slash = (x: number, len: number, w: number): P[] => {
        const top: P = [x + 96, M - len];
        const end: P = [x - 96, M + len];
        const pts: P[] = [top];
        for (let i = 1; i < 12; i++) {
            const k = i / 12;
            const bow = Math.sin(k * Math.PI);
            pts.push([top[0] + (end[0] - top[0]) * k + bow * (w + 26), top[1] + (end[1] - top[1]) * k]);
        }
        pts.push(end);
        for (let i = 11; i > 0; i--) {
            const k = i / 12;
            const bow = Math.sin(k * Math.PI);
            pts.push([top[0] + (end[0] - top[0]) * k + bow * 26 - bow * w * 0.35, top[1] + (end[1] - top[1]) * k]);
        }
        return pts;
    };
    for (const [x, len, w] of [
        [118, 168, 40],
        [382, 168, 40],
        [246, 222, 54],
    ] as const) {
        const pts = slash(x, len, w);
        slab(
            c,
            pts,
            16,
            vertical(c, M - len, M + len, [
                [0, 'rgb(255,244,190)'],
                [0.3, 'rgb(255,190,60)'],
                [0.62, 'rgb(240,84,30)'],
                [1, 'rgb(150,20,24)'],
            ]),
        );
    }
}

/** Máscara de diablico: cuernos, ojos de brasa y dientes; dibujo propio. */
export function drawDiablico(c: Ctx): void {
    const mirror = (pts: readonly P[]): P[] => [...pts, ...[...pts].reverse().map(([x, y]): P => [CRIT_ART - x, y])];
    // Rayos de plumas detrás.
    for (let i = 0; i < 11; i++) {
        const a = -Math.PI * (0.06 + (0.88 * i) / 10);
        c.save();
        c.translate(M, 250);
        c.rotate(a);
        c.beginPath();
        c.ellipse(168, 0, 72, 21, 0, 0, Math.PI * 2);
        c.fillStyle = ['rgb(232,58,44)', 'rgb(255,206,72)', 'rgb(40,150,176)'][i % 3]!;
        c.fill();
        c.lineWidth = 9;
        c.strokeStyle = 'rgb(60,18,10)';
        c.stroke();
        c.restore();
    }
    const horn: P[] = [
        [150, 210],
        [96, 160],
        [84, 96],
        [106, 40],
        [122, 104],
        [160, 142],
        [208, 164],
    ];
    const flip = horn.map(([x, y]): P => [CRIT_ART - x, y]);
    const bone = vertical(c, 40, 210, GOLD);
    slab(c, horn, 14, bone);
    slab(c, flip, 14, bone);
    slab(
        c,
        mirror([
            [M, 140],
            [168, 156],
            [128, 220],
            [134, 312],
            [178, 392],
            [M, 440],
        ]),
        22,
        vertical(c, 140, 440, [
            [0, 'rgb(255,112,66)'],
            [0.5, 'rgb(214,34,34)'],
            [1, 'rgb(122,10,28)'],
        ]),
    );
    for (const s of [-1, 1]) {
        path(c, [
            [M + s * 24, 262],
            [M + s * 104, 214],
            [M + s * 100, 270],
            [M + s * 56, 288],
        ]);
        c.fillStyle = vertical(c, 214, 288, GOLD);
        c.fill();
        c.lineWidth = 9;
        c.strokeStyle = 'rgb(60,12,10)';
        c.stroke();
        c.beginPath();
        c.arc(M + s * 68, 256, 11, 0, Math.PI * 2);
        c.fillStyle = 'rgb(50,8,8)';
        c.fill();
    }
    path(c, [
        [M, 262],
        [M - 26, 318],
        [M, 332],
        [M + 26, 318],
    ]);
    c.fillStyle = 'rgba(255,190,90,0.75)';
    c.fill();
    path(c, [
        [168, 338],
        [M, 362],
        [344, 338],
        [314, 398],
        [M, 420],
        [198, 398],
    ]);
    c.fillStyle = 'rgb(46,6,14)';
    c.fill();
    for (let i = 0; i < 6; i++) {
        const x = 188 + i * 27.2;
        const y = 346 + Math.sin((i / 5) * Math.PI) * 14;
        path(c, [
            [x - 12, y],
            [x + 12, y],
            [x, y + (i === 0 || i === 5 ? 46 : 28)],
        ]);
        c.fillStyle = 'rgb(255,250,226)';
        c.fill();
    }
}

/** «¡CRÍTICO!» en letras macizas sobre un estallido, girado en fuga. */
export function drawCartel(c: Ctx, font: { css: string; weight: string }): void {
    const burst: P[] = Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * Math.PI * 2;
        const k = i % 2 ? 0.76 : i % 4 ? 0.92 : 1;
        return [M + Math.cos(a) * 246 * k, M + Math.sin(a) * 128 * k];
    });
    slab(
        c,
        burst,
        12,
        vertical(c, M - 128, M + 128, [
            [0, 'rgb(255,96,58)'],
            [1, 'rgb(150,16,40)'],
        ]),
    );
    const text = '¡CRÍTICO!';
    let px = 120;
    c.font = `${font.weight} ${px}px ${font.css}`;
    px *= Math.min(1, 384 / c.measureText(text).width);
    c.font = `${font.weight} ${px}px ${font.css}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.save();
    c.translate(M, M - 4);
    c.transform(1, -0.13, -0.1, 1, 0, 0);
    const depth = Math.round(px * 0.17);
    c.lineWidth = px * 0.17;
    c.strokeStyle = 'rgb(58,12,10)';
    for (let i = depth; i >= 0; i -= 3) c.strokeText(text, i * 0.6, i);
    for (let i = depth; i >= 1; i--) {
        const k = i / depth;
        c.fillStyle = `rgb(${206 - 90 * k},${104 - 56 * k},${20 - 8 * k})`;
        c.fillText(text, i * 0.6, i);
    }
    c.lineWidth = px * 0.045;
    c.strokeStyle = 'rgb(255,254,236)';
    c.strokeText(text, 0, 0);
    c.fillStyle = vertical(c, -px * 0.42, px * 0.42, GOLD);
    c.fillText(text, 0, 0);
    c.restore();
}
