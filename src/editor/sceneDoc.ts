// Lo que el editor necesita de un documento, sea el mundo, una planta de mazmorra, un mapa propio o un interior.
// La interfaz del editor habla sólo con esto: ninguna operación pregunta qué se está editando.
import type { EditorDoc, EditorObject, Field } from './doc';
import type { DungeonEditorDoc } from './dungeonDoc';
import type { BrushMode } from './navBrush';

export type SceneKind = 'mundo' | 'mazmorra' | 'propio' | 'interior';

export interface SceneDoc {
    readonly kind: SceneKind;
    readonly version: number;
    /** Grados del paso de giro de este objeto: casas y utilería del mundo giran de 90 en 90. */
    rotStep(key: string): number;
    objects(): EditorObject[];
    find(key: string): EditorObject | null;
    fields(key: string): Field[];
    /** Un paso de deshacer: todo lo que cambie entre `begin` y `commit`. */
    begin(label: string): void;
    commit(): boolean;
    undo(): string | null;
    redo(): string | null;
    undoLabel(): string | null;
    redoLabel(): string | null;
    /** Las que cambian algo devuelven la clave del objeto, que puede ser otra. */
    moveTo(key: string, x: number, y: number): string;
    setRot(key: string, deg: number): string;
    scale(key: string, factor: number): string;
    setField(key: string, name: string, value: number): string;
    duplicate(key: string): string | null;
    canRemove(key: string): boolean;
    remove(key: string): boolean;
    /** Pincel de paso (mundo y mazmorra) o de suelo (mapa propio). Devuelve celdas cambiadas. */
    paint(x: number, y: number, radius: number, mode: string): number;
    /** Archivos con cambios sin guardar. */
    dirty(): string[];
}

/** Hace la operación como un solo paso de deshacer. */
export function step<T>(doc: SceneDoc, label: string, fn: () => T): T {
    doc.begin(label);
    try {
        return fn();
    } finally {
        doc.commit();
    }
}

/** Qué se le puede hacer a un objeto, según sus propiedades numéricas. */
export function abilities(doc: SceneDoc, key: string): { rotate: boolean; scale: boolean } {
    const names = new Set(doc.fields(key).map((f) => f.name));
    return { rotate: names.has('rotDeg'), scale: ['scale', 'w', 'radius'].some((n) => names.has(n)) };
}

export function worldScene(doc: EditorDoc): SceneDoc {
    const rotStep = (key: string): number => (key.startsWith('prop:') ? 90 : 15);
    return {
        kind: 'mundo',
        get version() {
            return doc.version;
        },
        rotStep,
        objects: () => doc.objects(),
        find: (k) => doc.find(k),
        fields: (k) => doc.fields(k),
        begin: (l) => doc.begin(l),
        commit: () => doc.commit(),
        undo: () => doc.undo(),
        redo: () => doc.redo(),
        undoLabel: () => doc.history.undoLabel,
        redoLabel: () => doc.history.redoLabel,
        moveTo: (k, x, y) => doc.moveTo(k, x, y),
        setRot: (k, deg) => doc.setField(k, 'rotDeg', deg),
        scale: (k, f) => doc.scale(k, f),
        setField: (k, n, v) => doc.setField(k, n, v),
        duplicate: (k) => doc.duplicate(k),
        canRemove: (k) => doc.canRemove(k),
        remove: (k) => doc.remove(k),
        paint: (x, y, r, m) => doc.paintAt(x, y, r, m as BrushMode),
        dirty: () => doc.dirtyFiles(),
    };
}

export function dungeonScene(doc: DungeonEditorDoc): SceneDoc {
    return {
        kind: 'mazmorra',
        get version() {
            return doc.version;
        },
        rotStep: () => 15,
        objects: () => doc.objects(),
        find: (k) => doc.find(k),
        fields: (k) => doc.fields(k),
        begin: (l) => doc.begin(l),
        commit: () => doc.commit(),
        undo: () => doc.undo(),
        redo: () => doc.redo(),
        undoLabel: () => doc.undoLabel(),
        redoLabel: () => doc.redoLabel(),
        moveTo: (k, x, y) => doc.moveTo(k, x, y),
        setRot: (k, deg) => doc.setField(k, 'rotDeg', deg),
        scale: (k, f) => doc.scale(k, f),
        setField: (k, n, v) => doc.setField(k, n, v),
        duplicate: (k) => doc.duplicate(k),
        // La planta generada no se borra: sólo lo que se añadió a mano, o se oculta con el ojo.
        canRemove: (k) => k.startsWith('d-manual:'),
        remove: (k) => doc.removeObject(k),
        paint: (x, y, r, m) => doc.paintAt(x, y, r, m as BrushMode),
        dirty: () => (doc.dirty ? [`mazmorra ${doc.scopeId}`] : []),
    };
}
