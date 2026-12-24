// CREADOR-02 (creador, 2026-12-24: «no solo una pantalla en negro con textos raros»): imagen del
// naufragio que abre la partida nueva. Todo se dibuja aquí con código propio, menos el despertar,
// que usa la lámina de Iguanera de la pantalla de carga. Un plano por cada frase de
// `data/rpg/rumbo.json`; los textos no se tocan.
import coast from '/assets/art/carga/iguanera.jpg?url';

/** Plano que toca a cada frase; la última siempre es el despertar aunque cambie el número. */
export type ShipwreckShot = 'sea' | 'reef' | 'sinking' | 'voice' | 'shore';
export function shotFor(index: number, total: number): ShipwreckShot {
    if (index >= total - 1) return 'shore';
    return (['sea', 'reef', 'sinking', 'voice'] as const)[Math.min(3, Math.max(0, index))]!;
}

type Ctx = CanvasRenderingContext2D;
/** Lienzo de dibujo: se estira a la ventana, así cuesta lo mismo en cualquier pantalla. */
const W = 1280;
const H = 720;
/** Segundos que tarda un plano en oscurecerse y el siguiente en aparecer. */
const DIP = 0.45;

/** Azar fijo por índice: la misma roca y la misma burbuja en cada fotograma. */
const rnd = (i: number): number => {
    const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
};

const vertical = (c: Ctx, y0: number, y1: number, ...stops: string[]): CanvasGradient => {
    const g = c.createLinearGradient(0, y0, 0, y1);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    return g;
};
const glow = (c: Ctx, x: number, y: number, r: number, color: string, alpha: number): void => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${color},${alpha})`);
    g.addColorStop(0.4, `rgba(${color},${alpha * 0.35})`);
    g.addColorStop(1, `rgba(${color},0)`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
};

/** Altura de una ola: tres senos que no se repiten a la vista. */
const swell = (x: number, t: number, layer: number, amp: number): number =>
    amp *
    (Math.sin(x * 0.0052 + t * 0.7 + layer * 1.9) * 0.6 +
        Math.sin(x * 0.0117 - t * 0.95 + layer * 4.1) * 0.28 +
        Math.sin(x * 0.031 + t * 1.6 + layer * 2.3) * 0.08);

function sky(c: Ctx, t: number, storm: number): void {
    c.fillStyle = vertical(c, 0, H * 0.62, '#050b14', '#0d2233', storm > 0.5 ? '#1d3a45' : '#2a5560');
    c.fillRect(0, 0, W, H);
    const moon = 1 - storm * 0.65;
    glow(c, W * 0.7, H * 0.2, 330, '190,222,224', 0.5 * moon);
    c.fillStyle = `rgba(232,240,226,${0.9 * moon})`;
    c.beginPath();
    c.arc(W * 0.7, H * 0.2, 30, 0, Math.PI * 2);
    c.fill();
    // Nubes: manchas alargadas que cruzan despacio por delante de la luna.
    for (let i = 0; i < 26; i++) {
        const x = ((rnd(i) * 1.5 * W + t * (9 + rnd(i + 40) * 16) * (1 + storm)) % (W * 1.5)) - W * 0.25;
        const y = H * (0.02 + rnd(i + 80) * 0.4);
        const r = 110 + rnd(i + 120) * 190;
        c.save();
        c.translate(x, y);
        c.scale(1.7, 0.32);
        glow(c, 0, 0, r, storm > 0.5 ? '14,25,34' : '16,34,46', 0.95);
        c.restore();
    }
}

/** Una capa de mar de lado a lado, con la cresta iluminada por la luna. */
function wave(c: Ctx, t: number, layer: number, base: number, amp: number, top: string, bottom: string, foam: number): void {
    c.beginPath();
    c.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) c.lineTo(x, base + swell(x, t, layer, amp));
    c.lineTo(W, H);
    c.closePath();
    c.fillStyle = vertical(c, base - amp, Math.min(H, base + 190), top, bottom);
    c.fill();
    // Espuma: trazos cortos sólo donde la ola sube.
    c.lineCap = 'round';
    for (let x = 0; x < W; x += 16) {
        const y = base + swell(x, t, layer, amp);
        const crest = Math.max(0, -(y - base) / amp - 0.12);
        if (crest <= 0) continue;
        const moonlit = Math.exp(-(((x - W * 0.7) / 260) ** 2));
        c.strokeStyle = `rgba(214,236,232,${Math.min(0.75, crest * foam * (0.5 + moonlit))})`;
        c.lineWidth = 1 + crest * 2.4;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 16, base + swell(x + 16, t, layer, amp));
        c.stroke();
    }
}

/** La lancha a contraluz: casco, toldilla y un farol en la popa. */
function launch(c: Ctx, x: number, y: number, size: number, tilt: number, light: number): void {
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    c.scale(size, size);
    if (light > 0) glow(c, -44, -34, 120, '255,190,104', 0.6 * light);
    c.fillStyle = '#071015';
    c.beginPath();
    c.moveTo(-72, -14);
    c.quadraticCurveTo(-66, 16, -40, 18);
    c.lineTo(38, 18);
    c.quadraticCurveTo(66, 12, 86, -24);
    c.quadraticCurveTo(48, -10, -72, -14);
    c.fill();
    c.strokeStyle = 'rgba(178,212,212,0.55)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-72, -14);
    c.quadraticCurveTo(48, -10, 86, -24);
    c.stroke();
    c.strokeStyle = '#071015';
    c.lineWidth = 3.4;
    c.beginPath();
    for (const px of [-22, 22]) {
        c.moveTo(px, -10);
        c.lineTo(px, -44);
    }
    c.moveTo(-44, -10);
    c.lineTo(-44, -40);
    c.stroke();
    c.fillStyle = '#0b171c';
    c.beginPath();
    c.moveTo(-32, -42);
    c.quadraticCurveTo(0, -54, 34, -44);
    c.lineTo(34, -39);
    c.lineTo(-32, -38);
    c.fill();
    // Dos siluetas: quien va al timón y el jugador.
    c.fillStyle = '#050c10';
    for (const [px, k] of [
        [-54, 1],
        [6, 0.9],
    ] as const) {
        c.beginPath();
        c.arc(px, -14 - 20 * k, 5.4 * k, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.ellipse(px, -14 - 4 * k, 7.4 * k, 13 * k, 0, 0, Math.PI * 2);
        c.fill();
    }
    if (light > 0) {
        c.fillStyle = `rgba(255,222,160,${light})`;
        c.beginPath();
        c.arc(-44, -34, 4, 0, Math.PI * 2);
        c.fill();
    }
    c.restore();
}

function rain(c: Ctx, t: number, strength: number): void {
    c.strokeStyle = `rgba(190,218,224,${0.24 * strength})`;
    c.lineWidth = 1.1;
    c.beginPath();
    for (let i = 0; i < 230; i++) {
        const speed = 900 + rnd(i) * 500;
        const y = ((rnd(i + 300) * H + t * speed) % (H + 60)) - 30;
        const x = ((rnd(i + 600) * (W + 300) - t * speed * 0.24) % (W + 300)) + (rnd(i + 600) * (W + 300) < t * speed * 0.24 ? W + 150 : 0);
        c.moveTo(x, y);
        c.lineTo(x - 6, y + 24);
    }
    c.stroke();
}

/** Arrecife: colmillos de roca con el lado de la luna aclarado. */
function rocks(c: Ctx, x0: number, base: number, width: number, height: number, seed: number): void {
    const n = 7;
    for (let i = 0; i < n; i++) {
        const cx = x0 + (i / (n - 1)) * width;
        const hh = height * (0.35 + 0.65 * rnd(seed + i));
        const ww = (width / n) * (0.9 + rnd(seed + i + 20));
        const lean = (rnd(seed + i + 50) - 0.5) * ww * 0.6;
        const top = base - hh;
        c.fillStyle = vertical(c, top, base + 20, '#16262c', '#04090c');
        c.beginPath();
        c.moveTo(cx - ww, base + 60);
        c.lineTo(cx - ww * 0.55, base - hh * 0.45);
        c.lineTo(cx - ww * 0.2 + lean, top + hh * 0.12);
        c.lineTo(cx + lean, top);
        c.lineTo(cx + ww * 0.35 + lean * 0.5, base - hh * 0.55);
        c.lineTo(cx + ww, base + 60);
        c.fill();
        c.fillStyle = 'rgba(150,190,194,0.16)';
        c.beginPath();
        c.moveTo(cx + lean, top);
        c.lineTo(cx + ww * 0.35 + lean * 0.5, base - hh * 0.55);
        c.lineTo(cx + ww * 0.8, base + 40);
        c.lineTo(cx + ww * 0.12, base - hh * 0.3);
        c.fill();
    }
}

function seaShot(c: Ctx, t: number, storm: number): void {
    sky(c, t, storm);
    // Relámpago: dos golpes cortos cada pocos segundos.
    const beat = (t + 4.4) % 5.6;
    const flash = storm > 0.5 ? Math.max(0, 1 - Math.abs(beat - 0.1) * 11) + 0.6 * Math.max(0, 1 - Math.abs(beat - 0.32) * 9) : 0;
    if (flash > 0) {
        glow(c, W * 0.3, H * 0.12, 620, '206,228,240', 0.75 * flash);
        c.strokeStyle = `rgba(240,248,255,${flash})`;
        c.lineWidth = 2.4;
        c.beginPath();
        c.moveTo(W * 0.27, 0);
        for (let i = 1; i <= 8; i++) c.lineTo(W * 0.27 + (rnd(i + 900) - 0.4) * 60, (H * 0.44 * i) / 8);
        c.stroke();
    }
    const amp = 14 + storm * 16;
    wave(c, t * 0.7, 0, H * 0.47, amp * 0.5, '#3a6a70', '#12303a', 0.5);
    wave(c, t * 0.8, 1, H * 0.52, amp * 0.8, '#27545c', '#0d2630', 0.6);
    if (storm > 0.5) {
        rocks(c, W * 0.02, H * 0.6, W * 0.27, 230, 11);
        rocks(c, W * 0.76, H * 0.6, W * 0.26, 250, 37);
    }
    const bx = storm > 0.5 ? W * (0.47 + 0.02 * Math.sin(t * 0.5)) : W * (0.34 + 0.012 * t);
    const layer = 2;
    const by = H * 0.6 + swell(bx, t * 0.95, layer, amp * 1.25);
    const slope = (swell(bx + 40, t * 0.95, layer, amp * 1.25) - swell(bx - 40, t * 0.95, layer, amp * 1.25)) / 80;
    launch(c, bx, by - 4, storm > 0.5 ? 1.25 : 0.95, slope * 1.2, 0.85 + 0.15 * Math.sin(t * 7));
    wave(c, t * 0.95, layer, H * 0.6, amp * 1.25, '#1c454e', '#091c25', 0.7);
    wave(c, t * 1.1, 3, H * 0.71, amp * 1.8, '#123640', '#061219', 0.85);
    wave(c, t * 1.25, 4, H * 0.86, amp * 2.3, '#0b2630', '#03090d', 1);
    if (storm > 0) rain(c, t, storm);
}

function deepShot(c: Ctx, t: number, voice: boolean): void {
    const g = voice ? ['#0a2a33', '#061820', '#02070a'] : ['#2b7480', '#0f3a47', '#03121a'];
    c.fillStyle = vertical(c, 0, H, ...g);
    c.fillRect(0, 0, W, H);
    // Haces de luz desde la superficie.
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
        const x = W * (0.12 + i * 0.1) + Math.sin(t * 0.35 + i * 1.7) * 34;
        const spread = 30 + rnd(i + 5) * 70;
        c.fillStyle = vertical(c, 0, H * 0.85, `rgba(150,214,214,${voice ? 0.05 : 0.13})`, 'rgba(150,214,214,0)');
        c.beginPath();
        c.moveTo(x, -10);
        c.lineTo(x + 26, -10);
        c.lineTo(x + 26 + spread - 110, H * 0.85);
        c.lineTo(x - spread - 110, H * 0.85);
        c.fill();
    }
    c.restore();
    if (!voice) {
        const fall = Math.min(1, t / 9);
        launch(c, W * 0.5, H * (0.2 + 0.24 * fall), 1.7, 0.5 + fall * 0.35, Math.max(0, 0.8 - t * 0.12));
        // Tablas que se sueltan del casco.
        for (let i = 0; i < 7; i++) {
            c.save();
            c.translate(W * (0.3 + rnd(i + 70) * 0.42), H * (0.12 + rnd(i + 90) * 0.32) + t * (7 + rnd(i) * 10));
            c.rotate(rnd(i + 30) * 6 + t * (rnd(i + 31) - 0.5) * 0.5);
            c.fillStyle = 'rgba(5,16,22,0.85)';
            c.fillRect(-24, -3.5, 26 + rnd(i) * 34, 7);
            c.restore();
        }
    } else {
        // La espiral de la marca de la orilla, que se va dibujando con luz.
        const cx = W * 0.5;
        const cy = H * 0.36;
        const turns = 3.2 * Math.min(1, t / 4.5);
        glow(c, cx, cy, 300, '233,184,96', 0.2 + 0.06 * Math.sin(t * 1.6));
        c.lineCap = 'round';
        for (const [lw, a] of [
            [13, 0.1],
            [5.5, 0.28],
            [2.2, 0.9],
        ] as const) {
            c.strokeStyle = `rgba(247,210,136,${a})`;
            c.lineWidth = lw;
            c.beginPath();
            for (let q = 0; q <= turns; q += 0.02) {
                const r = 8 + q * 36 + Math.sin(t * 1.3 + q * 5) * 2.2;
                const a2 = q * Math.PI * 2 - Math.PI / 2;
                if (q === 0) c.moveTo(cx + Math.cos(a2) * r, cy + Math.sin(a2) * r);
                else c.lineTo(cx + Math.cos(a2) * r, cy + Math.sin(a2) * r);
            }
            c.stroke();
        }
    }
    for (let i = 0; i < (voice ? 34 : 90); i++) {
        const r = 1.2 + rnd(i + 200) ** 3 * 9;
        const y = H + 20 - ((rnd(i + 230) * (H + 40) + t * (34 + r * 13)) % (H + 40));
        const x = W * (0.5 + (rnd(i + 260) - 0.5) * (voice ? 1 : 0.75)) + Math.sin(t * 1.4 + i) * 9;
        c.strokeStyle = `rgba(196,232,232,${voice ? 0.22 : 0.45})`;
        c.lineWidth = 1.1;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = 'rgba(224,246,246,0.3)';
        c.beginPath();
        c.arc(x - r * 0.35, y - r * 0.35, r * 0.28, 0, Math.PI * 2);
        c.fill();
    }
}

/** El despertar: la playa borrosa entre párpados que se abren, se cierran y se abren del todo. */
function shoreShot(c: Ctx, t: number, img: HTMLImageElement): void {
    c.fillStyle = '#05090a';
    c.fillRect(0, 0, W, H);
    const open = t < 1 ? 0.3 * Math.sin((t * Math.PI) / 1) : Math.min(1, (t - 1) / 1.6);
    if (img.complete && img.naturalWidth > 0) {
        const s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * (1.08 - 0.05 * Math.min(1, t / 8));
        const blur = Math.max(0, 11 * (1 - (t - 0.8) / 2.4));
        c.save();
        if (blur > 0.3) c.filter = `blur(${blur.toFixed(1)}px)`;
        c.drawImage(img, (W - img.naturalWidth * s) / 2, (H - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
        c.restore();
    }
    if (open >= 1) return;
    const e = open * open * (3 - 2 * open);
    c.save();
    c.filter = 'blur(16px)';
    c.fillStyle = '#030506';
    c.beginPath();
    c.rect(-60, -60, W + 120, H + 120);
    c.ellipse(W / 2, H * 0.46, W * (0.5 + 0.55 * e), H * 0.95 * e + 0.1, 0, 0, Math.PI * 2, true);
    c.fill('evenodd');
    c.restore();
}

export class ShipwreckArt {
    readonly el = document.createElement('canvas');
    private readonly ctx = this.el.getContext('2d');
    private readonly img = new Image();
    private shot: ShipwreckShot | null = null;
    private next: ShipwreckShot | null = null;
    private since = 0;
    private raf = 0;

    private still = false;

    constructor() {
        this.el.width = W;
        this.el.height = H;
        this.el.className = 'ss-art';
        this.el.setAttribute('aria-hidden', 'true');
        this.img.src = coast;
    }

    show(shot: ShipwreckShot): void {
        if (shot === (this.next ?? this.shot)) return;
        if (this.shot === null) this.shot = shot;
        else this.next = shot;
        const now = performance.now();
        // Sin animaciones (opción del juego o del sistema): lo decide `storyScene.css`.
        requestAnimationFrame(() => (this.still = getComputedStyle(this.el).getPropertyValue('--still').trim() === '1'));
        // Si ya había plano, primero se oscurece: `since` negativo no se dibuja, sólo cuenta.
        this.since = now + (this.next ? DIP * 1000 : 0);
        if (!this.raf) this.raf = requestAnimationFrame(this.frame);
    }

    stop(): void {
        cancelAnimationFrame(this.raf);
        this.raf = 0;
    }

    private started = performance.now();
    private readonly frame = (now: number): void => {
        this.raf = requestAnimationFrame(this.frame);
        const c = this.ctx;
        if (!c) return;
        let dark: number;
        if (this.next && now < this.since) dark = 1 - (this.since - now) / (DIP * 1000);
        else {
            if (this.next) {
                this.shot = this.next;
                this.next = null;
                this.started = this.since;
            }
            dark = Math.max(0, 1 - (now - this.since) / (DIP * 1000));
        }
        // Con «reducir movimiento» se queda en un fotograma representativo de cada plano.
        const t = this.still ? 6 : Math.max(0, now - this.started) / 1000;
        const shot = this.shot!;
        if (shot === 'sea') seaShot(c, t + 3, 0);
        else if (shot === 'reef') seaShot(c, t + 3, 1);
        else if (shot === 'shore') shoreShot(c, t, this.img);
        else deepShot(c, t, shot === 'voice');
        if (dark > 0) {
            c.fillStyle = `rgba(2,5,7,${dark})`;
            c.fillRect(0, 0, W, H);
        }
    };
}
