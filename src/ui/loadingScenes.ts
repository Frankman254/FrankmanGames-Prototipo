// Escenas cinematográficas de la pantalla de carga: Piedra Pintada, Carta de los Dos Mares y Faro
// de Iguanera. Dibujo original de Codex (`work/codex-identidad-carga/cinematicas/cargas.js`), portado
// a TypeScript. Aquí sólo se dibuja un fotograma; el ritmo lo lleva `loadingStage.ts` con el avance
// real de la carga, así que la espera aguanta lo que haga falta y el remate sale cuando está listo.
import { tr } from '../i18n';
import pedestalUrl from '/assets/art/carga/escenas/pedestal.webp?url';
import cristalUrl from '/assets/art/carga/escenas/cristal.webp?url';
import rosaUrl from '/assets/art/carga/escenas/rosa.webp?url';

export { rosaUrl };
export type CanvasScene = 'piedra' | 'carta' | 'faro';

export interface SceneFrame {
    /** Segundos desde que se puso la pantalla. */
    time: number;
    /** 0–1: avance de la carga. */
    progress: number;
    /** 0–1: entrada de la escena. */
    enter: number;
    /** 0–1: energía acumulada con el avance. */
    charge: number;
    /** 0–1: remate, cuando la carga ha terminado. */
    arrival: number;
}

const TAU = Math.PI * 2;
/** Medida de las capas de la piedra y puntos donde se apoyan los efectos (render de Blender). */
const stoneAspect = 1120 / 830;
const ANCHORS = { cristal: [0.50184, 0.45804], piso: [0.5, 0.64477] } as const;
/** Medida de las ilustraciones de fondo: la linterna del faro se busca sobre ellas. */
const IMAGE = [1920, 1080] as const;

const picture = (src: string): HTMLImageElement => {
    const img = new Image();
    img.src = src;
    return img;
};

export interface ScenePainter {
    resize(width: number, height: number, density: number): void;
    draw(scene: CanvasScene, frame: SceneFrame, destination: string): void;
}

export function scenePainter(canvas: HTMLCanvasElement): ScenePainter | null {
    const context = canvas.getContext('2d');
    if (!context) return null;
    const ctx = context;
    const base = picture(pedestalUrl);
    const gem = picture(cristalUrl);
    const compass = picture(rosaUrl);
    let width = 1;
    let height = 1;
    let u = 1;
    let density = 1;

    const unit = (value: number): number => Math.min(1, Math.max(0, value));
    const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
    const smooth = (value: number): number => {
        const x = unit(value);
        return x * x * (3 - 2 * x);
    };
    const ease = (value: number): number => 1 - Math.pow(1 - unit(value), 3);
    const rand = (n: number): number => {
        const v = Math.sin(n * 619.73 + 1.74) * 9713.441;
        return v - Math.floor(v);
    };
    const dots: [number, number, number, number][] = Array.from({ length: 76 }, (_, i) => [
        rand(i * 7),
        rand(i * 7 + 1),
        rand(i * 7 + 2),
        rand(i * 7 + 3),
    ]);

    function radial(x: number, y: number, r: number, color: string, strength: number, colorEdge = color): void {
        r = Math.max(1, r);
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
        gradient.addColorStop(0, 'rgba(' + color + ',' + unit(strength) + ')');
        gradient.addColorStop(0.29, 'rgba(' + colorEdge + ',' + unit(strength * 0.31) + ')');
        gradient.addColorStop(1, 'rgba(' + colorEdge + ',0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    function ellipse(
        x: number,
        y: number,
        r: number,
        h: number,
        start: number,
        end: number,
        color: string,
        width: number,
    ): void {
        ctx.beginPath();
        ctx.ellipse(x, y, Math.max(1, r), Math.max(1, h), 0, start, end);
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.stroke();
    }

    function line(points: [number, number][], color: string, thickness: number): void {
        ctx.beginPath();
        points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.strokeStyle = color;
        ctx.lineWidth = thickness;
        ctx.stroke();
    }

    function ring(
        x: number,
        y: number,
        r: number,
        flat: number,
        color: string,
        width: number,
        rotation = 0,
        count = 4,
        open = 0.3,
    ): void {
        for (let i = 0; i < count; i++) {
            const a = rotation + (i * TAU) / count;
            ellipse(x, y, r, r * flat, a, a + (TAU / count) * (1 - open), color, width);
        }
    }

    function drawStone(frame: SceneFrame): void {
        const { time, enter, charge, arrival } = frame;
        const scale = mix(0.92, 1.0, ease(time / 1.3)) * (1 + 0.046 * arrival);
        const w = Math.min(width * 0.64, height * 1.16) * scale;
        const h = w / stoneAspect;
        const x = width * 0.688 - w * 0.5,
            y = height * 0.558 - h * 0.54;
        const anchors = ANCHORS;
        const cx = x + w * anchors.cristal[0],
            cy = y + h * anchors.cristal[1];
        const fx = x + w * anchors.piso[0],
            fy = y + h * anchors.piso[1];
        const lift = (Math.sin(time * 1.7) * 0.008 - 0.045 * charge - 0.067 * arrival) * height;
        const a = enter * (0.29 + 0.71 * charge);
        ctx.save();
        ctx.globalAlpha = enter;
        ctx.save();
        ctx.translate(fx, fy + h * 0.143);
        ctx.scale(1, 0.37);
        radial(0, 0, w * 0.465, '1,6,8', 0.76);
        ctx.restore();
        radial(cx, cy, w * 0.43, '47,163,159', 0.26 * a, '13,173,190');
        if (base.complete && base.naturalWidth) ctx.drawImage(base, x, y, w, h);
        ring(
            fx,
            fy + h * 0.078,
            w * 0.314,
            0.243,
            'rgba(68,247,231,' + 0.28 * a + ')',
            u * 0.003,
            time * 0.31,
            5,
            0.17,
        );
        ring(
            fx,
            fy + h * 0.085,
            w * 0.278,
            0.24,
            'rgba(219,255,238,' + 0.65 * a + ')',
            u * 0.00135,
            -time * 0.39,
            8,
            0.44,
        );
        ring(
            fx,
            fy + h * 0.083,
            w * (0.342 + arrival * 0.09),
            0.265,
            'rgba(48,225,214,' + 0.36 * a * (1 - 0.5 * arrival) + ')',
            u * 0.00245,
            time * 0.43,
            6,
            0.15,
        );
        for (let i = 0; i < 3; i++) {
            const phase = (time * 0.38 + i / 3) % 1;
            const twist = time * 0.9 + i * 2.094;
            const p: [number, number][] = [];
            for (let j = 0; j < 33; j++) {
                const q = j / 32,
                    angle = twist + q * 2.3;
                const rad = w * (0.28 - 0.17 * q);
                p.push([cx + Math.cos(angle) * rad, fy + Math.sin(angle) * rad * 0.29 - (q + phase * 0.27) * h * 0.36]);
            }
            ctx.save();
            ctx.shadowBlur = u * 0.017 * density;
            ctx.shadowColor = '#64f5f5';
            line(p, 'rgba(98,252,243,' + 0.45 * a + ')', u * 0.0022);
            ctx.restore();
        }
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const g = ctx.createLinearGradient(cx, cy + h * 0.21, cx, cy - h * 0.43);
        g.addColorStop(0, 'rgba(105,255,225,0)');
        g.addColorStop(0.25, 'rgba(125,255,237,' + a * 0.25 + ')');
        g.addColorStop(0.47, 'rgba(167,252,240,' + a * 0.2 + ')');
        g.addColorStop(1, 'rgba(106,229,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.057, fy + h * 0.068);
        ctx.lineTo(cx - w * (0.13 + 0.03 * arrival), cy - h * 0.46);
        ctx.lineTo(cx + w * (0.117 + 0.05 * arrival), cy - h * 0.46);
        ctx.lineTo(cx + w * 0.052, fy + h * 0.068);
        ctx.closePath();
        ctx.fill();
        radial(cx, cy + lift, w * (0.117 + 0.12 * arrival), '165,255,229', (0.4 + 0.23 * arrival) * a, '42,242,214');
        ctx.restore();
        if (gem.complete && gem.naturalWidth) {
            ctx.save();
            ctx.shadowColor = 'rgba(82,252,240,.72)';
            ctx.shadowBlur = u * (0.012 + 0.027 * a) * density;
            ctx.drawImage(gem, x, y + lift, w, h);
            ctx.restore();
        }
        for (let i = 0; i < dots.length; i++) {
            const [a0, b0, c0, d0] = dots[i]!;
            const p = (time * (0.19 + c0 * 0.18) + a0) % 1,
                angle = b0 * TAU + time * (0.4 + c0 * 0.72) + p * 1.7;
            const rad = w * (0.33 - 0.273 * p) * (0.64 + d0 * 0.43);
            const px = cx + Math.cos(angle) * rad,
                py = fy + Math.sin(angle) * rad * 0.29 - p * h * 0.68;
            const radius = u * (0.0015 + 0.0026 * c0);
            const glow = Math.sin(p * Math.PI) * a * (0.4 + 0.48 * d0);
            ctx.fillStyle = 'rgba(154,255,234,' + glow + ')';
            if (i % 4 === 0) radial(px, py, radius * 5, '97,255,240', glow * 0.43);
            ctx.fillRect(px, py, radius, radius * 1.5);
        }
        if (arrival > 0.001) {
            const r = w * (0.2 + 0.26 * arrival);
            ring(
                fx,
                fy + h * 0.068,
                r,
                0.28,
                'rgba(197,255,245,' + Math.sin(arrival * Math.PI) * 0.9 + ')',
                u * 0.0027,
                0,
                1,
                0,
            );
            radial(cx, cy + lift, w * 0.31, '138,255,222', 0.27 * Math.sin(arrival * Math.PI), '26,239,252');
        }
        ctx.restore();
    }

    const coast = new Path2D(
        'M34 145 C88 123 122 87 169 88 C221 83 259 116 305 118 C349 121 382 92 426 98 C476 100 505 129 539 147 C560 160 584 156 612 157 C643 157 670 177 697 197 L694 268 C658 270 619 241 591 226 C568 213 546 228 531 239 C507 254 463 263 451 238 C434 210 462 188 438 168 C418 152 397 173 364 177 C328 184 304 174 289 182 C273 198 290 213 270 239 C254 253 208 246 214 224 C220 204 193 181 170 179 C130 164 85 188 44 184 Z',
    );
    const trail: [number, number][] = [
        [116, 154],
        [175, 128],
        [248, 153],
        [305, 150],
        [375, 138],
        [418, 132],
        [468, 151],
        [521, 177],
        [562, 185],
    ];
    const route: [number, number][] = [trail[0]!];
    const distances: number[] = [0];
    for (let i = 0; i < trail.length - 1; i++) {
        const a = trail[Math.max(0, i - 1)]!,
            b = trail[i]!,
            c = trail[i + 1]!,
            d = trail[Math.min(trail.length - 1, i + 2)]!;
        for (let sample = 1; sample <= 12; sample++) {
            const t = sample / 12;
            const axis = (k: 0 | 1): number =>
                0.5 *
                (2 * b[k] +
                    (c[k] - a[k]) * t +
                    (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
                    (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t * t * t);
            const next: [number, number] = [axis(0), axis(1)];
            const previous = route.at(-1)!;
            distances.push(distances.at(-1)! + Math.hypot(next[0] - previous[0], next[1] - previous[1]));
            route.push(next);
        }
    }
    const arcTrail = new Path2D();
    route.forEach(([x, y], i) => (i ? arcTrail.lineTo(x, y) : arcTrail.moveTo(x, y)));

    function chartTitle(text: string, x: number, y: number, size: number, fill: string): void {
        ctx.font = size + 'px Georgia';
        ctx.fillStyle = fill;
        ctx.fillText(text, x, y);
    }

    function drawChart(frame: SceneFrame, destination: string): void {
        const { time, enter, progress, arrival } = frame;
        const s = Math.min((width * 0.53) / 720, (height * 0.65) / 398) * mix(0.976, 1, ease(time / 0.9));
        const x = width * 0.079,
            y = height * 0.19;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s, s);
        ctx.globalAlpha = enter;
        const sea = ctx.createLinearGradient(0, 0, 720, 395);
        sea.addColorStop(0, '#172c2a');
        sea.addColorStop(0.52, '#203732');
        sea.addColorStop(1, '#172b29');
        ctx.shadowColor = '#101915';
        ctx.shadowBlur = 16 * s * density;
        ctx.fillStyle = sea;
        ctx.fillRect(-12, -14, 720, 397);
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#debc7daa';
        ctx.lineWidth = 1;
        ctx.strokeRect(-12, -14, 720, 397);
        ctx.strokeStyle = '#c7ac6a52';
        ctx.strokeRect(-5, -7, 706, 383);
        ctx.save();
        ctx.beginPath();
        ctx.rect(-3, -5, 702, 379);
        ctx.clip();
        for (let x0 = 24; x0 < 708; x0 += 34)
            line(
                [
                    [x0, -9],
                    [x0, 380],
                ],
                'rgba(192,178,127,.16)',
                1,
            );
        for (let y0 = 21; y0 < 377; y0 += 33)
            line(
                [
                    [-10, y0],
                    [708, y0],
                ],
                'rgba(192,178,127,.16)',
                1,
            );
        ctx.setLineDash([5, 8]);
        ellipse(386, 172, 384, 147, 0.08, 3.11, 'rgba(211,188,134,.22)', 1);
        ellipse(371, 202, 295, 110, 3.08, 6.2, 'rgba(211,188,134,.20)', 1);
        ctx.setLineDash([]);
        const land = ctx.createLinearGradient(0, 85, 0, 260);
        land.addColorStop(0, '#8d9161');
        land.addColorStop(0.54, '#687b57');
        land.addColorStop(1, '#506849');
        ctx.fillStyle = land;
        ctx.fill(coast);
        ctx.save();
        ctx.clip(coast);
        for (let i = 0; i < 132; i++) {
            const j = rand(i * 3 + 221),
                k = rand(i * 3 + 222),
                c = rand(i * 3 + 223),
                d = rand(i * 3 + 224);
            const x0 = 24 + j * 678,
                y0 = 87 + k * 189;
            line(
                [
                    [x0, y0 + 5],
                    [x0 + 6 + c * 6, y0 - 4 * d],
                    [x0 + 13 + c * 9, y0 + 5],
                ],
                'rgba(210,206,151,.19)',
                0.65,
            );
        }
        ctx.restore();
        ctx.strokeStyle = '#cfc38e';
        ctx.lineWidth = 2.0;
        ctx.stroke(coast);
        for (const p of [
            [455, 63, 7],
            [470, 74, 4],
            [514, 89, 6],
            [560, 104, 5],
            [579, 114, 4],
            [526, 288, 7],
            [513, 300, 4],
            [546, 301, 6],
            [475, 305, 4],
            [330, 242, 3],
        ] as [number, number, number][]) {
            ellipse(p[0], p[1], p[2], p[2] * 0.58, 0, TAU, '#a99e6e', 1);
        }
        chartTitle(tr('MAR CARIBE'), 295, 65, 16, '#ded2a4ba');
        chartTitle(tr('OCÉANO PACÍFICO'), 148, 311, 17, '#ded2a4ba');
        ctx.save();
        ctx.setLineDash([3, 9]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#f3d99286';
        ctx.stroke(arcTrail);
        ctx.restore();
        const travel = progress;
        const pos = routeAt(travel);
        const length = distances.at(-1)! * travel;
        ctx.save();
        ctx.strokeStyle = '#e4b760a6';
        ctx.lineWidth = 9;
        ctx.setLineDash([length, 690]);
        ctx.shadowColor = '#ffd86e';
        ctx.shadowBlur = 6 * density;
        ctx.stroke(arcTrail);
        ctx.lineWidth = 2.15;
        ctx.strokeStyle = '#fff1b6';
        ctx.stroke(arcTrail);
        ctx.restore();
        // El trazado es un dibujo, no un mapa: sólo se rotula la llegada, con el destino de verdad.
        for (const [px, py, tag, dx, dy] of [
            [116, 154, '', 0, 0],
            [562, 185, destination, 8, -35],
        ] as [number, number, string, number, number][]) {
            ellipse(px, py, 7, 7, 0, TAU, '#fff0c6', 1.5);
            ctx.fillStyle = '#e4be78';
            ctx.fillRect(px - 2, py - 2, 4, 4);
            if (tag) chartTitle(tag, Math.min(px + dx, 690 - tag.length * 9), py + dy, 18, '#f3dba7');
        }
        radial(pos[0], pos[1], 56 + 28 * arrival, '255,214,123', 0.5, '229,157,55');
        for (let i = 0; i < 3; i++) {
            const p = (time * 0.51 + i / 3) % 1;
            ellipse(pos[0], pos[1], 7 + p * 31, 7 + p * 31, 0, TAU, 'rgba(255,222,155,' + (1 - p) * 0.6 + ')', 1.2);
        }
        ctx.fillStyle = '#fff3c6';
        ctx.beginPath();
        ctx.arc(pos[0], pos[1], 5 + 2 * arrival, 0, TAU);
        ctx.fill();
        if (compass.complete && compass.naturalWidth) {
            ctx.save();
            ctx.translate(625, 315);
            ctx.rotate(-0.12 + time * 0.026);
            ctx.drawImage(compass, -40, -40, 80, 80);
            ctx.restore();
        }
        for (let j = 0; j < 20; j++) {
            const [a, b, c, d] = dots[j]!;
            const p = (time * 0.24 + a) % 1;
            const o = routeAt(unit(travel - p * 0.25));
            radial(o[0] + (b - 0.5) * 31, o[1] - p * (32 + c * 24), 4 + d * 5, '255,235,163', 0.4 * (1 - p));
        }
        ctx.restore();
        ctx.restore();
    }

    function routeAt(progress: number): [number, number] {
        const total = distances.at(-1)! * unit(progress);
        const idx = Math.max(
            1,
            distances.findIndex((x) => x >= total),
        );
        const d0 = distances[idx - 1]!;
        const blend = (total - d0) / (distances[idx]! - d0);
        const p0 = route[idx - 1]!,
            p1 = route[idx]!;
        return [mix(p0[0], p1[0], blend), mix(p0[1], p1[1], blend)];
    }

    function drawLighthouse(frame: SceneFrame): void {
        const { time, enter, charge, arrival } = frame;
        const [x, y] = imagePoint(0.83, 0.107);
        const dist = Math.max(width, height) * 0.91;
        const speed = 0.72,
            wave = Math.sin(time * speed - 0.72);
        const angle = Math.PI + wave * 0.47 + 0.02;
        const openness = mix(0.053, 0.135, charge) + 0.025 * arrival;
        const a = (0.28 + 0.42 * charge) * enter;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        radial(x, y, u * 0.173, '255,192,111', 0.43 * enter, '232,136,72');
        radial(x, y, u * 0.076, '255,228,156', 0.82 * enter, '255,155,69');
        for (let i = 0; i < 7; i++) {
            const narrow = (1 - i * 0.125) * openness;
            const grad = ctx.createLinearGradient(x, y, x + Math.cos(angle) * dist, y + Math.sin(angle) * dist);
            grad.addColorStop(0, 'rgba(255,223,155,' + (a * 0.75) / 7 + ')');
            grad.addColorStop(0.45, 'rgba(246,202,136,' + (a * 0.57) / 7 + ')');
            grad.addColorStop(1, 'rgba(237,195,144,0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.arc(x, y, dist, angle - narrow, angle + narrow);
            ctx.closePath();
            ctx.fill();
        }
        for (let i = 0; i < 38; i++) {
            const [j, k, c, d] = dots[i]!,
                t = (time * (0.13 + c * 0.22) + j) % 1;
            const far = (0.035 + 0.79 * k) * dist,
                alpha = unit(1 - far / dist);
            const spread = (c - 0.5) * openness * 1.46;
            const px = x + Math.cos(angle + spread) * far,
                py = y + Math.sin(angle + spread) * far + t * u * 0.026;
            radial(px, py, u * (0.0035 + d * 0.005), '255,232,176', alpha * a * (1 - t) * 0.52);
        }
        const len = u * (0.017 + 0.017 * charge + 0.022 * arrival);
        line(
            [
                [x - len, y],
                [x + len, y],
            ],
            'rgba(255,238,188,' + enter * 0.78 + ')',
            u * 0.0018,
        );
        line(
            [
                [x, y - len * 0.62],
                [x, y + len * 0.62],
            ],
            'rgba(255,238,188,' + enter * 0.75 + ')',
            u * 0.00145,
        );
        ctx.fillStyle = 'rgba(255,247,210,' + enter * 0.91 + ')';
        ctx.beginPath();
        ctx.arc(x, y, u * 0.0033, 0, TAU);
        ctx.fill();
        ctx.restore();
        if (arrival > 0.002) {
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            radial(x, y, width * 0.244, '255,216,148', 0.22 * Math.sin(arrival * Math.PI), '239,167,82');
            ctx.restore();
        }
    }

    /** Punto de la ilustración de fondo (0–1) en la pantalla, con el mismo recorte que `cover`. */
    function imagePoint(x: number, y: number): [number, number] {
        const s = Math.max(width / IMAGE[0], height / IMAGE[1]);
        return [(width - IMAGE[0] * s) * 0.5 + x * IMAGE[0] * s, (height - IMAGE[1] * s) * 0.5 + y * IMAGE[1] * s];
    }

    return {
        resize(w, h, d) {
            width = w;
            height = h;
            density = d;
            u = Math.min(width, height * 1.81);
            canvas.width = Math.max(1, Math.round(w * d));
            canvas.height = Math.max(1, Math.round(h * d));
        },
        draw(scene, frame, destination) {
            ctx.setTransform(density, 0, 0, density, 0, 0);
            ctx.clearRect(0, 0, width, height);
            if (scene === 'piedra') drawStone(frame);
            else if (scene === 'carta') drawChart(frame, destination);
            else drawLighthouse(frame);
        },
    };
}
