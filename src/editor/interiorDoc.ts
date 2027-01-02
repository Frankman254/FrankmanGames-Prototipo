// Documento de un interior (EDITOR-INT-01): mover, girar, copiar y quitar los muebles de la sala y pintar el paso.
import {
    esCopia,
    interiorFile,
    mueblesDe,
    originalDe,
    TAM_MAX,
    TAM_MIN,
    type InteriorEdit,
    type MueblePuesto,
} from '../world/interiorEdit';
import type { RoomSolid } from '../world/interioresVilla';
import type { EditorObject, Field } from './doc';
import { History } from './history';
import { brush, paintFromData, paintToData, type BrushMode, type PaintState } from './navBrush';
import type { SceneDoc } from './sceneDoc';

const PRE = 'mueble:';
const FILE = 'sala';
const CAMPOS: Record<string, 'x' | 'z' | 'giro' | 'tam'> = { x: 'x', y: 'z', rotDeg: 'giro', scale: 'tam' };
const r2 = (v: number): number => Math.round(v * 100) / 100;

export class InteriorDoc implements SceneDoc {
    readonly kind = 'interior';
    version = 0;
    private muebles: InteriorEdit['muebles'];
    private paintState: PaintState;
    private readonly cols: number;
    private readonly rows: number;
    private savedText: string;
    private readonly history = new History();
    private pending: { label: string; before: string } | null = null;

    constructor(
        private readonly room: { width: number; depth: number; solids: readonly RoomSolid[] },
        private readonly base: InteriorEdit,
    ) {
        this.cols = Math.ceil(room.width / base.navPaint.cellSize);
        this.rows = Math.ceil(room.depth / base.navPaint.cellSize);
        this.muebles = { ...base.muebles };
        this.paintState = paintFromData(base.navPaint, this.cols);
        this.savedText = this.text();
    }

    get edit(): InteriorEdit {
        return {
            sala: this.base.sala,
            muebles: { ...this.muebles },
            navPaint: paintToData(this.paintState, this.cols),
        };
    }
    get file(): string {
        return interiorFile(this.base.sala);
    }
    private text(): string {
        return JSON.stringify(this.edit);
    }
    /** Un mueble o un tramo por línea, para que los cambios se lean bien en Git. */
    serialize(): string {
        const e = this.edit;
        const rows = (l: string[], [a, b]: [string, string]): string =>
            l.length ? `${a}\n${l.map((t) => `        ${t}`).join(',\n')}\n    ${b}` : a + b;
        const m = Object.entries(e.muebles).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`);
        const p = (['blocked', 'cleared'] as const).map(
            (k) => `${JSON.stringify(k)}: ${JSON.stringify(e.navPaint[k])}`,
        );
        return `{\n    "sala": ${JSON.stringify(e.sala)},\n    "muebles": ${rows(m, ['{', '}'])},\n    "navPaint": ${rows([`"cellSize": ${e.navPaint.cellSize}`, ...p], ['{', '}'])}\n}\n`;
    }
    markSaved(): void {
        this.savedText = this.text();
    }
    dirty(): string[] {
        return this.text() === this.savedText ? [] : [this.file];
    }

    begin(label: string): void {
        this.pending ??= { label, before: this.text() };
    }
    commit(): boolean {
        const p = this.pending;
        this.pending = null;
        return p !== null && this.history.record(p.label, { [FILE]: p.before }, { [FILE]: this.text() });
    }
    private restore(text: string): void {
        const e = JSON.parse(text) as InteriorEdit;
        this.muebles = e.muebles;
        this.paintState = paintFromData(e.navPaint, this.cols);
        this.version++;
    }
    undo(): string | null {
        const c = this.history.undo();
        if (c) this.restore(c.before[FILE]!);
        return c?.label ?? null;
    }
    redo(): string | null {
        const c = this.history.redo();
        if (c) this.restore(c.after[FILE]!);
        return c?.label ?? null;
    }
    undoLabel(): string | null {
        return this.history.undoLabel;
    }
    redoLabel(): string | null {
        return this.history.redoLabel;
    }

    private lista(): MueblePuesto[] {
        return mueblesDe(this.room.solids, { ...this.base, muebles: this.muebles }).filter((m) => !m.de.fijo);
    }
    private puesto(key: string): MueblePuesto | undefined {
        return this.lista().find((m) => PRE + m.id === key);
    }
    objects(): EditorObject[] {
        return this.lista().map(({ id, de, x, z, giro, tam }) => ({
            key: PRE + id,
            category: 'props',
            kind: 'mueble',
            label: (de.que ?? 'Mueble') + (esCopia(id) ? ' (copia)' : ''),
            x,
            y: z,
            rotDeg: giro,
            shape: { type: 'box', w: de.w * tam, d: de.d * tam, h: 1.2 * tam },
        }));
    }
    find(key: string): EditorObject | null {
        return this.objects().find((o) => o.key === key) ?? null;
    }
    fields(key: string): Field[] {
        const m = this.puesto(key);
        return m
            ? [
                  { name: 'x', label: 'X (m)', value: m.x, step: 0.25 },
                  { name: 'y', label: 'Z (m)', value: m.z, step: 0.25 },
                  { name: 'rotDeg', label: 'Giro', value: m.giro, step: 90 },
                  { name: 'scale', label: 'Tamaño', value: m.tam, step: 0.1 },
              ]
            : [];
    }
    /** Deja el mueble dentro de la sala; si queda como venía, no se apunta nada. */
    private poner(id: string, de: RoomSolid, x: number, z: number, giroDeg: number, tamano: number): void {
        const giro = (((Math.round(giroDeg / 90) * 90) % 360) + 360) % 360;
        const tam = r2(Math.min(TAM_MAX, Math.max(TAM_MIN, tamano)));
        const [w, d] = giro % 180 === 0 ? [de.w * tam, de.d * tam] : [de.d * tam, de.w * tam];
        const clamp = (v: number, size: number, max: number): number =>
            size >= max ? r2(max / 2) : r2(Math.min(max - size / 2, Math.max(size / 2, v)));
        const a = clamp(x, w, this.room.width);
        const b = clamp(z, d, this.room.depth);
        if (!esCopia(id) && a === r2(de.x) && b === r2(de.z) && giro === 0 && tam === 1) delete this.muebles[id];
        else this.muebles[id] = tam !== 1 ? [a, b, giro, tam] : giro !== 0 ? [a, b, giro] : [a, b];
        this.version++;
    }
    private cambiar(key: string, v: Partial<Pick<MueblePuesto, 'x' | 'z' | 'giro' | 'tam'>>): string {
        const m = this.puesto(key);
        if (m && Object.values(v).every(Number.isFinite)) {
            const n = { ...m, ...v };
            this.poner(m.id, m.de, n.x, n.z, n.giro, n.tam);
        }
        return key;
    }
    moveTo(key: string, x: number, y: number): string {
        return this.cambiar(key, { x, z: y });
    }
    setField(key: string, name: string, value: number): string {
        const campo = CAMPOS[name];
        return campo ? this.cambiar(key, { [campo]: value }) : key;
    }
    canRemove(key: string): boolean {
        return this.puesto(key) !== undefined;
    }
    remove(key: string): boolean {
        if (!this.canRemove(key)) return false;
        const id = key.slice(PRE.length);
        if (esCopia(id)) delete this.muebles[id];
        else this.muebles[id] = null;
        this.version++;
        return true;
    }
    paint(x: number, y: number, radius: number, mode: string): number {
        const n = brush(this.paintState, this.cols, this.rows, x, y, radius, mode as BrushMode);
        if (n) this.version++;
        return n;
    }
    // Las salas se pisan en cuadrícula: los muebles giran de 90 en 90 para que su hueco siga siendo justo.
    rotStep(): number {
        return 90;
    }
    setRot(key: string, deg: number): string {
        return this.cambiar(key, { giro: deg });
    }
    scale(key: string, factor: number): string {
        return this.cambiar(key, { tam: (this.puesto(key)?.tam ?? 1) * factor });
    }
    duplicate(key: string): string | null {
        const m = this.puesto(key);
        if (!m) return null;
        const de = originalDe(m.id);
        let n = 2;
        while (this.muebles[`${de}#${n}`]) n++;
        this.poner(`${de}#${n}`, m.de, m.x + 1, m.z, m.giro, m.tam);
        return `${PRE}${de}#${n}`;
    }
}
