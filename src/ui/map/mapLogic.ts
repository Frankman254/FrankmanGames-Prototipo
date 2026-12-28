// Lógica pura del minimapa y del mapa grande: datos de `data/ui/map.json`,
// proyección mundo → pantalla (norte fijo o girando con la cámara), vista con
// zoom y desplazamiento, niebla de guerra, banderas del jugador y hacia dónde
// apunta la flecha de la misión seguida. Sin DOM: se testea en Node.
//
// Ejes: x crece hacia el este y la y del plano (Z del mundo) hacia el norte,
// así que en pantalla la y va al revés.
import { Reader } from '../../data/validate';
import type { QuestDef } from '../../rpg/contracts';

export interface Vec {
    x: number;
    y: number;
}

// ─── Datos ──────────────────────────────────────────────────────────────────

export const MAP_COLOR_KEYS = [
    'water',
    'waterEdge',
    'house',
    'houseEdge',
    'tree',
    'village',
    'fog',
    'player',
    'npc',
    'merchant',
    'loot',
    'stone',
    'stoneUnknown',
    'quest',
    'flag',
] as const;
export type MapColorKey = (typeof MAP_COLOR_KEYS)[number];

export interface AutoScaleDef {
    refWidth: number;
    refHeight: number;
    boost: number;
    min: number;
    max: number;
    step: number;
    bigScreenPx: number;
    bigScreenBonus: number;
}

export interface MinimapDef {
    size: number;
    minSize: number;
    maxSize: number;
    radius: number;
    zoomMin: number;
    zoomMax: number;
}

export interface MapDef {
    pixelsPerMeter: number;
    fogCellMeters: number;
    revealRadius: number;
    minimap: MinimapDef;
    bigMap: { zoom: number; zoomMin: number; zoomMax: number };
    maxFlags: number;
    colors: Record<MapColorKey, string>;
    autoScale: AutoScaleDef;
}

export function parseMapDef(raw: unknown): MapDef {
    const r = new Reader('ui/map.json');
    const o = r.obj(raw);
    const mm = r.child('minimap');
    const mo = mm.obj(o['minimap'], 'minimap');
    const bm = r.child('bigMap');
    const bo = bm.obj(o['bigMap'], 'bigMap');
    const cr = r.child('colors');
    const co = cr.obj(o['colors'], 'colors');
    const colors = {} as Record<MapColorKey, string>;
    for (const k of MAP_COLOR_KEYS) {
        const c = cr.str(co, k);
        if (!/^#[0-9a-f]{6}$/i.test(c)) cr.fail(k, `color no válido "${c}"`);
        colors[k] = c;
    }
    const ar = r.child('autoScale');
    const ao = ar.obj(o['autoScale'], 'autoScale');
    const minimap = {
        size: mm.num(mo, 'size', { min: 80, max: 800 }),
        minSize: mm.num(mo, 'minSize', { min: 60, max: 800 }),
        maxSize: mm.num(mo, 'maxSize', { min: 80, max: 1200 }),
        radius: mm.num(mo, 'radius', { min: 5, max: 500 }),
        zoomMin: mm.num(mo, 'zoomMin', { min: 0.1, max: 10 }),
        zoomMax: mm.num(mo, 'zoomMax', { min: 0.1, max: 10 }),
    };
    if (minimap.minSize > minimap.size || minimap.size > minimap.maxSize)
        mm.fail('size', 'debe estar entre minSize y maxSize');
    const bigMap = {
        zoom: bm.num(bo, 'zoom', { min: 0.1, max: 50 }),
        zoomMin: bm.num(bo, 'zoomMin', { min: 0.1, max: 50 }),
        zoomMax: bm.num(bo, 'zoomMax', { min: 0.1, max: 50 }),
    };
    if (bigMap.zoomMin > bigMap.zoom || bigMap.zoom > bigMap.zoomMax)
        bm.fail('zoom', 'debe estar entre zoomMin y zoomMax');
    return {
        pixelsPerMeter: r.num(o, 'pixelsPerMeter', { min: 0.25, max: 8 }),
        fogCellMeters: r.num(o, 'fogCellMeters', { min: 1, max: 64 }),
        revealRadius: r.num(o, 'revealRadius', { min: 1, max: 500 }),
        minimap,
        bigMap,
        maxFlags: r.num(o, 'maxFlags', { min: 1, max: 500, int: true }),
        colors,
        autoScale: {
            refWidth: ar.num(ao, 'refWidth', { min: 320 }),
            refHeight: ar.num(ao, 'refHeight', { min: 240 }),
            boost: ar.num(ao, 'boost', { min: 0.5, max: 3 }),
            min: ar.num(ao, 'min', { min: 0.25, max: 4 }),
            max: ar.num(ao, 'max', { min: 0.25, max: 4 }),
            step: ar.num(ao, 'step', { min: 0.01, max: 1 }),
            bigScreenPx: ar.num(ao, 'bigScreenPx', { min: 0 }),
            bigScreenBonus: ar.num(ao, 'bigScreenBonus', { min: 0, max: 2 }),
        },
    };
}

// ─── Proyección ─────────────────────────────────────────────────────────────

/**
 * Punto del mundo → píxel del minimapa (lado `size`, centrado en `center`).
 * `yawRad` es el giro de la cámara: con 0 el norte queda arriba; con el de la
 * cámara, arriba queda hacia donde mira (avance = (sin yaw, cos yaw)).
 */
export function projectToMinimap(
    p: Vec,
    center: Vec,
    yawRad: number,
    pxPerMeter: number,
    size: number,
    height = size,
): Vec {
    const dx = p.x - center.x;
    const dy = p.y - center.y;
    const c = Math.cos(yawRad);
    const s = Math.sin(yawRad);
    // Derecha de la cámara = (cos, −sin); avance = (sin, cos).
    const right = dx * c - dy * s;
    const ahead = dx * s + dy * c;
    return { x: size / 2 + right * pxPerMeter, y: height / 2 - ahead * pxPerMeter };
}

/** Inversa de `projectToMinimap`. */
export function minimapToWorld(
    px: Vec,
    center: Vec,
    yawRad: number,
    pxPerMeter: number,
    size: number,
    height = size,
): Vec {
    const right = (px.x - size / 2) / pxPerMeter;
    const ahead = (height / 2 - px.y) / pxPerMeter;
    const c = Math.cos(yawRad);
    const s = Math.sin(yawRad);
    return { x: center.x + right * c + ahead * s, y: center.y - right * s + ahead * c };
}

/**
 * Igual para un minimapa cuadrado: lleva `p` al borde del cuadrado de lado
 * `size` menos `margin` si cae fuera, siguiendo la recta desde el centro.
 */
export function clampToBox(
    p: Vec,
    size: number,
    margin: number,
    height = size,
): { x: number; y: number; outside: boolean; angle: number } {
    const halfW = Math.max(0, size / 2 - margin);
    const halfH = Math.max(0, height / 2 - margin);
    const dx = p.x - size / 2;
    const dy = p.y - height / 2;
    const angle = Math.atan2(dy, dx);
    if (Math.abs(dx) <= halfW && Math.abs(dy) <= halfH) return { x: p.x, y: p.y, outside: false, angle };
    // Por el rayo desde el centro hasta el primer borde que toque.
    const k = Math.min(dx === 0 ? Infinity : halfW / Math.abs(dx), dy === 0 ? Infinity : halfH / Math.abs(dy));
    return { x: size / 2 + dx * k, y: height / 2 + dy * k, outside: true, angle };
}

/** Ancho y alto del minimapa en píxeles CSS (antes de la escala de la interfaz). */
export interface MinimapSize {
    w: number;
    h: number;
}

/** Recorta cada lado del minimapa a `[minSize, maxSize]` de los datos; cualquier proporción vale. */
export function clampMinimapSize(s: MinimapSize, d: Pick<MinimapDef, 'minSize' | 'maxSize'>): MinimapSize {
    const side = (v: number): number =>
        Math.round(Math.min(d.maxSize, Math.max(d.minSize, Number.isFinite(v) ? v : d.minSize)));
    return { w: side(s.w), h: side(s.h) };
}

/**
 * Tamaño nuevo al arrastrar un asa del minimapa. El borde derecho y el de
 * arriba se quedan quietos: hacia la izquierda crece el ancho y hacia abajo el
 * alto. `edges` dice qué lados mueve el asa (esquina = los dos). `dx`/`dy` en
 * píxeles de pantalla, `scale` = píxeles de pantalla por píxel CSS.
 */
export function resizeMinimap(
    start: MinimapSize,
    dx: number,
    dy: number,
    scale: number,
    edges: { w: boolean; h: boolean },
    d: Pick<MinimapDef, 'minSize' | 'maxSize'>,
): MinimapSize {
    const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
    return clampMinimapSize({ w: edges.w ? start.w + dx / s : start.w, h: edges.h ? start.h + dy / s : start.h }, d);
}

export function zoomMinimap(zoom: number, factor: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, zoom * factor));
}

/**
 * Píxeles del lienzo por metro. No depende del tamaño del minimapa: al
 * agrandarlo se ve más terreno a la misma escala (se recorta, nunca se estira).
 * `devicePx` = píxeles del lienzo por píxel CSS (escala de la interfaz × dpr).
 */
export function minimapPixelsPerMeter(d: Pick<MinimapDef, 'size' | 'radius'>, zoom: number, devicePx: number): number {
    return (d.size / 2 / d.radius) * zoom * devicePx;
}

/** Los interiores con rejilla se ven más cerca que el exterior: son salas, no comarcas. */
export const INTERIOR_MINIMAP_SCALE = 5;

/** Lo que hace falta para saber qué punto del mundo hay bajo un píxel del minimapa. */
export interface MinimapView {
    /** Punto del mundo en el centro del lienzo (el jugador). */
    center: Vec;
    /** Giro del mapa en radianes (0 = norte fijo). */
    yawRad: number;
    zoom: number;
    /** Ancho del minimapa en píxeles CSS, antes de la escala de la interfaz. */
    cssWidth: number;
    /** Interior con rejilla (`INTERIOR_MINIMAP_SCALE`). */
    interior: boolean;
}

/**
 * MAPA-RUTA-01: punto del mundo bajo el cursor. `rect` es la caja del lienzo en pantalla, así que
 * la escala de la interfaz ya va dentro; la densidad de píxeles no influye.
 */
export function minimapPointToWorld(
    client: Vec,
    rect: { left: number; top: number; width: number; height: number },
    view: MinimapView,
    d: Pick<MinimapDef, 'size' | 'radius'>,
): Vec | null {
    if (!(rect.width > 0 && rect.height > 0 && view.cssWidth > 0)) return null;
    const k =
        minimapPixelsPerMeter(d, view.zoom, rect.width / view.cssWidth) * (view.interior ? INTERIOR_MINIMAP_SCALE : 1);
    return minimapToWorld(
        { x: client.x - rect.left, y: client.y - rect.top },
        view.center,
        view.yawRad,
        k,
        rect.width,
        rect.height,
    );
}

/** Metros entre los puntos que se prueban al volver desde un destino sin suelo cerca. */
const WALK_TARGET_STEP = 10;

/**
 * MAPA-RUTA-01: destino de un clic lejano. El clic en el mundo ya busca el suelo libre más cercano
 * (hasta 20 m); desde el minimapa se puede señalar el centro de un lago o un trozo sin cargar, y
 * entonces se vuelve hacia el jugador hasta dar con un punto que sí tenga suelo cerca. null = ninguno.
 */
export function minimapWalkTarget(
    from: Vec,
    to: Vec,
    grid: { nearestWalkable(p: Vec, maxRing?: number, prefer?: Vec): number },
): Vec | null {
    const d = Math.hypot(to.x - from.x, to.y - from.y);
    for (let back = 0; back < d; back += WALK_TARGET_STEP) {
        const t = 1 - back / d;
        const p = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
        if (grid.nearestWalkable(p, undefined, from) >= 0) return p;
    }
    return null;
}

/** Vista del mapa grande: punto del mundo en el centro y píxeles por metro. */
export interface MapView {
    cx: number;
    cy: number;
    zoom: number;
}

export function frameMapView(
    worldW: number,
    worldD: number,
    player: Vec | null,
    zoom: number,
    bounds?: { x0: number; x1: number; y0: number; y1: number },
): MapView {
    const center = bounds
        ? { x: (bounds.x0 + bounds.x1) / 2, y: (bounds.y0 + bounds.y1) / 2 }
        : (player ?? { x: worldW / 2, y: worldD / 2 });
    return { cx: center.x, cy: center.y, zoom };
}

export function worldToView(v: MapView, p: Vec, w: number, h: number): Vec {
    return { x: w / 2 + (p.x - v.cx) * v.zoom, y: h / 2 - (p.y - v.cy) * v.zoom };
}

export function viewToWorld(v: MapView, s: Vec, w: number, h: number): Vec {
    return { x: v.cx + (s.x - w / 2) / v.zoom, y: v.cy - (s.y - h / 2) / v.zoom };
}

export function worldMapClickPosition(
    v: MapView,
    point: Vec,
    viewW: number,
    viewH: number,
    worldW: number,
    worldD: number,
): Vec | null {
    const at = viewToWorld(v, point, viewW, viewH);
    return at.x < 0 || at.y < 0 || at.x > worldW || at.y > worldD ? null : at;
}

/** Acerca o aleja `factor` veces dejando quieto el punto del mundo bajo el cursor `s`. */
export function zoomAt(v: MapView, s: Vec, factor: number, w: number, h: number, min: number, max: number): MapView {
    const zoom = Math.min(max, Math.max(min, v.zoom * factor));
    const before = viewToWorld(v, s, w, h);
    const k = { ...v, zoom };
    const after = viewToWorld(k, s, w, h);
    return { cx: v.cx + before.x - after.x, cy: v.cy + before.y - after.y, zoom };
}

/** Desplaza la vista `d` píxeles (arrastrar) y mantiene el centro dentro del mundo. */
export function panView(v: MapView, d: Vec, worldW: number, worldD: number): MapView {
    return clampView({ ...v, cx: v.cx - d.x / v.zoom, cy: v.cy + d.y / v.zoom }, worldW, worldD);
}

export function clampView(v: MapView, worldW: number, worldD: number): MapView {
    return { zoom: v.zoom, cx: Math.min(worldW, Math.max(0, v.cx)), cy: Math.min(worldD, Math.max(0, v.cy)) };
}

// ─── Niebla de guerra ───────────────────────────────────────────────────────

/** Casillas descubiertas del mundo (un bit por casilla). Se guarda en base64 por personaje. */
export class FogOfWar {
    readonly cols: number;
    readonly rows: number;
    readonly bits: Uint8Array;
    private count = 0;

    constructor(
        readonly width: number,
        readonly depth: number,
        readonly cell: number,
    ) {
        this.cols = Math.ceil(width / cell);
        this.rows = Math.ceil(depth / cell);
        this.bits = new Uint8Array(Math.ceil((this.cols * this.rows) / 8));
    }

    private index(c: number, r: number): number {
        return r * this.cols + c;
    }

    isCellRevealed(c: number, r: number): boolean {
        if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return false;
        const i = this.index(c, r);
        return (this.bits[i >> 3]! & (1 << (i & 7))) !== 0;
    }

    isRevealed(x: number, y: number): boolean {
        return this.isCellRevealed(Math.floor(x / this.cell), Math.floor(y / this.cell));
    }

    /** Si (x, y) cae dentro de la rejilla de niebla (la niebla solo cubre la parcela). */
    covers(x: number, y: number): boolean {
        return x >= 0 && y >= 0 && x < this.cols * this.cell && y < this.rows * this.cell;
    }

    /**
     * PN1-16: lo que el mapa deja ver. Fuera de la rejilla no se pinta niebla (el mundo grande
     * va más allá de la parcela), así que lo que hay allí se ve; dentro, solo lo descubierto.
     */
    sees(x: number, y: number): boolean {
        return !this.covers(x, y) || this.isRevealed(x, y);
    }

    /** Descubre las casillas cuyo centro está a menos de `radius` de (x, y). Devuelve si cambió algo. */
    reveal(x: number, y: number, radius: number): boolean {
        const c0 = Math.max(0, Math.floor((x - radius) / this.cell));
        const c1 = Math.min(this.cols - 1, Math.floor((x + radius) / this.cell));
        const r0 = Math.max(0, Math.floor((y - radius) / this.cell));
        const r1 = Math.min(this.rows - 1, Math.floor((y + radius) / this.cell));
        const r2 = radius * radius;
        let changed = false;
        for (let r = r0; r <= r1; r++) {
            for (let c = c0; c <= c1; c++) {
                const cx = (c + 0.5) * this.cell - x;
                const cy = (r + 0.5) * this.cell - y;
                if (cx * cx + cy * cy > r2) continue;
                const i = this.index(c, r);
                const m = 1 << (i & 7);
                if (this.bits[i >> 3]! & m) continue;
                this.bits[i >> 3]! |= m;
                this.count++;
                changed = true;
            }
        }
        return changed;
    }

    /** Fracción del mundo descubierta (0–1). */
    get explored(): number {
        return this.count / (this.cols * this.rows);
    }

    serialize(): string {
        let s = '';
        for (const b of this.bits) s += String.fromCharCode(b);
        return btoa(s);
    }

    /** Lee lo guardado; si no cuadra con el tamaño del mundo (otro mapa, datos rotos) empieza de cero. */
    static load(saved: unknown, width: number, depth: number, cell: number): FogOfWar {
        const fog = new FogOfWar(width, depth, cell);
        if (typeof saved !== 'string') return fog;
        let raw: string;
        try {
            raw = atob(saved);
        } catch {
            return fog;
        }
        if (raw.length !== fog.bits.length) return fog;
        for (let i = 0; i < raw.length; i++) fog.bits[i] = raw.charCodeAt(i) & 0xff;
        // Bits de relleno tras la última casilla: fuera.
        const total = fog.cols * fog.rows;
        for (let i = total; i < fog.bits.length * 8; i++) fog.bits[i >> 3]! &= ~(1 << (i & 7));
        for (let i = 0; i < total; i++) if (fog.bits[i >> 3]! & (1 << (i & 7))) fog.count++;
        return fog;
    }
}

/** MAPA-NIEBLA-01: opacidad del velo de lo no explorado, y casillas en que se apaga junto al borde. */
const FOG_VEIL = 125;
const FOG_FADE_CELLS = 8;

/**
 * Opacidad (0–255) del velo en una casilla. Lo de fuera del terreno del pueblo se ve sin niebla,
 * así que el velo deja ver el relieve y se apaga hacia el borde: si no, se dibuja como un cuadrado negro.
 */
export function fogAlpha(fog: FogOfWar, col: number, row: number): number {
    if (fog.isCellRevealed(col, row)) return 0;
    const edge = Math.min(col, row, fog.cols - 1 - col, fog.rows - 1 - row);
    return Math.round(FOG_VEIL * Math.min(1, edge / FOG_FADE_CELLS));
}

/** Formato guardado de la niebla (con el tamaño de casilla, por si cambian los datos). */
export interface FogSave {
    cell: number;
    bits: string;
}

export function loadFog(saved: unknown, width: number, depth: number, cell: number): FogOfWar {
    const s = saved as Partial<FogSave> | null;
    if (!s || typeof s !== 'object' || s.cell !== cell) return new FogOfWar(width, depth, cell);
    return FogOfWar.load(s.bits, width, depth, cell);
}

export function saveFog(f: FogOfWar): FogSave {
    return { cell: f.cell, bits: f.serialize() };
}

// ─── Banderas ───────────────────────────────────────────────────────────────

export interface MapFlag {
    id: string;
    name: string;
    x: number;
    y: number;
}

export const FLAG_NAME_MAX = 32;

/** Banderas que pone el jugador en el mapa (se guardan por personaje). */
export class FlagBook {
    readonly list: MapFlag[] = [];
    private next = 1;

    constructor(
        readonly width: number,
        readonly depth: number,
        readonly max: number,
        saved: unknown = null,
    ) {
        if (!Array.isArray(saved)) return;
        for (const f of saved as unknown[]) {
            const o = f as Partial<MapFlag> | null;
            if (!o || typeof o.id !== 'string' || !Number.isFinite(o.x) || !Number.isFinite(o.y)) continue;
            if (this.list.length >= max || this.list.some((x) => x.id === o.id)) continue;
            this.list.push({
                id: o.id,
                name: FlagBook.cleanName(o.name, `Bandera ${this.list.length + 1}`),
                x: this.clampX(o.x!),
                y: this.clampY(o.y!),
            });
            const n = /^f(\d+)$/.exec(o.id);
            if (n) this.next = Math.max(this.next, Number(n[1]) + 1);
        }
    }

    static cleanName(name: unknown, fallback: string): string {
        const s = typeof name === 'string' ? name.replace(/\s+/g, ' ').trim().slice(0, FLAG_NAME_MAX) : '';
        return s || fallback;
    }

    private clampX(x: number): number {
        return Math.min(this.width, Math.max(0, x));
    }

    private clampY(y: number): number {
        return Math.min(this.depth, Math.max(0, y));
    }

    get full(): boolean {
        return this.list.length >= this.max;
    }

    /** Pone una bandera; null si ya hay el máximo. */
    add(x: number, y: number, name?: string): MapFlag | null {
        if (this.full) return null;
        const id = `f${this.next++}`;
        const f = {
            id,
            name: FlagBook.cleanName(name, `Bandera ${this.list.length + 1}`),
            x: this.clampX(x),
            y: this.clampY(y),
        };
        this.list.push(f);
        return f;
    }

    get(id: string): MapFlag | undefined {
        return this.list.find((f) => f.id === id);
    }

    rename(id: string, name: string): boolean {
        const f = this.get(id);
        if (!f) return false;
        f.name = FlagBook.cleanName(name, f.name);
        return true;
    }

    remove(id: string): boolean {
        const i = this.list.findIndex((f) => f.id === id);
        if (i < 0) return false;
        this.list.splice(i, 1);
        return true;
    }

    /** La bandera más cercana a `p` a menos de `radius` m, o null. */
    near(p: Vec, radius: number): MapFlag | null {
        let best: MapFlag | null = null;
        let bd = radius;
        for (const f of this.list) {
            const d = Math.hypot(f.x - p.x, f.y - p.y);
            if (d <= bd) {
                bd = d;
                best = f;
            }
        }
        return best;
    }

    toJSON(): MapFlag[] {
        return this.list.map((f) => ({ ...f }));
    }
}

// ─── Misión seguida ─────────────────────────────────────────────────────────

/** Lo que hace falta de la misión seguida (forma de `QuestView`). */
export interface TrackedQuest {
    id: string;
    name: string;
    state: string;
    turnIn: { id: string; name: string };
    /** `current` hace falta para seguir un rastro (REB-04); sin él se cuenta desde el primer punto. */
    objectives: { done: boolean; text: string; current?: number }[];
}

export interface QuestTarget extends Vec {
    label: string;
    /** Metros de la zona del objetivo (cacería, sitio al que llegar); sin ella, solo un punto. */
    radius?: number;
}

/** Zona de una cacería en el mapa: donde aparecen los monstruos y lo que rondan (F08). */
export const HUNT_AREA_MIN = 10;
export const HUNT_AREA_FACTOR = 2.5;

/**
 * Hacia dónde apunta la flecha de la misión: si está lista, al PNJ de la
 * entrega; si no, al primer objetivo sin cumplir que tenga lugar (punto a
 * alcanzar, zona de la cacería, PNJ con quien hablar, el sitio de pesca de la
 * misión o, si no lo dice, el agua más cercana). Recoger objetos no tiene lugar fijo: entonces no hay flecha.
 */
export function questTarget(
    q: TrackedQuest | null,
    def: QuestDef | undefined,
    npcAt: (id: string) => Vec | null,
    waters: readonly Vec[],
    from: Vec,
): QuestTarget | null {
    if (!q) return null;
    if (q.state === 'ready') {
        const p = npcAt(q.turnIn.id);
        return p ? { ...p, label: `Entregar a ${q.turnIn.name}` } : null;
    }
    if (!def) return null;
    for (const [i, o] of def.objectives.entries()) {
        if (q.objectives[i]?.done) continue;
        const label = q.objectives[i]?.text ?? o.text;
        switch (o.type) {
            case 'reach':
            case 'leave':
                return { x: o.x, y: o.y, label, radius: o.radius };
            case 'route': {
                // REB-04: la flecha apunta al siguiente punto del rastro.
                const next = o.points[q.objectives[i]?.current ?? 0];
                if (next) return { x: next.x, y: next.y, label, radius: o.radius };
                break;
            }
            case 'kill':
                if (o.spawn)
                    return {
                        x: o.spawn.x,
                        y: o.spawn.y,
                        label,
                        radius: Math.max(HUNT_AREA_MIN, o.spawn.radius * HUNT_AREA_FACTOR),
                    };
                break;
            case 'talk': {
                const p = npcAt(o.npcId);
                if (p) return { ...p, label };
                break;
            }
            case 'fish': {
                if (o.site) return { x: o.site.x, y: o.site.y, label };
                let best: Vec | null = null;
                for (const w of waters)
                    if (!best || Math.hypot(w.x - from.x, w.y - from.y) < Math.hypot(best.x - from.x, best.y - from.y))
                        best = w;
                if (best) return { x: best.x, y: best.y, label };
                break;
            }
            default:
                break;
        }
    }
    return null;
}

/** Rumbo (rad, 0 = norte, horario) de `from` a `to` en el plano. */
export function bearing(from: Vec, to: Vec): number {
    return Math.atan2(to.x - from.x, to.y - from.y);
}

/**
 * MAPA-01: rumbo del personaje para los mapas (rad, 0 = norte, horario, como `bearing` y la
 * cámara) a partir de su `facing` de la simulación (ángulo desde +x hacia +y).
 */
export function headingFromFacing(facing: number): number {
    const h = Math.PI / 2 - facing;
    return Math.atan2(Math.sin(h), Math.cos(h));
}

/**
 * MAPA-01: giro de la flecha del jugador en un mapa cuyo «arriba» es `mapYaw` (0 con el norte
 * arriba; el giro de la cámara si el minimapa gira con ella). Sin rumbo, sigue a la cámara.
 */
export function playerArrowAngle(f: { heading?: number; cameraYaw: number }, mapYaw: number): number {
    return (f.heading ?? f.cameraYaw) - mapYaw;
}
