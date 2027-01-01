// Lo que el editor cambia en el interior de un edificio (EDITOR-INT-01): qué muebles se mueven o se
// quitan y por dónde se pisa. Va en data/interiores/<sala>.json y se suma a lo que trae la sala.
import type { NavPaint, RectObstacle } from '../sim/navGrid';
import type { RoomSolid } from './interioresVilla';

/** Salas que el editor sabe abrir: las que son un GLB entero con sus muebles descritos aparte. */
export const SALAS_EDITABLES = ['salon', 'iglesia'] as const;
export type SalaEditable = (typeof SALAS_EDITABLES)[number];
export const esSalaEditable = (id: string): id is SalaEditable => (SALAS_EDITABLES as readonly string[]).includes(id);

export interface InteriorEdit {
    sala: SalaEditable;
    /** Por mueble: dónde queda su centro, o null si se quitó. Los que no salen están como vienen. */
    muebles: Record<string, [number, number] | null>;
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

/** Los muebles tal como quedan, con el sitio del que salieron. */
export function mueblesDe(
    solids: readonly RoomSolid[],
    edit: InteriorEdit | null,
): Array<{ id: string; de: RoomSolid; x: number; z: number }> {
    const out = [];
    for (const de of solids) {
        const id = muebleId(de);
        const to = de.fijo ? undefined : edit?.muebles[id];
        if (to === null) continue;
        out.push({ id, de, x: to?.[0] ?? de.x, z: to?.[1] ?? de.z });
    }
    return out;
}

export const obstaculosDe = (solids: readonly RoomSolid[], edit: InteriorEdit | null): RectObstacle[] =>
    mueblesDe(solids, edit).map(({ de, x, z }) => ({
        x,
        y: z,
        w: de.w,
        d: de.d,
        ...(de.round ? { round: true } : {}),
    }));

export function parseInteriorEdit(raw: unknown): InteriorEdit {
    const o = raw as Partial<InteriorEdit> | null;
    if (!o || typeof o.sala !== 'string' || !esSalaEditable(o.sala)) throw new Error('sala desconocida');
    const muebles: InteriorEdit['muebles'] = {};
    for (const [id, v] of Object.entries(o.muebles ?? {})) {
        if (v !== null && !(Array.isArray(v) && v.length === 2 && v.every(Number.isFinite)))
            throw new Error(`${id}: se esperaba [x, z] o null`);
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
