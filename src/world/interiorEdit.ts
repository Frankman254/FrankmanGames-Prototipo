// Lo que el editor cambia en el interior de un edificio (EDITOR-INT-01): qué muebles se mueven o se
// quitan y por dónde se pisa. Va en data/interiores/<sala>.json y se suma a lo que trae la sala.
import type { NavPaint, RectObstacle } from '../sim/navGrid';
import type { RoomSolid } from './interioresVilla';

/** Salas que el editor sabe abrir: las que son un GLB entero con sus muebles descritos aparte. */
export const SALAS_EDITABLES = ['salon', 'iglesia'] as const;
export type SalaEditable = (typeof SALAS_EDITABLES)[number];
export const esSalaEditable = (id: string): id is SalaEditable => (SALAS_EDITABLES as readonly string[]).includes(id);

/** Centro en metros y, si no son los suyos, giro en grados (de 90 en 90) y tamaño (1 = como viene). */
export type Puesto = [x: number, z: number, giro?: number, tam?: number];
export const TAM_MIN = 0.5;
export const TAM_MAX = 2;

export interface InteriorEdit {
    sala: SalaEditable;
    /**
     * Por mueble: dónde y cómo queda, o null si se quitó. Los que no salen están como vienen.
     * Una copia se llama como su original más «#» y un número.
     */
    muebles: Record<string, Puesto | null>;
    navPaint: NavPaint;
}

export const interiorFile = (sala: string): string => `data/interiores/${sala}.json`;
/** Un mueble se reconoce por el sitio en el que lo deja el modelo. */
export const muebleId = (s: RoomSolid): string => `${s.x.toFixed(2)},${s.z.toFixed(2)}`;
export const sinCambios = (sala: SalaEditable, cellSize: number): InteriorEdit => ({
    sala,
    muebles: {},
    navPaint: { cellSize, blocked: [], cleared: [] },
});

export const esCopia = (id: string): boolean => id.includes('#');
export const originalDe = (id: string): string => id.split('#')[0]!;

export interface MueblePuesto {
    id: string;
    de: RoomSolid;
    x: number;
    z: number;
    giro: number;
    tam: number;
    /** Lo que ocupa en el suelo, ya girado y con su tamaño. */
    w: number;
    d: number;
}

/** Los muebles tal como quedan, copias incluidas, con el sitio del que salieron. */
export function mueblesDe(solids: readonly RoomSolid[], edit: InteriorEdit | null): MueblePuesto[] {
    const out: MueblePuesto[] = [];
    const poner = (id: string, de: RoomSolid, to: Puesto | undefined): void => {
        const [x, z, giro = 0, tam = 1] = to ?? [de.x, de.z];
        const [w, d] = giro % 180 === 0 ? [de.w, de.d] : [de.d, de.w];
        out.push({ id, de, x, z, giro, tam, w: w * tam, d: d * tam });
    };
    const porId = new Map<string, RoomSolid>();
    for (const de of solids) {
        const id = muebleId(de);
        if (!de.fijo) porId.set(id, de);
        const to = de.fijo ? undefined : edit?.muebles[id];
        if (to !== null) poner(id, de, to);
    }
    for (const [id, to] of Object.entries(edit?.muebles ?? {})) {
        const de = esCopia(id) ? porId.get(originalDe(id)) : undefined;
        if (de && to) poner(id, de, to);
    }
    return out;
}

export const obstaculosDe = (solids: readonly RoomSolid[], edit: InteriorEdit | null): RectObstacle[] =>
    mueblesDe(solids, edit).map(({ de, x, z, w, d }) => ({
        x,
        y: z,
        w,
        d,
        ...(de.round ? { round: true } : {}),
    }));

const esPuesto = (v: unknown): v is Puesto => {
    if (!Array.isArray(v) || v.length < 2 || v.length > 4 || !v.every(Number.isFinite)) return false;
    const [, , giro = 0, tam = 1] = v as Puesto;
    return [0, 90, 180, 270].includes(giro) && tam >= TAM_MIN && tam <= TAM_MAX;
};

export function parseInteriorEdit(raw: unknown): InteriorEdit {
    const o = raw as Partial<InteriorEdit> | null;
    if (!o || typeof o.sala !== 'string' || !esSalaEditable(o.sala)) throw new Error('sala desconocida');
    const muebles: InteriorEdit['muebles'] = {};
    for (const [id, v] of Object.entries(o.muebles ?? {})) {
        if (v !== null && !esPuesto(v)) throw new Error(`${id}: se esperaba [x, z, giro, tamaño] o null`);
        muebles[id] = v;
    }
    const p = o.navPaint;
    const spans = (l: unknown): l is NavPaint['blocked'] =>
        Array.isArray(l) &&
        l.every((t) => Array.isArray(t) && t.length === 3 && t.every((n) => Number.isInteger(n) && n >= 0));
    if (!p || !(p.cellSize > 0) || !spans(p.blocked) || !spans(p.cleared)) throw new Error('navPaint no es válido');
    return { sala: o.sala, muebles, navPaint: p };
}

const files: Record<string, unknown> = import.meta.glob('/data/interiores/*.json', { eager: true, import: 'default' });
const edits = new Map<string, InteriorEdit>();
for (const [path, raw] of Object.entries(files)) {
    try {
        const e = parseInteriorEdit(raw);
        edits.set(e.sala, e);
    } catch (e) {
        // Un archivo roto no debe impedir que el juego arranque.
        console.warn(`[interiores] ${path} no se puede leer`, e);
    }
}
export const interiorEdit = (sala: string): InteriorEdit | null => edits.get(sala) ?? null;
export const setInteriorEdit = (e: InteriorEdit): void => void edits.set(e.sala, e);
