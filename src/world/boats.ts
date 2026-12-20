// Lanchas: un muelle donde se sube y el sitio donde te deja. Puro.
// PN1-06: una sola lancha va y viene con Nena. Atraca junto a un muelle (`boat`), el jugador sube
// desde su punto (`x`, `y`), la lancha sigue la ruta (`via`) hasta el atraque del otro muelle a
// velocidad constante y lo deja en el borde de ese muelle (`to`). Nena se queda allí (`boatman`).
import { Reader } from '../data/validate';

export interface Vec2 {
    x: number;
    y: number;
}

export interface BoatDef extends Vec2 {
    id: string;
    /** Lo que se lee al subir: «Lancha a Pedasol». */
    name: string;
    /** Donde aparece el jugador al llegar. */
    to: Vec2;
    /** Aviso al llegar. */
    arrive: string;
    /** Misión que abre esta lancha la primera vez. */
    requires: string | null;
    /** Aviso si aún no se puede subir. */
    waitText: string;
    /** PN1-06: dónde flota la lancha atracada en este muelle y hacia dónde mira. */
    boat: Vec2 & { rotDeg: number };
    /** Puntos de agua por los que pasa la lancha camino del otro muelle. */
    via: Vec2[];
    /** PNJ que lleva la lancha y dónde espera en este muelle. */
    boatman: { npc: string; x: number; y: number } | null;
    /** Pasaje en monedas a partir del segundo viaje (PROPUESTA). */
    fare: number;
    /** Aviso si no alcanza el pasaje. */
    fareText: string;
}

export function parseBoats(raw: unknown): BoatDef[] {
    const r = new Reader('stones.json');
    const o = r.obj(raw);
    if (o['boats'] === undefined) return [];
    const ids = new Set<string>();
    return r.arr(o, 'boats').map((b, i) => {
        const c = r.child(`boats.${i}`);
        const bo = c.obj(b);
        const id = c.str(bo, 'id');
        if (ids.has(id)) c.fail('id', `id repetido "${id}"`);
        ids.add(id);
        const tc = c.child('to');
        const to = tc.obj(bo['to']);
        const pt = (key: string, v: unknown): Vec2 => {
            const pc = c.child(key);
            const po = pc.obj(v);
            return { x: pc.num(po, 'x'), y: pc.num(po, 'y') };
        };
        const x = c.num(bo, 'x');
        const y = c.num(bo, 'y');
        const bc = c.child('boat');
        const boatO = bo['boat'] === undefined ? null : bc.obj(bo['boat']);
        const manC = c.child('boatman');
        const manO = bo['boatman'] === undefined ? null : manC.obj(bo['boatman']);
        return {
            id,
            name: c.str(bo, 'name'),
            x,
            y,
            to: { x: tc.num(to, 'x'), y: tc.num(to, 'y') },
            arrive: c.str(bo, 'arrive'),
            requires: bo['requires'] === undefined ? null : c.str(bo, 'requires'),
            waitText: bo['waitText'] === undefined ? '' : c.str(bo, 'waitText'),
            boat: boatO
                ? { x: bc.num(boatO, 'x'), y: bc.num(boatO, 'y'), rotDeg: bc.num(boatO, 'rotDeg', { def: 0 }) }
                : { x, y, rotDeg: 0 },
            via: bo['via'] === undefined ? [] : c.arr(bo, 'via').map((v, k) => pt(`via[${k}]`, v)),
            boatman: manO ? { npc: manC.str(manO, 'npc'), x: manC.num(manO, 'x'), y: manC.num(manO, 'y') } : null,
            fare: c.num(bo, 'fare', { int: true, min: 0, def: 0 }),
            fareText: bo['fareText'] === undefined ? '' : c.str(bo, 'fareText'),
        };
    });
}

/** Metros alrededor del muelle en los que un clic cuenta como «subir a la lancha». */
export const BOAT_CLICK_RADIUS = 4;
/** Metros del muelle a los que ya se sube. */
export const BOAT_BOARD_RADIUS = 1.8;

/** La lancha cuyo muelle está bajo un clic, o null. */
export function boatAt<T extends Vec2>(boats: readonly T[], p: Vec2): T | null {
    let best: T | null = null;
    let bestD = BOAT_CLICK_RADIUS;
    for (const b of boats) {
        const d = Math.hypot(b.x - p.x, b.y - p.y);
        if (d <= bestD) {
            bestD = d;
            best = b;
        }
    }
    return best;
}

/**
 * ¿Puede subir? La primera salida espera a su misión; quien ya pisó tierra firme
 * (conoce otra Piedra) vuelve a subir sin repetirla.
 */
export function boatOpen(
    b: Pick<BoatDef, 'requires'>,
    questDone: (id: string) => boolean,
    knownStones: readonly string[],
    start: string,
): boolean {
    return b.requires === null || questDone(b.requires) || knownStones.some((s) => s !== start);
}

/** ¿Ya está el jugador en el muelle? */
export function canBoard(b: Vec2, p: Vec2): boolean {
    return Math.hypot(b.x - p.x, b.y - p.y) <= BOAT_BOARD_RADIUS;
}

/** Casco de `lancha.glb` en metros (eslora × manga), y lo que se perdona alrededor al pulsarlo. */
export const BOAT_HULL = { length: 4.6, beam: 1.5, margin: 0.15 };

/**
 * La lancha que está bajo un clic, o null. PN1-06: solo cuenta su casco; el muelle se camina
 * (antes, todo clic a 4 m zarpaba y cobraba).
 */
export function boatClicked(boats: readonly BoatDef[], p: Vec2): BoatDef | null {
    const halfL = BOAT_HULL.length / 2 + BOAT_HULL.margin;
    const halfB = BOAT_HULL.beam / 2 + BOAT_HULL.margin;
    for (const b of boats) {
        const r = (b.boat.rotDeg * Math.PI) / 180;
        const dx = p.x - b.boat.x;
        const dy = p.y - b.boat.y;
        const along = dx * Math.cos(r) - dy * Math.sin(r);
        const across = dx * Math.sin(r) + dy * Math.cos(r);
        if (Math.abs(along) <= halfL && Math.abs(across) <= halfB) return b;
    }
    return null;
}

/** Metros a los que Nena ya espera en un muelle: más lejos que lo que se dibuja la lancha. */
export const BOAT_WAIT_RADIUS = 100;

/**
 * El muelle que el jugador tiene cerca, o null. La lancha es una sola: quien vuelve por Piedra o
 * reaparece en la otra orilla la encuentra atracada allí, y no un muelle vacío.
 */
export function boatDockNear(boats: readonly BoatDef[], p: Vec2): BoatDef | null {
    return boats.find((b) => Math.hypot(b.x - p.x, b.y - p.y) <= BOAT_WAIT_RADIUS) ?? null;
}

/** El muelle de llegada: la lancha cuyo punto de subida está más cerca de `to`. */
export function boatReturn(boats: readonly BoatDef[], b: BoatDef): BoatDef | null {
    let best: BoatDef | null = null;
    let bestD = Infinity;
    for (const o of boats) {
        if (o.id === b.id) continue;
        const d = Math.hypot(o.x - b.to.x, o.y - b.to.y);
        if (d < bestD) {
            bestD = d;
            best = o;
        }
    }
    return best;
}

// --- PN1-06: el viaje ---------------------------------------------------------------------------

/** Metros por segundo de la lancha (PROPUESTA): ~230 m de cruce en ~25 s. */
export const BOAT_SPEED = 9;
/** Segundos que tarda Nena en subir antes de zarpar, y en bajar al llegar. */
export const BOAT_EMBARK_SECONDS = 1.6;
/** Dónde van, respecto al centro de la lancha y en metros a lo largo de su eje X, el jugador y Nena (al motor). */
export const BOAT_SEAT_PLAYER = -0.9;
export const BOAT_SEAT_BOATMAN = 1.9;

/** Ruta completa de atraque a atraque. */
export function boatRoute(from: BoatDef, to: BoatDef): Vec2[] {
    return [{ x: from.boat.x, y: from.boat.y }, ...from.via, { x: to.boat.x, y: to.boat.y }];
}

export function routeLength(route: readonly Vec2[]): number {
    let l = 0;
    for (let i = 1; i < route.length; i++) l += Math.hypot(route[i]!.x - route[i - 1]!.x, route[i]!.y - route[i - 1]!.y);
    return l;
}

/** Punto y rumbo (unitario) a `s` metros del inicio de la ruta; se queda en los extremos. */
export function routeAt(route: readonly Vec2[], s: number): { x: number; y: number; dx: number; dy: number } {
    let left = Math.max(0, s);
    for (let i = 1; i < route.length; i++) {
        const a = route[i - 1]!;
        const b = route[i]!;
        const l = Math.hypot(b.x - a.x, b.y - a.y);
        if (l < 1e-6) continue;
        const dx = (b.x - a.x) / l;
        const dy = (b.y - a.y) / l;
        if (left <= l || i === route.length - 1) {
            const t = Math.min(left, l);
            return { x: a.x + dx * t, y: a.y + dy * t, dx, dy };
        }
        left -= l;
    }
    const p = route[0] ?? { x: 0, y: 0 };
    return { x: p.x, y: p.y, dx: 1, dy: 0 };
}

/**
 * Giro (grados) para que la proa de la lancha mire hacia (dx, dy) del mundo. El motor del modelo
 * (`lancha.glb`) va en su +X, así que la proa es −X: se gira media vuelta respecto al eje X.
 */
export function headingDeg(dx: number, dy: number): number {
    return (Math.atan2(-dy, dx) * 180) / Math.PI + 180;
}

/** Interpola ángulos en grados por el camino corto. */
function lerpDeg(a: number, b: number, t: number): number {
    const d = ((((b - a) % 360) + 540) % 360) - 180;
    return a + d * t;
}

export type RidePhase = 'embark' | 'sail' | 'disembark' | 'done';

/**
 * Un viaje: Nena sube (`embark`), la lancha navega la ruta a velocidad constante (`sail`) y al
 * atracar el jugador baja al borde del muelle y Nena a su sitio (`disembark`). Saltable.
 * `boatman` es dónde estaba Nena al empezar (null si no hay PNJ que la lleve).
 */
export class BoatRide {
    readonly route: Vec2[];
    readonly length: number;
    phase: RidePhase = 'embark';
    private t = 0;
    private s = 0;

    constructor(
        readonly from: BoatDef,
        readonly to: BoatDef,
        private readonly boatmanStart: Vec2 | null,
        private readonly playerStart: Vec2,
    ) {
        this.route = boatRoute(from, to);
        this.length = routeLength(this.route);
    }

    get seconds(): number {
        return this.length / BOAT_SPEED + 2 * BOAT_EMBARK_SECONDS;
    }

    update(dt: number): void {
        if (this.phase === 'done') return;
        this.t += Math.max(0, dt);
        if (this.phase === 'embark' && this.t >= BOAT_EMBARK_SECONDS) {
            this.phase = 'sail';
            this.t = 0;
        }
        if (this.phase === 'sail') {
            this.s = Math.min(this.length, this.t * BOAT_SPEED);
            if (this.s >= this.length) {
                this.phase = 'disembark';
                this.t = 0;
            }
        }
        if (this.phase === 'disembark' && this.t >= BOAT_EMBARK_SECONDS) this.phase = 'done';
    }

    /** Salta al final: lancha atracada y cada uno en su sitio. */
    skip(): void {
        this.s = this.length;
        this.phase = 'done';
    }

    /** Dónde está la lancha y hacia dónde mira (grados del modelo). */
    get boat(): { x: number; y: number; rotDeg: number } {
        if (this.phase === 'embark') return { ...this.from.boat };
        if (this.phase === 'disembark' || this.phase === 'done') return { ...this.to.boat };
        const p = routeAt(this.route, this.s);
        // Al zarpar y al atracar gira despacio desde y hacia el rumbo de atraque.
        const turn = Math.min(1, this.s / 12, (this.length - this.s) / 12);
        const end = this.s < this.length / 2 ? this.from.boat.rotDeg : this.to.boat.rotDeg;
        return { x: p.x, y: p.y, rotDeg: lerpDeg(end, headingDeg(p.dx, p.dy), Math.max(0, turn)) };
    }

    private seat(along: number): Vec2 {
        const b = this.boat;
        const r = (b.rotDeg * Math.PI) / 180;
        return { x: b.x + Math.cos(r) * along, y: b.y - Math.sin(r) * along };
    }

    /** Dónde va el jugador: subido en la lancha salvo al bajar, que camina al borde del muelle. */
    get player(): Vec2 {
        if (this.phase === 'done') return { ...this.from.to };
        const seat = this.seat(BOAT_SEAT_PLAYER);
        if (this.phase === 'embark') return lerp(this.playerStart, seat, Math.min(1, this.t / (BOAT_EMBARK_SECONDS * 0.6)));
        if (this.phase === 'disembark') return lerp(seat, this.from.to, Math.min(1, this.t / BOAT_EMBARK_SECONDS));
        return seat;
    }

    /** Dónde va Nena (null si la lancha no la lleva nadie). */
    get boatman(): Vec2 | null {
        if (!this.boatmanStart) return null;
        const end = this.to.boatman ?? this.from.to;
        if (this.phase === 'done') return { x: end.x, y: end.y };
        const seat = this.seat(BOAT_SEAT_BOATMAN);
        if (this.phase === 'embark') return lerp(this.boatmanStart, seat, Math.min(1, this.t / BOAT_EMBARK_SECONDS));
        if (this.phase === 'disembark') return lerp(seat, end, Math.min(1, this.t / BOAT_EMBARK_SECONDS));
        return seat;
    }
}

function lerp(a: Vec2, b: Vec2, t: number): Vec2 {
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** Lo que se guarda de la lancha por personaje: en qué muelle atraca y cuántos viajes lleva. */
export interface BoatState {
    dock: string;
    trips: number;
}

export function parseBoatState(raw: unknown, boats: readonly BoatDef[]): BoatState {
    const first = boats[0]?.id ?? '';
    if (!raw || typeof raw !== 'object') return { dock: first, trips: 0 };
    const o = raw as Record<string, unknown>;
    const dock = typeof o['dock'] === 'string' && boats.some((b) => b.id === o['dock']) ? (o['dock'] as string) : first;
    const trips = typeof o['trips'] === 'number' && Number.isFinite(o['trips']) ? Math.max(0, Math.floor(o['trips'])) : 0;
    return { dock, trips };
}

/** Pasaje de este viaje: el primer cruce es el de la misión y no se cobra. */
export function boatFare(b: BoatDef, state: BoatState): number {
    return state.trips === 0 ? 0 : b.fare;
}
