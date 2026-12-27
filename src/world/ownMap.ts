// ED-MAPAS (creador, 2026-12-26: «un editor seria para crear mapas desde cero en nuestro juego a futuro»).
// Un mapa propio es un solo archivo, `data/maps/propios/<id>.json`, en metros locales (0,0 = esquina).
// Se juega como un interior grande a cielo abierto, igual que la barriada o la Isla de Navidad.
// Puro: lo usan el editor, la escena, el dibujo y las pruebas.
import piezasJson from '../../data/editor/piezas.json';
import type { Vec2 } from '../core/vec2';
import type { RectObstacle } from '../sim/navGrid';

// ---- Catálogo de piezas -----------------------------------------------------

export interface PiezaCatalogo {
    /** `<glb>/<nodo>`, `<glb>` entero o `arbol/<especie>`. */
    id: string;
    name: string;
    category: string;
    parts: Array<{ model: string; node?: string }>;
    /** Medidas en metros a escala 1. */
    w: number;
    d: number;
    h: number;
    solid: boolean;
    /** Diámetro del tronco: lo que cierra el paso en vez de la copa. */
    trunk?: number;
}

export const PIEZAS: readonly PiezaCatalogo[] = (piezasJson as { piezas: PiezaCatalogo[] }).piezas;
const POR_ID = new Map(PIEZAS.map((p) => [p.id, p]));

export function piezaDe(id: string): PiezaCatalogo | null {
    return POR_ID.get(id) ?? null;
}

// ---- Formato ----------------------------------------------------------------

/** Lo que se pinta en el suelo. `agua` es lo único que cierra el paso. */
export const SUELOS = ['pasto', 'tierra', 'arena', 'nieve', 'losa', 'agua'] as const;
export type Suelo = (typeof SUELOS)[number];
export const SUELO_NOMBRE: Record<Suelo, string> = {
    pasto: 'Pasto',
    tierra: 'Tierra',
    arena: 'Arena',
    nieve: 'Nieve',
    losa: 'Losa de piedra',
    agua: 'Agua',
};
/** Letra de cada suelo en `filas`; el índice es el valor de la celda. */
const LETRAS = 'ptanlw';

export interface PiezaPuesta {
    pieza: string;
    x: number;
    y: number;
    rot: number;
    escala: number;
}
export interface CriaturaPuesta {
    tipo: string;
    x: number;
    y: number;
    nivel: number;
}
export interface PersonajePuesto {
    npc: string;
    x: number;
    y: number;
}

export interface OwnMapDef {
    id: string;
    nombre: string;
    ancho: number;
    fondo: number;
    /** Si es true, el mapa sale en la lista de la Piedra Pintada de Villa Raspadura. */
    abierto: boolean;
    suelo: {
        base: Suelo;
        /** Una fila por metro de fondo, comprimida: `12p3a5p`. Vacía o ausente = toda `base`. */
        filas: string[];
    };
    inicio: Vec2;
    piedra: Vec2;
    piezas: PiezaPuesta[];
    criaturas: CriaturaPuesta[];
    personajes: PersonajePuesto[];
}

/** Dónde vive el mapa abierto en el mundo de la partida (la barriada va en 6000 y Navidad en 7000). */
export const OWN_MAP_ORIGIN: Vec2 = { x: 8000, y: 0 };
export const OWN_MAP_MIN = 30;
export const OWN_MAP_MAX = 200;
/** Celda del suelo pintado, en metros. */
export const SUELO_CELDA = 1;

const ID_OK = /^[a-z0-9][a-z0-9-]{0,39}$/;

export const ownMapFile = (id: string): string => `data/maps/propios/${id}.json`;
/** Destino de la Piedra (`data/stones.json` → destinations) que lleva a un mapa propio. */
export const ownMapStone = (id: string): string => `mapa:${id}`;
export const ownMapIdOfStone = (stone: string): string | null => (stone.startsWith('mapa:') ? stone.slice(5) : null);

/** «Playa del Cangrejo» → `playa-del-cangrejo`, sin repetir ninguno de `taken`. */
export function ownMapId(nombre: string, taken: Iterable<string> = []): string {
    const base =
        nombre
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 34)
            .replace(/-+$/, '') || 'mapa';
    const used = new Set(taken);
    if (!used.has(base)) return base;
    let n = 2;
    while (used.has(`${base}-${n}`)) n++;
    return `${base}-${n}`;
}

const clampSize = (v: number): number => Math.min(OWN_MAP_MAX, Math.max(OWN_MAP_MIN, Math.round(v)));

export function newOwnMap(id: string, nombre: string, ancho: number, fondo: number, base: Suelo): OwnMapDef {
    const w = clampSize(ancho);
    const d = clampSize(fondo);
    return {
        id,
        nombre: nombre.trim() || 'Mapa nuevo',
        ancho: w,
        fondo: d,
        abierto: false,
        suelo: { base, filas: [] },
        inicio: { x: w / 2, y: Math.max(4, d * 0.2) },
        piedra: { x: w / 2 + 4, y: Math.max(4, d * 0.2) },
        piezas: [],
        criaturas: [],
        personajes: [],
    };
}

// ---- Lectura ----------------------------------------------------------------

/** Lee y limpia un mapa. Lanza un error en español si el archivo no sirve. */
export function parseOwnMap(raw: unknown): OwnMapDef {
    const o = raw as Partial<OwnMapDef> | null;
    if (!o || typeof o !== 'object') throw new Error('El mapa no es un objeto.');
    if (typeof o.id !== 'string' || !ID_OK.test(o.id))
        throw new Error(`Identificador de mapa no válido: ${String(o.id)}`);
    const num = (v: unknown, what: string): number => {
        if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${o.id}: falta un número en ${what}.`);
        return v;
    };
    const ancho = num(o.ancho, 'ancho');
    const fondo = num(o.fondo, 'fondo');
    if (ancho < OWN_MAP_MIN || ancho > OWN_MAP_MAX || fondo < OWN_MAP_MIN || fondo > OWN_MAP_MAX)
        throw new Error(`${o.id}: el tamaño debe estar entre ${OWN_MAP_MIN} y ${OWN_MAP_MAX} m.`);
    const base = o.suelo?.base ?? 'pasto';
    if (!SUELOS.includes(base)) throw new Error(`${o.id}: suelo desconocido «${String(base)}».`);
    const spot = (p: { x: number; y: number } | undefined, what: string): Vec2 => ({
        x: Math.min(ancho, Math.max(0, num(p?.x, `${what}.x`))),
        y: Math.min(fondo, Math.max(0, num(p?.y, `${what}.y`))),
    });
    return {
        id: o.id,
        nombre: typeof o.nombre === 'string' && o.nombre.trim() ? o.nombre : o.id,
        ancho,
        fondo,
        abierto: o.abierto === true,
        suelo: { base, filas: Array.isArray(o.suelo?.filas) ? o.suelo.filas.map(String) : [] },
        inicio: spot(o.inicio, 'inicio'),
        piedra: spot(o.piedra, 'piedra'),
        piezas: (o.piezas ?? []).map((p, i) => ({
            pieza: String(p.pieza),
            ...spot(p, `piezas[${i}]`),
            rot: num(p.rot ?? 0, `piezas[${i}].rot`),
            escala: Math.min(10, Math.max(0.05, num(p.escala ?? 1, `piezas[${i}].escala`))),
        })),
        criaturas: (o.criaturas ?? []).map((c, i) => ({
            tipo: String(c.tipo),
            ...spot(c, `criaturas[${i}]`),
            nivel: Math.max(1, Math.round(num(c.nivel ?? 1, `criaturas[${i}].nivel`))),
        })),
        personajes: (o.personajes ?? []).map((n, i) => ({ npc: String(n.npc), ...spot(n, `personajes[${i}]`) })),
    };
}

// ---- Suelo ------------------------------------------------------------------

export interface SueloCeldas {
    cols: number;
    rows: number;
    /** Índice en SUELOS por celda. */
    cells: Uint8Array;
}

export function sueloDe(def: Pick<OwnMapDef, 'ancho' | 'fondo' | 'suelo'>): SueloCeldas {
    const cols = Math.ceil(def.ancho / SUELO_CELDA);
    const rows = Math.ceil(def.fondo / SUELO_CELDA);
    const cells = new Uint8Array(cols * rows).fill(SUELOS.indexOf(def.suelo.base));
    def.suelo.filas.slice(0, rows).forEach((fila, cy) => {
        let cx = 0;
        for (const m of fila.matchAll(/(\d+)([a-zA-Z])/g)) {
            const kind = LETRAS.indexOf(m[2]!);
            const n = Number(m[1]);
            if (kind >= 0) cells.fill(kind, cy * cols + Math.min(cols, cx), cy * cols + Math.min(cols, cx + n));
            cx += n;
        }
    });
    return { cols, rows, cells };
}

/** Filas comprimidas; las que son enteras de `base` van vacías y las últimas vacías se quitan. */
export function filasDe(s: SueloCeldas, base: Suelo): string[] {
    const b = SUELOS.indexOf(base);
    const out: string[] = [];
    for (let cy = 0; cy < s.rows; cy++) {
        let fila = '';
        let plain = true;
        for (let cx = 0; cx < s.cols;) {
            const k = s.cells[cy * s.cols + cx]!;
            let n = 1;
            while (cx + n < s.cols && s.cells[cy * s.cols + cx + n] === k) n++;
            if (k !== b) plain = false;
            fila += `${n}${LETRAS[k]}`;
            cx += n;
        }
        out.push(plain ? '' : fila);
    }
    while (out.length > 0 && out[out.length - 1] === '') out.pop();
    return out;
}

// ---- Paso cerrado -----------------------------------------------------------

/** Rectángulos de `cell` metros que cubren una caja girada (en el sentido de `rotation.y`). */
export function rotatedBox(x: number, y: number, w: number, d: number, rotDeg: number, cell = 0.5): RectObstacle[] {
    const turn = ((rotDeg % 360) + 360) % 360;
    if (turn % 90 === 0) {
        const flip = turn % 180 !== 0;
        return [{ x, y, w: flip ? d : w, d: flip ? w : d }];
    }
    const a = (turn * Math.PI) / 180;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const hx = (Math.abs(w * c) + Math.abs(d * s)) / 2;
    const hy = (Math.abs(w * s) + Math.abs(d * c)) / 2;
    const nx = Math.max(1, Math.ceil((hx * 2) / cell));
    const ny = Math.max(1, Math.ceil((hy * 2) / cell));
    const cw = (hx * 2) / nx;
    const cd = (hy * 2) / ny;
    const out: RectObstacle[] = [];
    for (let j = 0; j < ny; j++) {
        const dy = -hy + (j + 0.5) * cd;
        let from = -1;
        for (let i = 0; i <= nx; i++) {
            const dx = -hx + (i + 0.5) * cw;
            const lx = dx * c - dy * s;
            const ly = dx * s + dy * c;
            const inside = i < nx && Math.abs(lx) <= w / 2 && Math.abs(ly) <= d / 2;
            if (inside && from < 0) from = i;
            if (!inside && from >= 0) {
                out.push({ x: x - hx + ((from + i) / 2) * cw, y: y + dy, w: (i - from) * cw, d: cd });
                from = -1;
            }
        }
    }
    // Una pieza más fina que la celda también cierra: al menos su centro.
    return out.length > 0 ? out : [{ x, y, w: Math.min(w, d), d: Math.min(w, d) }];
}

/** Lo que cierra el paso, en metros del mundo (con el origen sumado). */
export function ownMapSolids(def: OwnMapDef, origin: Vec2 = OWN_MAP_ORIGIN): RectObstacle[] {
    const out: RectObstacle[] = [];
    for (const p of def.piezas) {
        const cat = piezaDe(p.pieza);
        if (!cat?.solid) continue;
        const x = origin.x + p.x;
        const y = origin.y + p.y;
        if (cat.trunk) {
            const t = cat.trunk * p.escala;
            out.push({ x, y, w: t, d: t, round: true });
        } else out.push(...rotatedBox(x, y, cat.w * p.escala, cat.d * p.escala, p.rot));
    }
    out.push({ x: origin.x + def.piedra.x, y: origin.y + def.piedra.y, w: 1.6, d: 1.6, round: true });
    // Agua: tramos por fila, unidos hacia abajo cuando son iguales.
    const s = sueloDe(def);
    const water = SUELOS.indexOf('agua');
    let open = new Map<string, { from: number; to: number; y0: number }>();
    const close = (r: { from: number; to: number; y0: number }, y1: number): void => {
        out.push({
            x: origin.x + (r.from + r.to) / 2,
            y: origin.y + (r.y0 + y1) / 2,
            w: r.to - r.from,
            d: y1 - r.y0,
        });
    };
    for (let cy = 0; cy <= s.rows; cy++) {
        const next = new Map<string, { from: number; to: number; y0: number }>();
        for (let cx = 0; cy < s.rows && cx < s.cols; cx++) {
            if (s.cells[cy * s.cols + cx] !== water) continue;
            const from = cx;
            while (cx < s.cols && s.cells[cy * s.cols + cx] === water) cx++;
            const k = `${from}-${cx}`;
            next.set(k, open.get(k) ?? { from, to: cx, y0: cy });
        }
        for (const [k, r] of open) if (!next.has(k)) close(r, cy);
        open = next;
    }
    return out;
}

// ---- Avisos -----------------------------------------------------------------

/** Lo que conviene arreglar antes de abrir el mapa al público. */
export function ownMapWarnings(def: OwnMapDef): string[] {
    const out: string[] = [];
    const lost = new Set(def.piezas.filter((p) => !piezaDe(p.pieza)).map((p) => p.pieza));
    for (const id of lost) out.push(`La pieza «${id}» ya no está en el catálogo.`);
    const solids = ownMapSolids({ ...def, piedra: { x: -99, y: -99 } }, { x: 0, y: 0 });
    const inside = (p: Vec2, r: RectObstacle): boolean =>
        Math.abs(p.x - r.x) < r.w / 2 + 0.3 && Math.abs(p.y - r.y) < r.d / 2 + 0.3;
    if (solids.some((r) => inside(def.inicio, r)))
        out.push('El inicio del jugador queda dentro de algo sólido o del agua.');
    if (solids.some((r) => inside(def.piedra, r)))
        out.push('La Piedra Pintada queda dentro de algo sólido o del agua.');
    if (Math.hypot(def.inicio.x - def.piedra.x, def.inicio.y - def.piedra.y) < 1.5)
        out.push('El inicio está pegado a la Piedra Pintada: sepáralos al menos 1.5 m.');
    return out;
}
