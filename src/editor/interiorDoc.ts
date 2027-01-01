// Documento de un interior (EDITOR-INT-01): mover y quitar los muebles de la sala y pintar el paso.
import { interiorFile, muebleId, mueblesDe, type InteriorEdit } from '../world/interiorEdit';
import type { RoomSolid } from '../world/interioresVilla';
import type { EditorObject, Field } from './doc';
import { History } from './history';
import { brush, paintFromData, paintToData, type BrushMode, type PaintState } from './navBrush';
import type { SceneDoc } from './sceneDoc';

const PRE = 'mueble:';
const FILE = 'sala';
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

    objects(): EditorObject[] {
        return mueblesDe(this.room.solids, { ...this.base, muebles: this.muebles })
            .filter((m) => !m.de.fijo)
            .map(({ id, de, x, z }) => ({
                key: PRE + id,
                category: 'props',
                kind: 'mueble',
                label: de.que ?? 'Mueble',
                x,
                y: z,
                rotDeg: 0,
                shape: { type: 'box', w: de.w, d: de.d, h: 1.2 },
            }));
    }
    find(key: string): EditorObject | null {
        return this.objects().find((o) => o.key === key) ?? null;
    }
    fields(key: string): Field[] {
        const o = this.find(key);
        return o
            ? [
                  { name: 'x', label: 'X (m)', value: o.x, step: 0.25 },
                  { name: 'y', label: 'Z (m)', value: o.y, step: 0.25 },
              ]
            : [];
    }
    moveTo(key: string, x: number, y: number): string {
        const de = this.room.solids.find((s) => PRE + muebleId(s) === key);
        if (!de || de.fijo) return key;
        const clamp = (v: number, size: number, max: number): number =>
            r2(Math.min(max - size / 2, Math.max(size / 2, v)));
        const to: [number, number] = [clamp(x, de.w, this.room.width), clamp(y, de.d, this.room.depth)];
        if (to[0] === r2(de.x) && to[1] === r2(de.z)) delete this.muebles[muebleId(de)];
        else this.muebles[muebleId(de)] = to;
        this.version++;
        return key;
    }
    setField(key: string, name: string, value: number): string {
        const o = this.find(key);
        return o ? this.moveTo(key, name === 'x' ? value : o.x, name === 'y' ? value : o.y) : key;
    }
    canRemove(key: string): boolean {
        return this.find(key) !== null;
    }
    remove(key: string): boolean {
        if (!this.canRemove(key)) return false;
        this.muebles[key.slice(PRE.length)] = null;
        this.version++;
        return true;
    }
    paint(x: number, y: number, radius: number, mode: string): number {
        const n = brush(this.paintState, this.cols, this.rows, x, y, radius, mode as BrushMode);
        if (n) this.version++;
        return n;
    }
    // Los muebles vienen con el modelo de la sala: ni giran, ni cambian de tamaño, ni se copian.
    rotStep(): number {
        return 90;
    }
    setRot(key: string): string {
        return key;
    }
    scale(key: string): string {
        return key;
    }
    duplicate(): string | null {
        return null;
    }
}
