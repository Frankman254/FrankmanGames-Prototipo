// Piedras Pintadas (piedras de viaje) y coordenadas de mapa. Lógica pura: qué piedras hay,
// cuáles conoce el jugador, cuál es su punto de reaparición y en qué «mapa»
// [x, y] está. Lo guardado vive aparte (por personaje) y se valida al leerlo.
import { Reader } from '../data/validate';

export interface StoneDef {
    id: string;
    name: string;
    x: number;
    y: number;
    /** Hacia dónde se aparece y mira la cámara al empezar (Iguanera: el guardaparque). */
    face?: { x: number; y: number };
}

/** Metros de la Piedra a los que se aparece: en su piso, entre el altar y los pilares (QA Q03). */
export const ARRIVE_METERS = 2.5;

/**
 * CDX-BLENDER-02: lo sólido de la Piedra tallada (`assets/models/piedra_viaje.glb`), relativo a su
 * centro. Cuatro pilares de 0,85 × 0,83 m a 3,55 m en los ejes y el altar de 2,2 m; el resto del
 * piso de 8,9 m se camina (creador, 2026-12-09). Medido del GLB, no es una cifra de juego.
 */
export const STONE_SOLIDS: readonly { x: number; y: number; w: number; d: number }[] = [
    { x: 3.55, y: 0, w: 0.95, d: 1.3 },
    { x: -3.55, y: 0, w: 0.95, d: 1.3 },
    { x: 0, y: 3.55, w: 1.3, d: 0.95 },
    { x: 0, y: -3.55, w: 1.3, d: 0.95 },
    { x: 0, y: 0, w: 2.2, d: 2.2 },
];

/** Rectángulos que bloquean el paso de una Piedra puesta en `at`. */
export function stoneObstacles(at: { x: number; y: number }): { x: number; y: number; w: number; d: number }[] {
    return STONE_SOLIDS.map((s) => ({ x: at.x + s.x, y: at.y + s.y, w: s.w, d: s.d }));
}

/** Sitio al lado de la Piedra (puesta en `at`) hacia `face`, o al sur si no tiene. */
export function arrivalSpot(z: StoneDef, at: { x: number; y: number }): { x: number; y: number } {
    const dx = z.face ? z.face.x - z.x : 0;
    const dy = z.face ? z.face.y - z.y : -1;
    const len = Math.hypot(dx, dy) || 1;
    return { x: at.x + (dx / len) * ARRIVE_METERS, y: at.y + (dy / len) * ARRIVE_METERS };
}

/** Navegación mínima necesaria para preparar una llegada en una página lejana. */
export interface StoneArrivalNavigation {
    ensure(x0: number, y0: number, x1: number, y1: number): void;
    nearestWalkable(p: { x: number; y: number }, maxRing?: number): number;
    center(cell: number): { x: number; y: number };
}

/**
 * Carga primero el terreno de la Piedra y sólo después decide dónde ponerla y
 * dónde aparece el personaje. Evita que un viaje a una página todavía ausente
 * use altura 0 y una rejilla «sin cargar» (agua/inmovilidad durante un cuadro).
 */
export function prepareStoneArrival(
    z: StoneDef,
    approximateStone: { x: number; y: number },
    nav: StoneArrivalNavigation,
    padding = 4,
    /** La Piedra ya está asentada (sus pilares y su altar marcados): no se vuelve a mover. */
    settled = false,
): { stone: { x: number; y: number }; arrival: { x: number; y: number } } | null {
    const approximateArrival = arrivalSpot(z, approximateStone);
    nav.ensure(
        Math.min(approximateStone.x, approximateArrival.x) - padding,
        Math.min(approximateStone.y, approximateArrival.y) - padding,
        Math.max(approximateStone.x, approximateArrival.x) + padding,
        Math.max(approximateStone.y, approximateArrival.y) + padding,
    );
    let stone = approximateStone;
    if (!settled) {
        const stoneCell = nav.nearestWalkable(approximateStone);
        if (stoneCell < 0) return null;
        stone = nav.center(stoneCell);
    }
    const wanted = arrivalSpot(z, stone);
    const arrivalCell = nav.nearestWalkable(wanted);
    return { stone, arrival: arrivalCell >= 0 ? nav.center(arrivalCell) : stone };
}

/** Rumbo de cámara (grados, el de `CameraRig`) para mirar desde `from` hacia `face`; null sin él. */
export function faceYawDeg(z: StoneDef, from: { x: number; y: number }): number | null {
    if (!z.face) return null;
    return (Math.atan2(z.face.x - from.x, z.face.y - from.y) * 180) / Math.PI;
}

export interface StoneDestination {
    id: string;
    name: string;
    from: string;
}

export interface StonesDef {
    activateRadius: number;
    coordCellMeters: number;
    /** Piedra de partida: conocida desde el principio y reaparición por defecto. */
    home: string;
    /** Piedra donde empieza un personaje nuevo (por defecto, home). */
    start: string;
    stones: StoneDef[];
    /** Mapas aparte sin piedra propia en el mundo: salen en la lista de la Piedra `from`. */
    destinations: StoneDestination[];
}

export function parseStones(raw: unknown): StonesDef {
    const r = new Reader('stones.json');
    const o = r.obj(raw);
    const stones = r.arr(o, 'stones').map((z, i) => {
        const c = r.child(`stones.${i}`);
        const zo = c.obj(z);
        const stone: StoneDef = { id: c.str(zo, 'id'), name: c.str(zo, 'name'), x: c.num(zo, 'x'), y: c.num(zo, 'y') };
        if (zo['face'] !== undefined) {
            const f = c.child('face');
            const fo = f.obj(zo['face']);
            stone.face = { x: f.num(fo, 'x'), y: f.num(fo, 'y') };
        }
        return stone;
    });
    const ids = new Set<string>();
    for (const z of stones) {
        if (ids.has(z.id)) r.fail('stones', `id repetido "${z.id}"`);
        ids.add(z.id);
    }
    const home = r.str(o, 'home');
    if (!ids.has(home)) r.fail('home', `piedra desconocida "${home}"`);
    const start = o['start'] === undefined ? home : r.str(o, 'start');
    if (!ids.has(start)) r.fail('start', `piedra desconocida "${start}"`);
    const destinations = (o['destinations'] === undefined ? [] : r.arr(o, 'destinations')).map((v, i) => {
        const c = r.child(`destinations.${i}`);
        const d = c.obj(v);
        const out = { id: c.str(d, 'id'), name: c.str(d, 'name'), from: c.str(d, 'from') };
        if (ids.has(out.id)) c.fail('id', `id repetido "${out.id}"`);
        if (!ids.has(out.from)) c.fail('from', `piedra desconocida "${out.from}"`);
        return out;
    });
    return {
        activateRadius: r.num(o, 'activateRadius', { min: 0.5, max: 20 }),
        coordCellMeters: r.num(o, 'coordCellMeters', { min: 1, max: 256 }),
        home,
        start,
        stones,
        destinations,
    };
}

/** Coordenadas de mapa: el centro del mundo es [0, 0]. */
export function mapCoords(x: number, y: number, worldW: number, worldD: number, cell: number): [number, number] {
    return [Math.floor((x - worldW / 2) / cell), Math.floor((y - worldD / 2) / cell)];
}

/** Lo que el jugador sabe de las Piedras Pintadas (se guarda por personaje). */
export interface StoneProgress {
    known: string[];
    respawn: string;
}

export class StoneBook {
    /** Definición viva (modo edición: `stones.json` se reemplaza aquí). */
    def: StonesDef;
    progress: StoneProgress;

    constructor(def: StonesDef, saved: unknown = null) {
        this.def = def;
        this.progress = StoneBook.normalize(def, saved);
    }

    static normalize(def: StonesDef, saved: unknown): StoneProgress {
        const ids = new Set(def.stones.map((z) => z.id));
        const s = (saved && typeof saved === 'object' ? saved : {}) as Partial<Record<keyof StoneProgress, unknown>>;
        // Un personaje nuevo solo conoce la Piedra donde empieza; uno guardado, siempre la de casa.
        const fresh = !Array.isArray(s.known);
        const known = fresh
            ? []
            : (s.known as unknown[]).filter((k): k is string => typeof k === 'string' && ids.has(k));
        const base = fresh ? def.start : def.home;
        if (!known.includes(base)) known.unshift(base);
        const respawn = typeof s.respawn === 'string' && known.includes(s.respawn) ? s.respawn : base;
        return { known: [...new Set(known)], respawn };
    }

    get(id: string): StoneDef | undefined {
        return this.def.stones.find((z) => z.id === id);
    }

    knows(id: string): boolean {
        return this.progress.known.includes(id);
    }

    get respawn(): StoneDef {
        return this.get(this.progress.respawn)!;
    }

    /** Piedras conocidas, en el orden de los datos. */
    known(): StoneDef[] {
        return this.def.stones.filter((z) => this.knows(z.id));
    }

    /**
     * El jugador pasa por `pos` (con las posiciones reales de cada piedra ya
     * ajustadas al suelo caminable). Devuelve la piedra que acaba de activar por
     * primera vez, o null. Tocarla no cambia el punto de regreso: eso se elige
     * a mano en el menú de la piedra (creador, 2026-11-10).
     */
    touch(pos: { x: number; y: number }, at: (z: StoneDef) => { x: number; y: number }): StoneDef | null {
        const r2 = this.def.activateRadius ** 2;
        for (const z of this.def.stones) {
            const p = at(z);
            if ((p.x - pos.x) ** 2 + (p.y - pos.y) ** 2 > r2) continue;
            const fresh = !this.knows(z.id);
            if (fresh) this.progress.known.push(z.id);
            return fresh ? z : null;
        }
        return null;
    }
}
