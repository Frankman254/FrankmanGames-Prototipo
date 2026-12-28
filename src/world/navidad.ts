// NAV-03 (creador, 2026-11-27: «me gustaria armar un mapa estilo navidad […]»; «el mapa de navidad
// recuerda ponerle una piedra de teletransporte»). Mapa aparte como la barriada (docs/COMO_CREAR.md §3.2):
// se llega eligiéndolo en la lista de la Piedra Pintada de Villa Raspadura y se sale por la piedra de su plaza.
// Puro: lo usan la escena, el dibujo y las pruebas. Todo lo que devuelve está en metros del mundo
// (zona + `origen`). Las piezas son nodos de assets/models/navidad.glb (NAV-02).
import vidaJson from '../../data/navidad_vida.json';
import navidadJson from '../../data/navidad.json';
import type { RectObstacle } from '../sim/navGrid';
import type { Vec2 } from '../core/vec2';
import type { Resident } from './residents';

/** ISLA-NAV-01: dónde está en el mapa de Panamá (golfo de los Mosquitos) y con qué clave se recuerda haberla pisado. */
export const ISLA_SORPRESA = { id: 'isla_navidad', lon: -81.35, lat: 9.45 } as const;

/** Destino de la Piedra Pintada de Villa Raspadura que lleva aquí (data/stones.json → destinations). */
export const NAVIDAD_STONE = 'navidad';

interface Sitio {
    x: number;
    y: number;
    rotDeg?: number;
    modelo?: string;
}

export interface NavidadDef {
    nombre: string;
    origen: Vec2;
    ancho: number;
    fondo: number;
    nieve: { activa: boolean; densidad: number };
    plaza: { x: number; y: number; radio: number };
    arbol: Sitio & { modelo: string };
    regalos: Array<Sitio & { modelo: string }>;
    nacimiento: Sitio & { modelo: string };
    paseo: { x: number; y0: number; y1: number; ancho: number };
    piedra: Vec2;
    inicio: Vec2;
    casitas: Array<Sitio & { id: string; modelo: string; rotDeg: number }>;
    faroles: Vec2[];
    munecos: Array<Sitio & { modelo: string }>;
    bancas: Array<Sitio & { modelo: string }>;
    /** NAV-PUL-01: tramos pisados además del paseo y la plaza. */
    senderos: Array<{ de: [number, number]; a: [number, number]; ancho: number }>;
    /** ISLA-NAV-01: rectángulo del pueblo, el que cierra la cerca; la isla sigue por fuera. */
    pueblo: { x: number; y: number; ancho: number; fondo: number };
    /** Orilla: `margen` hasta el borde del mapa, radio de las esquinas, vaivén de la línea y ancho de la playa. */
    costa: { margen: number; esquina: number; onda: number; playa: number };
    /** Cerca de madera del pueblo, a `margen` metros de su borde y abierta donde la cruza un sendero. */
    cerca: { margen: number };
    /** Pinos nevados: `fuera` = ancho del cinturón pasado el borde; `claro` = radio libre desde la plaza. */
    bosque: { semilla: number; paso: number; fuera: number; claro: number; densidad: number };
    matas: { paso: number; densidad: number };
    fogatas: Vec2[];
    /** Piezas de otros GLB del juego; `huella` = ancho y fondo que cierran el paso. */
    decorado: Array<{
        glb: string;
        modelo: string;
        x: number;
        y: number;
        rotDeg: number;
        huella: [number, number];
        escala?: number;
    }>;
    rincones: NavidadRincon[];
}

/** Rincón de una familia de bichos: claro de tierra propia, sus faroles y la boca de su mazmorra. */
export interface NavidadRincon {
    id: string;
    nombre: string;
    x: number;
    y: number;
    radio: number;
    suelo: [number, number, number];
    /** Suelo a franjas de colores, como un tapete de pesebre. */
    alfombra: boolean;
    /** Zona grande de la isla: no es un claro de tierra, solo tiñe la nieve con `tinte`. */
    campo?: boolean;
    tinte?: [number, number, number];
    faroles: Vec2[];
    boca: { dungeon: string; x: number; y: number; facingDeg: number };
}

export const NAVIDAD: NavidadDef = navidadJson as unknown as NavidadDef;
/** Nombre para rótulos, sin la marca de provisional. */
export const NAVIDAD_TITULO = NAVIDAD.nombre.split(' (')[0]!;

/** Una pieza colocada: `modelo` es un nodo de navidad.glb; rotDeg 0 = fachada a −y. */
export interface NavidadPieza {
    modelo: string;
    x: number;
    y: number;
    rotDeg: number;
}

/** Guirnalda tendida de un farol a otro (el nodo mide 6 m a lo largo de su eje). */
export interface NavidadGuirnalda {
    desde: Vec2;
    hasta: Vec2;
}

/** Huella en planta de cada nodo, para los obstáculos (ancho en x, fondo en y, sin girar). */
const HUELLA: Record<string, { w: number; d: number }> = {
    arbol_navidad: { w: 5.6, d: 5.6 },
    nacimiento: { w: 8.4, d: 5 },
    casita_nevada_a: { w: 7.2, d: 5.6 },
    casita_nevada_b: { w: 7.2, d: 5.6 },
    casita_nevada_c: { w: 7.2, d: 5.6 },
    farol_navidad: { w: 0.4, d: 0.4 },
    muneco_nieve: { w: 1.3, d: 1.3 },
    banca_nevada: { w: 1.8, d: 0.7 },
};

const LARGO_GUIRNALDA = 6;
/** Lado que ocupa la boca de una mazmorra (como la de la Cripta en data/terrain.json). */
const BOCA = 5;

/** Rectángulo de la zona en el mundo. */
export function navidadBounds(def: NavidadDef = NAVIDAD): { x0: number; y0: number; x1: number; y1: number } {
    return { x0: def.origen.x, y0: def.origen.y, x1: def.origen.x + def.ancho, y1: def.origen.y + def.fondo };
}

const mundo = (def: NavidadDef, p: Vec2): Vec2 => ({ x: def.origen.x + p.x, y: def.origen.y + p.y });

/** Boca de cada mazmorra, en el mundo (la misma `entrance` que lleva su dungeon.json). */
export function navidadBocas(def: NavidadDef = NAVIDAD): Array<Vec2 & { dungeon: string; facingDeg: number }> {
    return def.rincones.map((r) => ({ ...mundo(def, r.boca), dungeon: r.boca.dungeon, facingDeg: r.boca.facingDeg }));
}

/** El rincón más cercano y cuánto manda ahí su suelo (0 = nada, 1 = dentro). */
export function navidadRincon(
    wx: number,
    wy: number,
    def: NavidadDef = NAVIDAD,
): { rincon: NavidadRincon; peso: number; dist: number } | null {
    const x = wx - def.origen.x;
    const y = wy - def.origen.y;
    let best: { rincon: NavidadRincon; peso: number; dist: number } | null = null;
    for (const rincon of def.rincones) {
        const dist = Math.hypot(x - rincon.x, y - rincon.y);
        const peso = 1 - escalon(rincon.campo ? -14 : -2, 7, dist - rincon.radio);
        if (peso > 0 && (!best || peso > best.peso)) best = { rincon, peso, dist };
    }
    return best;
}

/** Piedra de la plaza: se vuelve por ella. */
export function navidadPiedra(def: NavidadDef = NAVIDAD): Vec2 {
    return mundo(def, def.piedra);
}

/** Donde aparece el jugador al llegar. */
export function navidadInicio(def: NavidadDef = NAVIDAD): Vec2 {
    return mundo(def, def.inicio);
}

/** Faroles del anillo de la plaza y del paseo, en el mundo. */
export function navidadFaroles(def: NavidadDef = NAVIDAD): Vec2[] {
    return def.faroles.map((f) => mundo(def, f));
}

/** Todas las piezas fijas del mapa, salvo guirnaldas. */
export function navidadPiezas(def: NavidadDef = NAVIDAD): NavidadPieza[] {
    const pieza = (s: Sitio, modelo: string): NavidadPieza => ({ modelo, ...mundo(def, s), rotDeg: s.rotDeg ?? 0 });
    return [
        pieza(def.arbol, def.arbol.modelo),
        ...def.regalos.map((r) => pieza(r, r.modelo)),
        pieza(def.nacimiento, def.nacimiento.modelo),
        ...def.casitas.map((c) => pieza(c, c.modelo)),
        ...def.faroles.map((f) => pieza(f, 'farol_navidad')),
        ...def.munecos.map((m) => pieza(m, m.modelo)),
        ...def.bancas.map((b) => pieza(b, b.modelo)),
        ...def.rincones.flatMap((r) => r.faroles.map((f) => pieza(f, 'farol_navidad'))),
    ];
}

/** Faroles del anillo: los que quedan dentro de la plaza (los del paseo caen fuera). */
function anillo(def: NavidadDef): Vec2[] {
    const { x, y, radio } = def.plaza;
    return def.faroles
        .filter((f) => Math.hypot(f.x - x, f.y - y) <= radio)
        .sort((a, b) => Math.atan2(a.y - y, a.x - x) - Math.atan2(b.y - y, b.x - x));
}

/** Guirnaldas entre faroles vecinos del anillo de la plaza («entre faroles vecinos del anillo»). */
export function navidadGuirnaldas(def: NavidadDef = NAVIDAD): NavidadGuirnalda[] {
    const ring = anillo(def);
    if (ring.length < 2) return [];
    return ring.map((f, i) => ({ desde: mundo(def, f), hasta: mundo(def, ring[(i + 1) % ring.length]!) }));
}

/** Escala a lo largo de la guirnalda para que llegue de un farol al otro. */
export function guirnaldaEscala(g: NavidadGuirnalda): number {
    return Math.hypot(g.hasta.x - g.desde.x, g.hasta.y - g.desde.y) / LARGO_GUIRNALDA;
}

/** Guirnaldas del paseo: a lo largo de cada hilera de faroles y cruzando de un farol al de enfrente. */
export function navidadGuirnaldasPaseo(def: NavidadDef = NAVIDAD): NavidadGuirnalda[] {
    const lado = (s: number): Vec2[] =>
        def.faroles
            .filter((f) => f.y > def.plaza.y + def.plaza.radio && Math.sign(f.x - def.paseo.x) === s)
            .sort((a, b) => a.y - b.y);
    const izq = lado(-1);
    const der = lado(1);
    const out: NavidadGuirnalda[] = [];
    for (const fila of [izq, der])
        for (let i = 1; i < fila.length; i++)
            out.push({ desde: mundo(def, fila[i - 1]!), hasta: mundo(def, fila[i]!) });
    for (let i = 0; i < Math.min(izq.length, der.length); i++)
        out.push({ desde: mundo(def, izq[i]!), hasta: mundo(def, der[i]!) });
    return out;
}

/** Bombillos de colores sobre la cuerda de cada guirnalda (altura de la cuerda: scripts/blender/navidad.py). */
export function navidadBombillos(def: NavidadDef = NAVIDAD): Array<{ x: number; y: number; z: number }> {
    const POR_TRAMO = 9;
    const out: Array<{ x: number; y: number; z: number }> = [];
    for (const g of [...navidadGuirnaldas(def), ...navidadGuirnaldasPaseo(def)])
        for (let i = 0; i < POR_TRAMO; i++) {
            const t = (i + 0.5) / POR_TRAMO;
            out.push({
                x: g.desde.x + (g.hasta.x - g.desde.x) * t,
                y: 3.0 - 0.55 * (1 - (2 * t - 1) ** 2) + 0.04,
                z: g.desde.y + (g.hasta.y - g.desde.y) * t,
            });
        }
    return out;
}

/** Azar fijo 0–1 para un punto de la rejilla: el mapa sale igual siempre, sin `Math.random`. */
function azar(i: number, j: number, k: number): number {
    let h = (Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Ruido suave 0–1 (rejilla de azar interpolada). */
function ruido(x: number, y: number, k: number): number {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const s = (t: number): number => t * t * (3 - 2 * t);
    const u = s(x - i);
    const v = s(y - j);
    const a = azar(i, j, k) * (1 - u) + azar(i + 1, j, k) * u;
    const b = azar(i, j + 1, k) * (1 - u) + azar(i + 1, j + 1, k) * u;
    return a * (1 - v) + b * v;
}

const escalon = (a: number, b: number, x: number): number => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
};

function distSegmento(x: number, y: number, a: readonly number[], b: readonly number[]): number {
    const dx = b[0]! - a[0]!;
    const dy = b[1]! - a[1]!;
    const t = Math.min(1, Math.max(0, ((x - a[0]!) * dx + (y - a[1]!) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - a[0]! - dx * t, y - a[1]! - dy * t);
}

/** Metros hasta el suelo pisado (negativo = dentro). Coordenadas de la zona, sin `origen`. */
function distPisado(def: NavidadDef, x: number, y: number): number {
    let d = Math.hypot(x - def.plaza.x, y - def.plaza.y) - def.plaza.radio;
    const pz = def.paseo;
    d = Math.min(d, distSegmento(x, y, [pz.x, pz.y0 - 3], [pz.x, pz.y1]) - pz.ancho / 2);
    for (const s of def.senderos) d = Math.min(d, distSegmento(x, y, s.de, s.a) - s.ancho / 2);
    for (const f of def.fogatas) d = Math.min(d, Math.hypot(x - f.x, y - f.y) - 3.4);
    for (const r of def.rincones) if (!r.campo) d = Math.min(d, Math.hypot(x - r.x, y - r.y) - r.radio);
    return d;
}

/** Cuánto asoma la tierra: 0 = nieve limpia, 1 = tierra pisada. Bordes irregulares, no de compás. */
export function navidadPisado(wx: number, wy: number, def: NavidadDef = NAVIDAD): number {
    const x = wx - def.origen.x;
    const y = wy - def.origen.y;
    const borde = distPisado(def, x, y) + (ruido(x / 2.3, y / 2.3, 5) - 0.5) * 3;
    const parches = 0.78 + 0.22 * ruido(x / 1.7, y / 1.7, 9);
    return (1 - escalon(-1.6, 1.4, borde)) * parches;
}

export interface NavidadLosa {
    x: number;
    y: number;
    rotDeg: number;
    escala: number;
    /** 0 = piedra limpia, 1 = con nieve encima. */
    tono: 0 | 1;
}

/** Empedrado: anillos de losas alrededor del árbol y una calzada por el paseo, con huecos donde ya no quedan. */
export function navidadLosas(def: NavidadDef = NAVIDAD): NavidadLosa[] {
    const out: NavidadLosa[] = [];
    const pon = (x: number, y: number, rotDeg: number, i: number, j: number, hueco: number): void => {
        if (azar(i, j, 31) < hueco) return;
        out.push({
            x: def.origen.x + x + (azar(i, j, 32) - 0.5) * 0.16,
            y: def.origen.y + y + (azar(i, j, 33) - 0.5) * 0.16,
            rotDeg: rotDeg + (azar(i, j, 34) - 0.5) * 14,
            escala: 0.88 + 0.2 * azar(i, j, 35),
            tono: azar(i, j, 36) < 0.24 ? 1 : 0,
        });
    };
    let anillo = 0;
    for (let r = 5.4; r < def.plaza.radio - 0.6; r += 1.18, anillo++) {
        const n = Math.round((2 * Math.PI * r) / 1.42);
        for (let i = 0; i < n; i++) {
            const a = ((i + (anillo % 2) / 2) / n) * 2 * Math.PI;
            // Más huecos hacia fuera: el empedrado se va perdiendo en la tierra.
            const hueco = 0.08 + 0.42 * escalon(def.plaza.radio * 0.6, def.plaza.radio, r);
            const x = def.plaza.x + Math.cos(a) * r;
            pon(x, def.plaza.y + Math.sin(a) * r, 90 - (a * 180) / Math.PI, anillo, i, hueco);
        }
    }
    const pz = def.paseo;
    let fila = 0;
    for (let y = pz.y1 - 0.8; y > pz.y0 + 2; y -= 1.18, fila++) {
        if (Math.hypot(pz.x - def.plaza.x, y - def.plaza.y) < def.plaza.radio - 0.4) continue;
        for (let c = -1; c <= 1; c++) pon(pz.x + (c + (fila % 2) * 0.5 - 0.25) * 1.42, y, 0, 900 + fila, c + 5, 0.3);
    }
    return out;
}

/** Metros más allá de la orilla (negativo = tierra firme), en coordenadas del mundo. */
export function navidadCosta(wx: number, wy: number, def: NavidadDef = NAVIDAD): number {
    const { margen, esquina, onda } = def.costa;
    const x = wx - def.origen.x;
    const y = wy - def.origen.y;
    const qx = Math.max(0, Math.abs(x - def.ancho / 2) - def.ancho / 2 + margen + esquina);
    const qy = Math.max(0, Math.abs(y - def.fondo / 2) - def.fondo / 2 + margen + esquina);
    const vaiven = ruido(x / 26, y / 26, 71) * 0.75 + ruido(x / 9, y / 9, 72) * 0.25 - 0.5;
    return Math.hypot(qx, qy) - esquina + vaiven * onda;
}

/** Línea de la orilla, en el mundo: para el mapa y la espuma. `fuera` la separa hacia el mar. */
export function navidadOrilla(def: NavidadDef = NAVIDAD, fuera = 0): Vec2[] {
    const c = mundo(def, { x: def.ancho / 2, y: def.fondo / 2 });
    const out: Vec2[] = [];
    for (let i = 0; i < 180; i++) {
        const a = (i / 180) * 2 * Math.PI;
        let r = 120;
        while (navidadCosta(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, def) < fuera) r += 0.5;
        out.push({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r });
    }
    return out;
}

/** Altura del terreno: llano donde se camina y fondo del mar pasada la orilla. */
export function navidadAltura(wx: number, wy: number, def: NavidadDef = NAVIDAD): number {
    const d = navidadCosta(wx, wy, def);
    return d <= 0 ? 0 : -1.6 * escalon(0, 9, d);
}

/** Palmas con luces por la playa, siempre las mismas. */
export function navidadPalmas(def: NavidadDef = NAVIDAD): Array<Vec2 & { rotDeg: number; escala: number }> {
    const out: Array<Vec2 & { rotDeg: number; escala: number }> = [];
    navidadOrilla(def, -5.5).forEach((p, i) => {
        if (i % 4 || azar(i, 1, 73) < 0.25) return;
        if (distPisado(def, p.x - def.origen.x, p.y - def.origen.y) < 4) return;
        out.push({ ...p, rotDeg: azar(i, 2, 73) * 360, escala: 0.85 + 0.4 * azar(i, 3, 73) });
    });
    return out;
}

export interface NavidadArbol {
    x: number;
    y: number;
    alto: number;
    rotDeg: number;
    escala: number;
}

/** Metros por dentro del rectángulo del pueblo (negativo = fuera). */
function enPueblo(def: NavidadDef, x: number, y: number): number {
    const p = def.pueblo;
    return Math.min(x - p.x, y - p.y, p.x + p.ancho - x, p.y + p.fondo - y);
}

let arbolesHechos: NavidadArbol[] | null = null;

/** Pinos nevados, siempre los mismos: manchas en el pueblo, cinturón por fuera de su cerca y bosque en la isla. */
export function navidadArboles(def: NavidadDef = NAVIDAD): NavidadArbol[] {
    if (def === NAVIDAD && arbolesHechos) return arbolesHechos;
    const { semilla: k, paso, fuera, claro, densidad } = def.bosque;
    const m = def.cerca.margen;
    const out: NavidadArbol[] = [];
    const ocupado = [...def.casitas, ...def.munecos, ...def.fogatas, ...def.decorado, def.nacimiento];
    const bichos = vidaJson.criaturas;
    const faroles = def.rincones.flatMap((r) => r.faroles);
    const bocas = def.rincones.map((r) => r.boca);
    for (let j = 0; j * paso < def.fondo; j++)
        for (let i = 0; i * paso < def.ancho; i++) {
            const x = (i + 0.5 + (azar(i, j, k) - 0.5) * 0.8) * paso;
            const y = (j + 0.5 + (azar(i, j, k + 1) - 0.5) * 0.8) * paso;
            const w = mundo(def, { x, y });
            if (navidadCosta(w.x, w.y, def) > -def.costa.playa - 2) continue;
            const dentro = enPueblo(def, x, y);
            if (dentro > m - 1.2 && dentro < m + 1.6) continue;
            const interior = dentro > m;
            const zona = def.rincones.some((r) => r.campo && Math.hypot(x - r.x, y - r.y) < r.radio - 4);
            // Manchas de bosque, no puntos sueltos: el ruido decide dónde hay arboleda.
            const corte = interior ? densidad : dentro > -fuera ? 0.62 : zona ? 0.17 : 0.27;
            if (ruido(x / 11, y / 11, k + 2) > corte) continue;
            if (Math.hypot(x - def.plaza.x, y - def.plaza.y) < claro) continue;
            if (distPisado(def, x, y) < 3) continue;
            if (ocupado.some((o) => Math.hypot(o.x - x, o.y - y) < 6)) continue;
            if (bichos.some((o) => Math.hypot(o.x - x, o.y - y) < 3)) continue;
            if (faroles.some((o) => Math.hypot(o.x - x, o.y - y) < 3)) continue;
            if (bocas.some((o) => Math.hypot(o.x - x, o.y - y) < 9)) continue;
            out.push({
                ...w,
                alto: 0,
                rotDeg: azar(i, j, k + 3) * 360,
                escala: 0.7 + azar(i, j, k + 4) * 0.7 + (interior ? 0 : 0.15),
            });
        }
    if (def === NAVIDAD) arbolesHechos = out;
    return out;
}

export type NavidadMataTipo = 'pasto' | 'flor' | 'arbusto' | 'monticulo';
export interface NavidadMata {
    tipo: NavidadMataTipo;
    x: number;
    y: number;
    rotDeg: number;
    escala: number;
}

/** Matas que asoman de la nieve, flores rojas y montículos. Solo dibujo: no cierran el paso. */
export function navidadMatas(def: NavidadDef = NAVIDAD): NavidadMata[] {
    const { paso, densidad } = def.matas;
    const out: NavidadMata[] = [];
    const cajas = navidadSolids(def);
    for (let j = 0; j * paso < def.fondo; j++)
        for (let i = 0; i * paso < def.ancho; i++) {
            const x = (i + azar(i, j, 61)) * paso;
            const y = (j + azar(i, j, 62)) * paso;
            const d = distPisado(def, x, y);
            if (d < 0.5) continue;
            const w = mundo(def, { x, y });
            // En la playa no crece nada, y fuera del pueblo hay la mitad: la isla es grande.
            if (navidadCosta(w.x, w.y, def) > -def.costa.playa) continue;
            if (enPueblo(def, x, y) < 0 && azar(i, j, 67) < 0.5) continue;
            // El borde de lo pisado es irregular: nada crece donde asoma más tierra que nieve.
            if (navidadPisado(w.x, w.y, def) >= 0.5) continue;
            if (cajas.some((c) => Math.abs(c.x - w.x) < c.w / 2 + 0.5 && Math.abs(c.y - w.y) < c.d / 2 + 0.5)) continue;
            const r = azar(i, j, 63);
            const rotDeg = azar(i, j, 64) * 360;
            const escala = 0.8 + azar(i, j, 65) * 0.7;
            // Al borde de lo pisado, la nieve apartada y las flores; más lejos, pasto y arbustos en manchas.
            let tipo: NavidadMataTipo | null = null;
            if (d < 2.6) tipo = r < 0.55 ? 'monticulo' : r < 0.8 ? 'flor' : 'pasto';
            else if (ruido(x / 8, y / 8, 66) < densidad + 0.1)
                tipo = r < 0.55 ? 'pasto' : r < 0.68 ? 'arbusto' : r < 0.8 ? 'monticulo' : null;
            else if (r < 0.12) tipo = 'monticulo';
            if (tipo) out.push({ tipo, x: w.x, y: w.y, rotDeg, escala });
        }
    return out;
}

/** Tramos de cerca de 4 m alrededor del pueblo, menos donde sale un sendero. */
export function navidadCerca(def: NavidadDef = NAVIDAD): Array<Vec2 & { rotDeg: number; largo: number }> {
    const m = def.cerca.margen;
    const q = def.pueblo;
    const out: Array<Vec2 & { rotDeg: number; largo: number }> = [];
    const TRAMO = 4;
    const linea = (n: number, fija: number, horizontal: boolean): void => {
        const total = n - 2 * m;
        const k = Math.round(total / TRAMO);
        for (let i = 0; i < k; i++) {
            const t = m + ((i + 0.5) * total) / k;
            const p = horizontal ? { x: q.x + t, y: fija } : { x: fija, y: q.y + t };
            if (def.senderos.some((s) => distSegmento(p.x, p.y, s.de, s.a) < s.ancho / 2 + 2.2)) continue;
            out.push({ ...mundo(def, p), rotDeg: horizontal ? 0 : 90, largo: total / k / TRAMO });
        }
    };
    linea(q.ancho, q.y + m, true);
    linea(q.ancho, q.y + q.fondo - m, true);
    linea(q.fondo, q.x + m, false);
    linea(q.fondo, q.x + q.ancho - m, false);
    return out;
}

/** Luces cálidas de noche: faroles, portal del nacimiento, pie del árbol y fogatas. `radio` = charco en el suelo. */
export function navidadLuces(def: NavidadDef = NAVIDAD): Array<{ x: number; y: number; z: number; radio: number }> {
    const luz = (p: Vec2, y: number, radio: number) => {
        const w = mundo(def, p);
        return { x: w.x, y, z: w.y, radio };
    };
    const n = def.nacimiento;
    const a = ((n.rotDeg ?? 0) * Math.PI) / 180;
    return [
        ...def.faroles.map((f) => luz(f, 2.4, 4.2)),
        ...def.rincones.flatMap((r) => r.faroles.map((f) => luz(f, 2.4, 4.2))),
        ...def.fogatas.map((f) => luz(f, 1.5, 6)),
        luz({ x: n.x + Math.sin(a) * 1.6, y: n.y - Math.cos(a) * 1.6 }, 3, 5.5),
        luz({ x: def.arbol.x, y: def.arbol.y + 5.6 }, 3, 7),
        luz({ x: def.arbol.x, y: def.arbol.y - 5.6 }, 3, 7),
    ];
}

let solidosHechos: RectObstacle[] | null = null;

/** Obstáculos: cada pieza con su huella, girada a 0/90° (rejilla alineada a ejes). Regalos y guirnaldas no. */
export function navidadSolids(def: NavidadDef = NAVIDAD): RectObstacle[] {
    if (def === NAVIDAD && solidosHechos) return solidosHechos;
    const out: RectObstacle[] = [];
    const add = (x: number, y: number, h: { w: number; d: number }, rotDeg: number, recorte = 1): void => {
        // Se toma la caja que envuelve la huella girada: una casita a 55° ocupa su diagonal.
        const a = (rotDeg * Math.PI) / 180;
        const c = Math.abs(Math.cos(a));
        const s = Math.abs(Math.sin(a));
        // Las casitas giradas no llenan su caja: se recorta para no cerrar los pasos entre ellas.
        const k = s > 0.2 && c > 0.2 ? recorte : 1;
        out.push({ x, y, w: (h.w * c + h.d * s) * k, d: (h.w * s + h.d * c) * k });
    };
    for (const p of navidadPiezas(def)) {
        const h = HUELLA[p.modelo];
        if (h) add(p.x, p.y, h, p.rotDeg, p.modelo.startsWith('casita') ? 0.8 : 1);
    }
    for (const p of def.decorado) {
        const w = mundo(def, p);
        const e = p.escala ?? 1;
        if (p.modelo === 'isla_arco_hielo') {
            // Se pasa por debajo: solo cierran las dos columnas.
            for (const s of [-1, 1]) add(w.x + s * 2.9 * e, w.y, { w: 1.6, d: 1.4 }, 0);
            continue;
        }
        add(w.x, w.y, { w: p.huella[0] * e, d: p.huella[1] * e }, p.rotDeg);
    }
    for (const f of def.fogatas) add(def.origen.x + f.x, def.origen.y + f.y, { w: 1.3, d: 1.3 }, 0);
    for (const b of navidadBocas(def)) out.push({ x: b.x, y: b.y, w: BOCA, d: BOCA });
    for (const t of navidadArboles(def)) add(t.x, t.y, { w: 0.9, d: 0.9 }, 0);
    for (const t of navidadPalmas(def)) add(t.x, t.y, { w: 0.7, d: 0.7 }, 0);
    for (const c of navidadCerca(def)) add(c.x, c.y, { w: 4 * c.largo, d: 0.4 }, c.rotDeg);
    // El mar: franjas de 3 m donde ya no hay tierra firme.
    const b = navidadBounds(def);
    const FRANJA = 3;
    for (let y = b.y0; y < b.y1; y += FRANJA) {
        let desde: number | null = null;
        for (let x = b.x0; x <= b.x1 + 0.1; x += 1) {
            const mar = x < b.x1 && navidadCosta(x + 0.5, y + FRANJA / 2, def) > -0.6;
            if (mar) desde ??= x;
            else if (desde !== null) {
                out.push({ x: (desde + x) / 2, y: y + FRANJA / 2, w: x - desde, d: FRANJA });
                desde = null;
            }
        }
    }
    if (def === NAVIDAD) solidosHechos = out;
    return out;
}

/** Criaturas fijas de la isla (`data/navidad_vida.json`), con su sitio en el mundo. */
export function navidadCriaturas(def: NavidadDef = NAVIDAD): Resident[] {
    return vidaJson.criaturas.map((c) => ({
        archetype: c.tipo,
        at: mundo(def, c),
        level: c.nivel,
        respawn: vidaJson.vuelve,
    }));
}

/** REVISION-04: rincón de la isla donde vive cada criatura suelta, para el Compendio. */
export function navidadHabitat(def: NavidadDef = NAVIDAD): Map<string, string[]> {
    const out = new Map<string, string[]>();
    for (const c of vidaJson.criaturas) {
        const away = (r: NavidadRincon): number => Math.hypot(c.x - r.x, c.y - r.y) - r.radio;
        const { nombre } = def.rincones.reduce((a, b) => (away(b) < away(a) ? b : a));
        const list = out.get(c.tipo) ?? [];
        if (!list.includes(nombre)) out.set(c.tipo, [...list, nombre]);
    }
    return out;
}

/** Niveles de lo que anda suelto por el pueblo, para el rótulo del sitio. */
export function navidadNiveles(): { levelMin: number; levelMax: number } {
    const p = NAVIDAD.pueblo;
    const n = vidaJson.criaturas
        .filter((c) => c.x > p.x && c.x < p.x + p.ancho && c.y > p.y && c.y < p.y + p.fondo)
        .map((c) => c.nivel);
    return { levelMin: Math.min(...n), levelMax: Math.max(...n) };
}

/** Nombre y niveles de la zona o rincón que pisa el jugador; null en el pueblo y los caminos. */
export function navidadSitio(
    x: number,
    y: number,
    def: NavidadDef = NAVIDAD,
): { id: string; nombre: string; levelMin: number; levelMax: number } | null {
    const r = navidadRincon(x, y, def)?.rincon;
    if (!r?.campo) return null;
    const n = vidaJson.criaturas.filter((c) => Math.hypot(c.x - r.x, c.y - r.y) < r.radio + 8).map((c) => c.nivel);
    return { id: r.id, nombre: r.nombre, levelMin: Math.min(...n), levelMax: Math.max(...n) };
}
