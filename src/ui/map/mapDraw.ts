// Dibujo común del minimapa y del mapa grande sobre <canvas>: imagen base,
// capa de niebla y los iconos de cada marcador (formas propias, sin texturas).
import { fogAlpha, type FogOfWar } from './mapLogic';
import { artIconUrl } from '../menus/artIcons';
import type { MapBackdrop, MapImage, MapRing, MapVectors } from './mapImage';
import type { NpcMarkerState } from '../../rpg/contracts';
import { drawQuestMarker } from '../../render/questMarkerArt';

/** Ancho en metros con que el terreno dibujado del pueblo se funde con el resto del mapa. */
export const BASE_FEATHER_METERS = 26;

/** Con `feather` (píxeles) los bordes se funden con el relieve de fondo en vez de cortar en seco. */
export function imageCanvas(img: MapImage, feather = 0): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    // Copia para garantizar un ArrayBuffer normal (TS también contempla
    // SharedArrayBuffer en el tipo de la entrada).
    const ctx = c.getContext('2d')!;
    ctx.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
    if (feather > 0) {
        ctx.globalCompositeOperation = 'destination-out';
        const { width: w, height: h } = img;
        const sides: [number, number, number, number][] = [
            [0, 0, feather, 0],
            [w, 0, w - feather, 0],
            [0, 0, 0, feather],
            [0, h, 0, h - feather],
        ];
        for (const [x0, y0, x1, y1] of sides) {
            const g = ctx.createLinearGradient(x0, y0, x1, y1);
            g.addColorStop(0, 'rgba(0,0,0,1)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, h);
        }
        ctx.globalCompositeOperation = 'source-over';
    }
    return c;
}

/** Trazados del fondo, hechos una vez por fondo (en metros del mundo). */
const backdropPaths = new WeakMap<MapBackdrop, { land: Path2D; open: Path2D; roads: Path2D }>();
const vectorPaths = new WeakMap<MapVectors, { trees: Path2D; houses: Path2D; ponds: Path2D }>();

function ringsPath(rings: readonly MapRing[], into = new Path2D()): Path2D {
    for (const r of rings) {
        if (r.length < 6) continue;
        into.moveTo(r[0]!, r[1]!);
        for (let i = 2; i < r.length; i += 2) into.lineTo(r[i]!, r[i + 1]!);
        into.closePath();
    }
    return into;
}

/** Píxeles del lienzo por unidad del contexto actual. */
function deviceScale(ctx: CanvasRenderingContext2D): number {
    const m = ctx.getTransform();
    return Math.hypot(m.a, m.b) || 1;
}

/** Pasa de píxeles de la imagen base (`ppm`, fila 0 = norte de `depth`) a metros del mundo, norte arriba. */
function toWorldMeters(ctx: CanvasRenderingContext2D, ppm: number, depth: number): void {
    ctx.transform(ppm, 0, 0, -ppm, 0, depth * ppm);
}

/**
 * MAPA-01: fondo del mundo en vectores, en un contexto ya transformado a píxeles de la
 * imagen base. Costa y caminos salen nítidos a cualquier acercamiento.
 */
export function drawBackdrop(
    ctx: CanvasRenderingContext2D,
    b: MapBackdrop,
    ppm: number,
    depth: number,
    /** UI-PUL-04: trazo del minimapa (costa con espuma y senderos con borde, más gruesos). */
    bold = false,
): void {
    let p = backdropPaths.get(b);
    if (!p) {
        const open = ringsPath(b.open);
        for (const c of b.clearings) {
            open.moveTo(c.x + c.radius, c.z);
            open.arc(c.x, c.z, c.radius, 0, Math.PI * 2);
        }
        const roads = new Path2D();
        for (const path of b.paths) {
            path.points.forEach((q, i) => (i === 0 ? roads.moveTo(q.x, q.y) : roads.lineTo(q.x, q.y)));
        }
        p = { land: ringsPath(b.land), open, roads };
        backdropPaths.set(b, p);
    }
    ctx.save();
    toWorldMeters(ctx, ppm, depth);
    const px = 1 / deviceScale(ctx);
    ctx.fillStyle = b.colors.water;
    ctx.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0);
    ctx.fillStyle = b.colors.closed;
    ctx.fill(p.land, 'nonzero');
    ctx.fillStyle = b.colors.land;
    ctx.fill(p.open, 'nonzero');
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (bold) {
        // Espuma clara por fuera y orilla oscura encima: la costa se distingue a cualquier zoom.
        ctx.strokeStyle = 'rgba(225,240,245,.55)';
        ctx.lineWidth = 5 * px;
        ctx.stroke(p.land);
        ctx.strokeStyle = 'rgba(15,30,45,.85)';
        ctx.lineWidth = 2 * px;
        ctx.stroke(p.land);
        // Sendero con borde oscuro debajo.
        ctx.strokeStyle = 'rgba(40,30,15,.7)';
        ctx.lineWidth = Math.max(3.2, 4.5 * px);
        ctx.stroke(p.roads);
        ctx.strokeStyle = b.colors.path;
        ctx.lineWidth = Math.max(2, 2.5 * px);
        ctx.stroke(p.roads);
    } else {
        // Orilla: una línea fina y oscura, siempre de un píxel y medio de pantalla.
        ctx.strokeStyle = 'rgba(20,40,60,.55)';
        ctx.lineWidth = 1.5 * px;
        ctx.stroke(p.land);
        ctx.strokeStyle = b.colors.path;
        ctx.lineWidth = Math.max(2, 1.5 * px);
        ctx.stroke(p.roads);
    }
    ctx.restore();
}

/**
 * MAPA-01: senderos, estanques, casas y copas de árbol de la parcela, trazados a la
 * resolución de la pantalla sobre la imagen base (mismo contexto que `drawBackdrop`).
 */
export function drawMapVectors(
    ctx: CanvasRenderingContext2D,
    v: MapVectors,
    colors: { water: string; waterEdge: string; house: string; houseEdge: string; tree: string },
    ppm: number,
    depth: number,
): void {
    let p = vectorPaths.get(v);
    if (!p) {
        const trees = new Path2D();
        for (const t of v.trees) {
            trees.moveTo(t.x + t.r, t.y);
            trees.arc(t.x, t.y, t.r, 0, Math.PI * 2);
        }
        const houses = new Path2D();
        for (const h of v.houses) houses.rect(h.x - h.w / 2, h.y - h.d / 2, h.w, h.d);
        const ponds = new Path2D();
        for (const q of v.ponds) {
            ponds.moveTo(q.x + q.radius, q.y);
            ponds.arc(q.x, q.y, q.radius, 0, Math.PI * 2);
        }
        p = { trees, houses, ponds };
        vectorPaths.set(v, p);
    }
    ctx.save();
    toWorldMeters(ctx, ppm, depth);
    const px = 1 / deviceScale(ctx);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // Senderos: un borde suave y el centro, con el ancho real del camino.
    ctx.strokeStyle = v.pathColor;
    for (const path of v.paths) {
        ctx.beginPath();
        path.points.forEach((q, i) => (i === 0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y)));
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = Math.max(path.width * 1.1, 2 * px);
        ctx.stroke();
        ctx.globalAlpha = 0.9;
        ctx.lineWidth = Math.max(path.width * 0.7, 1.2 * px);
        ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.water;
    ctx.fill(p.ponds);
    ctx.strokeStyle = colors.waterEdge;
    ctx.lineWidth = Math.max(0.5, 1.5 * px);
    ctx.stroke(p.ponds);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = colors.tree;
    ctx.fill(p.trees);
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.house;
    ctx.fill(p.houses);
    ctx.strokeStyle = colors.houseEdge;
    ctx.lineWidth = Math.max(0.35, 1.2 * px);
    ctx.stroke(p.houses);
    ctx.restore();
}

/** Niebla en un lienzo de una casilla por píxel (fila 0 = norte); se escala con suavizado. */
export class FogLayer {
    readonly canvas = document.createElement('canvas');
    private version = -1;

    constructor(private readonly color: string) {}

    update(fog: FogOfWar, version: number): void {
        if (version === this.version) return;
        this.version = version;
        const c = this.canvas;
        if (c.width !== fog.cols || c.height !== fog.rows) {
            c.width = fog.cols;
            c.height = fog.rows;
        }
        const ctx = c.getContext('2d')!;
        const img = ctx.createImageData(fog.cols, fog.rows);
        const n = parseInt(this.color.slice(1), 16);
        for (let r = 0; r < fog.rows; r++) {
            const py = fog.rows - 1 - r;
            for (let col = 0; col < fog.cols; col++) {
                const o = (py * fog.cols + col) * 4;
                img.data[o] = (n >> 16) & 255;
                img.data[o + 1] = (n >> 8) & 255;
                img.data[o + 2] = n & 255;
                img.data[o + 3] = fogAlpha(fog, col, r);
            }
        }
        ctx.putImageData(img, 0, 0);
    }

    /**
     * Dibuja la niebla en un contexto ya transformado a píxeles de la imagen base
     * (`ppm` píxeles por metro, fila 0 = norte del mundo de fondo `depth`).
     */
    draw(ctx: CanvasRenderingContext2D, fog: FogOfWar, ppm: number, depth: number): void {
        ctx.imageSmoothingEnabled = true;
        const w = fog.cols * fog.cell * ppm;
        const h = fog.rows * fog.cell * ppm;
        ctx.drawImage(this.canvas, 0, (depth - fog.rows * fog.cell) * ppm, w, h);
    }
}

export type MarkerKind =
    | 'player'
    | 'enemy'
    | 'npc'
    | 'merchant'
    | 'loot'
    | 'stone'
    | 'flag'
    | 'quest'
    | 'bank'
    | 'house'
    | 'castle'
    | 'dungeon'
    | 'dock'
    | 'workshop'
    | 'fishery'
    | 'boat'
    | 'church'
    | 'boss'
    | 'stoneUnknown'
    | 'down'
    | 'up'
    | 'return'
    | 'chest'
    | 'chestOpened'
    | 'hito';

/** Zona de una misión: círculo relleno y borde a trazos, en el color de las misiones (F08). */
export function drawQuestArea(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    color: string,
    scale = 1,
): void {
    if (!(r > 0)) return;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha = 0.95;
    ctx.setLineDash([6 * scale, 4 * scale]);
    ctx.lineWidth = 2 * scale;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.restore();
}

/** CDX-MAPA-ICONOS-01: el pictograma de Codex de cada marcador (`assets/icons/map/<nombre>.png`). */
export const MARKER_ART: Readonly<Record<MarkerKind, string>> = {
    player: 'player',
    enemy: 'enemy',
    boss: 'boss',
    npc: 'npc',
    merchant: 'mercader',
    loot: 'loot',
    stone: 'piedra_pintada',
    stoneUnknown: 'piedra_pintada',
    flag: 'flag',
    quest: 'mision',
    bank: 'banco',
    house: 'casa',
    church: 'iglesia',
    castle: 'castillo',
    dungeon: 'mazmorra',
    dock: 'muelle',
    workshop: 'taller',
    fishery: 'taller_pescadores',
    boat: 'lancha',
    down: 'stairs_down',
    up: 'stairs_up',
    return: 'return',
    chest: 'chest',
    chestOpened: 'chest_open',
    hito: 'hito',
};
/** Medio lado del pictograma, en veces el tamaño base del marcador. */
export const MARKER_HALF = 1.45;
const markerImages = new Map<string, HTMLImageElement>();
function markerImage(kind: MarkerKind): HTMLImageElement | null {
    const url = artIconUrl('map', MARKER_ART[kind]);
    if (!url || typeof Image === 'undefined') return null;
    let img = markerImages.get(url);
    if (!img) {
        img = new Image();
        img.src = url;
        markerImages.set(url, img);
    }
    return img.complete && img.naturalWidth > 0 ? img : null;
}

/** Un marcador centrado en (x, y); `s` es el tamaño base en píxeles. `angle` gira la flecha del jugador. */
export function drawMarker(
    ctx: CanvasRenderingContext2D,
    kind: MarkerKind,
    x: number,
    y: number,
    s: number,
    color: string,
    angle = 0,
): void {
    const art = markerImage(kind);
    if (art) {
        const half = s * MARKER_HALF;
        ctx.save();
        ctx.translate(x, y);
        if (kind === 'enemy' || kind === 'boss') {
            // El aro dice la dificultad: su color sale de la diferencia de nivel con el jugador.
            ctx.beginPath();
            ctx.arc(0, 0, half * 1.05, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(18,12,8,.72)';
            ctx.fill();
            ctx.lineWidth = Math.max(1.5, s * 0.26);
            ctx.strokeStyle = color;
            ctx.stroke();
            ctx.drawImage(art, -half * 0.78, -half * 0.78, half * 1.56, half * 1.56);
        } else {
            if (kind === 'player') ctx.rotate(angle);
            if (kind === 'stoneUnknown') ctx.globalAlpha = 0.45;
            ctx.drawImage(art, -half, -half, half * 2, half * 2);
        }
        ctx.restore();
        return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.lineWidth = Math.max(1, s * 0.22);
    ctx.strokeStyle = 'rgba(0,0,0,.85)';
    ctx.fillStyle = color;
    ctx.beginPath();
    switch (kind) {
        case 'player':
            ctx.rotate(angle);
            ctx.moveTo(0, -s * 1.3);
            ctx.lineTo(s * 0.9, s * 0.9);
            ctx.lineTo(0, s * 0.45);
            ctx.lineTo(-s * 0.9, s * 0.9);
            ctx.closePath();
            break;
        case 'enemy':
        case 'boss':
            ctx.arc(0, 0, s * 0.62, 0, Math.PI * 2);
            break;
        case 'npc':
            // MAPA-02: un busto (hombros y cabeza), no un punto.
            ctx.moveTo(-s, s);
            ctx.quadraticCurveTo(-s, s * 0.05, 0, s * 0.05);
            ctx.quadraticCurveTo(s, s * 0.05, s, s);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(0, -s * 0.45, s * 0.58, 0, Math.PI * 2);
            break;
        case 'merchant':
            ctx.rect(-s * 0.7, -s * 0.7, s * 1.4, s * 1.4);
            break;
        case 'loot':
        case 'chest':
        case 'chestOpened':
        case 'down':
        case 'up':
        case 'return':
            ctx.moveTo(0, -s * 0.6);
            ctx.lineTo(s * 0.6, 0);
            ctx.lineTo(0, s * 0.6);
            ctx.lineTo(-s * 0.6, 0);
            ctx.closePath();
            break;
        case 'stone':
        case 'stoneUnknown':
            ctx.moveTo(0, -s * 1.1);
            ctx.lineTo(s * 0.65, s * 0.8);
            ctx.lineTo(-s * 0.65, s * 0.8);
            ctx.closePath();
            break;
        case 'flag':
        case 'hito':
            ctx.moveTo(-s * 0.5, s * 1);
            ctx.lineTo(-s * 0.5, -s * 1.1);
            ctx.lineTo(s * 0.9, -s * 0.6);
            ctx.lineTo(-s * 0.5, -s * 0.1);
            ctx.closePath();
            break;
        case 'quest':
            for (let i = 0; i < 10; i++) {
                const r = i % 2 === 0 ? s * 1.1 : s * 0.48;
                const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
                if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
                else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            }
            ctx.closePath();
            break;
        case 'bank':
            ctx.rect(-s * 0.8, -s * 0.6, s * 1.6, s * 1.2);
            break;
        case 'house':
        case 'church':
            ctx.moveTo(0, -s * 1.1);
            ctx.lineTo(s * 0.9, -s * 0.2);
            ctx.lineTo(s * 0.9, s * 0.9);
            ctx.lineTo(-s * 0.9, s * 0.9);
            ctx.lineTo(-s * 0.9, -s * 0.2);
            ctx.closePath();
            break;
        case 'castle':
            ctx.moveTo(-s * 0.9, s * 0.9);
            ctx.lineTo(-s * 0.9, -s * 0.3);
            ctx.lineTo(-s * 0.6, -s * 0.3);
            ctx.lineTo(-s * 0.6, -s * 0.8);
            ctx.lineTo(-s * 0.3, -s * 0.8);
            ctx.lineTo(-s * 0.3, -s * 0.3);
            ctx.lineTo(0, -s * 0.3);
            ctx.lineTo(0, -s * 0.8);
            ctx.lineTo(0.3 * s, -s * 0.8);
            ctx.lineTo(0.3 * s, -s * 0.3);
            ctx.lineTo(s * 0.6, -s * 0.3);
            ctx.lineTo(s * 0.6, -s * 0.8);
            ctx.lineTo(s * 0.9, -s * 0.8);
            ctx.lineTo(s * 0.9, -s * 0.3);
            ctx.lineTo(s * 0.9, s * 0.9);
            ctx.closePath();
            break;
        case 'dungeon':
            ctx.moveTo(-s * 0.7, s * 0.9);
            ctx.lineTo(-s * 0.7, -s * 0.5);
            ctx.lineTo(-s * 0.3, -s * 0.9);
            ctx.lineTo(s * 0.3, -s * 0.9);
            ctx.lineTo(s * 0.7, -s * 0.5);
            ctx.lineTo(s * 0.7, s * 0.9);
            ctx.closePath();
            break;
        case 'dock':
            ctx.rect(-s * 1.1, -s * 0.3, s * 2.2, s * 0.6);
            ctx.moveTo(-s * 0.5, -s * 0.3);
            ctx.lineTo(-s * 0.5, -s * 1.1);
            ctx.lineTo(s * 0.1, -s * 0.7);
            ctx.lineTo(-s * 0.5, -s * 0.3);
            ctx.closePath();
            break;
        case 'workshop':
        case 'fishery':
            ctx.rect(-s * 0.7, -s * 0.5, s * 1.4, s * 1.2);
            ctx.moveTo(-s * 0.3, -s * 0.5);
            ctx.lineTo(-s * 0.3, -s * 1.1);
            ctx.lineTo(s * 0.3, -s * 1.1);
            ctx.lineTo(s * 0.3, -s * 0.5);
            ctx.closePath();
            break;
        case 'boat':
            ctx.moveTo(-s * 0.9, 0);
            ctx.quadraticCurveTo(0, -s * 0.6, s * 0.9, 0);
            ctx.quadraticCurveTo(0, s * 0.6, -s * 0.9, 0);
            ctx.closePath();
            break;
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();
}

/** Signos ya trazados, por estado y tamaño en píxeles (se hacen una vez). */
const questMarkCache = new Map<string, HTMLCanvasElement>();

/**
 * «!», «?» o «?» apagado sobre un PNJ con misión (PN1-05/PN1-16): el mismo dibujo a trazos que
 * los signos sobre las cabezas (`questMarkerArt`), sin letras de una fuente del sistema.
 * `s` es el tamaño del icono del PNJ; el signo queda encima, algo mayor que él.
 */
export function drawQuestMark(
    ctx: CanvasRenderingContext2D,
    mark: NpcMarkerState,
    x: number,
    y: number,
    s: number,
    _color?: string,
): void {
    const size = Math.max(8, Math.round(s * 2.6 * deviceScale(ctx)));
    const key = `${mark}:${size}`;
    let c = questMarkCache.get(key);
    if (!c) {
        c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        drawQuestMarker(c.getContext('2d')!, mark, size);
        questMarkCache.set(key, c);
    }
    const w = size / deviceScale(ctx);
    ctx.drawImage(c, x - w / 2, y - s * 0.55 - w, w, w);
}

/** Texto con contorno oscuro (nombres en el mapa grande y letras de la brújula). */
export function drawLabel(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    px: number,
    color: string,
    align: CanvasTextAlign = 'center',
): void {
    ctx.save();
    ctx.font = `600 ${Math.round(px)}px system-ui, 'Segoe UI', sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(2, px * 0.25);
    ctx.strokeStyle = 'rgba(0,0,0,.85)';
    ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
}

/** Ancho aproximado de una etiqueta (para detección de colisión). */
export function measureLabel(ctx: CanvasRenderingContext2D, text: string, px: number): number {
    ctx.save();
    ctx.font = `600 ${Math.round(px)}px system-ui, 'Segoe UI', sans-serif`;
    const m = ctx.measureText(text);
    ctx.restore();
    return m.width;
}

/** Omite etiquetas cuyo texto, con su alineación, quedaría cortado por el canvas. */
export function labelsFullyInsideViewport<
    T extends { x: number; y: number; w: number; h: number; align?: CanvasTextAlign },
>(labels: T[], width: number, height: number, margin = 2): T[] {
    return labels.filter((label) => {
        const left =
            label.align === 'left' ? label.x : label.align === 'right' ? label.x - label.w : label.x - label.w / 2;
        const top = label.y - label.h / 2;
        return left >= margin && top >= margin && left + label.w <= width - margin && top + label.h <= height - margin;
    });
}

/** Caja de una etiqueta según su alineación (`x` es el punto de anclaje; `y`, el centro). */
function labelBox(l: { x: number; y: number; w: number; h: number; align?: CanvasTextAlign }) {
    const left = l.align === 'left' ? l.x : l.align === 'right' ? l.x - l.w : l.x - l.w / 2;
    return { left, top: l.y - l.h / 2, right: left + l.w, bottom: l.y + l.h / 2 };
}

/**
 * UI-PUL-04: coloca las etiquetas en orden de prioridad (el de la lista) sin que ninguna pise a
 * otra. Cada una prueba su sitio y, si choca, saltos verticales cada vez más lejos (abajo, arriba);
 * si no cabe en ninguno, no se dibuja. Devuelve las que se colocan, con su `y` final.
 *
 * REVISION-07: `icons` son los iconos (centro y medio lado) que un nombre no debe tapar. Una etiqueta `near` va
 * pegada a su icono: solo prueba un salto y, si no hay sitio libre, se calla (el nombre sale al pasar el ratón);
 * lejos parecería el nombre de otra cosa. Con `up`, prueba antes hacia arriba (los pueblos: el nombre, encima). Las demás, si no hay hueco sin iconos, van donde no pisen otro nombre.
 */
export function layoutLabels<
    T extends { x: number; y: number; w: number; h: number; align?: CanvasTextAlign; near?: boolean; up?: boolean },
>(
    labels: readonly T[],
    gap = 2,
    tries = 4,
    icons: readonly { x: number; y: number; half: number }[] = [],
): T[] {
    const placed: T[] = [];
    const hits = (l: T): boolean => {
        const a = labelBox(l);
        return placed.some((p) => {
            const b = labelBox(p);
            return a.left < b.right + gap && b.left < a.right + gap && a.top < b.bottom + gap && b.top < a.bottom + gap;
        });
    };
    const covers = (l: T): boolean => {
        const a = labelBox(l);
        return icons.some(
            (i) => a.left < i.x + i.half && i.x - i.half < a.right && a.top < i.y + i.half && i.y - i.half < a.bottom,
        );
    };
    for (const l of labels) {
        const step = l.h + gap;
        let fallback: T | null = null;
        let best: T | null = null;
        for (let k = 0; k <= (l.near ? 1 : tries * 2) && !best; k++) {
            const dy = k === 0 ? 0 : Math.ceil(k / 2) * step * ((k % 2 === 1) !== !!l.up ? 1 : -1);
            const c = { ...l, y: l.y + dy };
            if (hits(c)) continue;
            if (!covers(c)) best = c;
            else if (!l.near) fallback ??= c;
        }
        const chosen = best ?? fallback;
        if (chosen) placed.push(chosen);
    }
    return placed;
}

/**
 * MAPA-RUTA-01: ruta del jugador en el minimapa, en blanco con un borde oscuro para que se lea
 * sobre cualquier terreno, y un punto en el destino. `project` pasa del mundo al lienzo.
 */
export function drawRoute(
    ctx: CanvasRenderingContext2D,
    from: { x: number; y: number },
    route: readonly { x: number; y: number }[] | null | undefined,
    project: (p: { x: number; y: number }) => { x: number; y: number },
    dpr: number,
): void {
    if (!route || route.length === 0) return;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    const a = project(from);
    ctx.moveTo(a.x, a.y);
    let end = a;
    for (const p of route) {
        end = project(p);
        ctx.lineTo(end.x, end.y);
    }
    ctx.strokeStyle = 'rgba(0,0,0,.6)';
    ctx.lineWidth = 4 * dpr;
    ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2 * dpr;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(end.x, end.y, 3 * dpr, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,.75)';
    ctx.lineWidth = 1.5 * dpr;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
}
