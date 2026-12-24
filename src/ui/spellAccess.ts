// HZ-UX-01 — Acceso a los hechizos (Opciones › Desarrollo). Creador (2026-11-28): «es muy dificil
// llegar a los hechizos y mas en la linea 3 que no le tenemos atajos, no vamos a poder poner atajos
// en todas las teclas, nos tocará idear un sistema en el cual no eliminemos hechizos pero podamos
// lanzarlos facilmente y llegar a ellos rapidamente sin combinaciones extrañas»; «pon varias
// opciones configurables en la pestaña de desarrollo para manejar esto».
//
// Modos (sólo uno activo; los de prueba se eligen en Desarrollo y son de esta máquina):
//   - mano:   (por defecto; creador, 2026-12-24: «no es lo mismo lanzar un hechizo con la tecla Q que
//             con la P que esta muy lejos») todo se lanza sin mover la mano izquierda:
//               · mantener la tecla de filas (Mayús): Q…P → fila 3, A…Ñ → fila 4, Z…- → fila 5;
//               · la tecla de media fila (Alt): Q W E R T lanzan los huecos 6–10 de la fila (e Y U I O P,
//                 los 1–5). Mantenida, mientras se mantiene; un toque corto la deja cambiada.
//   - fijo:   como siempre: cada fila tiene sus teclas (la 3, las que asigne el jugador).
//   - pagina: las teclas de la fila 1 (Q…P) lanzan la fila activa; una tecla pasa de fila 1 → 2 → 3.
//   - capa:   mientras se mantiene una tecla, Q…P lanzan la fila 3.
//   - rueda:  mientras se mantiene una tecla sale una rueda con los hechizos sin tecla (o la
//             fila 3); se elige moviendo el ratón hacia uno y se lanza al soltar o con clic.
// Además, `apoyosConIndicador`: los apoyos «sobre ti» se apuntan como los de un blanco (aliado
// bajo el cursor o, si no hay, uno mismo) con este alcance; 0 = como siempre.
//
// Lógica pura salvo `load`/`save` (localStorage, protegidos).

export const ACCESS_MODES = ['mano', 'fijo', 'pagina', 'capa', 'rueda'] as const;
export type AccessMode = (typeof ACCESS_MODES)[number];
export const ACCESS_MODE_NAMES: Record<AccessMode, string> = {
    mano: 'Mano izquierda: Mayús cambia de filas y Alt trae la otra mitad',
    fijo: 'Fijo (cada fila con sus teclas)',
    pagina: 'Páginas: Q…P lanzan la fila activa',
    capa: 'Capa: mantener una tecla y Q…P lanzan la fila 3',
    rueda: 'Rueda radial al mantener una tecla',
};

/** Teclas que se ofrecen para cambiar de página, mantener la capa o abrir la rueda. */
export const ACCESS_KEYS = ['Backquote', 'CapsLock', 'Tab', 'ShiftLeft', 'AltLeft', 'KeyX', 'Mouse3', 'Mouse4'] as const;
export type AccessKey = (typeof ACCESS_KEYS)[number];
export const ACCESS_KEY_NAMES: Record<AccessKey, string> = {
    Backquote: 'º (a la izquierda del 1)',
    CapsLock: 'Bloq Mayús',
    Tab: 'Tab (quita el vuelo de Tab)',
    ShiftLeft: 'Mayús izquierda',
    AltLeft: 'Alt / Opción izquierda',
    KeyX: 'X (quita la órbita de cámara)',
    Mouse3: 'Botón lateral del ratón (atrás)',
    Mouse4: 'Botón lateral del ratón (adelante)',
};

export const WHEEL_SOURCES = ['sinTecla', 'fila3', 'todas'] as const;
export type WheelSource = (typeof WHEEL_SOURCES)[number];
export const WHEEL_SOURCE_NAMES: Record<WheelSource, string> = {
    sinTecla: 'Los huecos sin tecla',
    fila3: 'La fila 3',
    todas: 'Todas las filas',
};

export interface SpellAccess {
    mode: AccessMode;
    /** mano: tecla que se mantiene para lanzar las filas 3, 4 y 5. */
    rowsKey: AccessKey;
    /** mano: tecla que cambia las dos mitades de la fila (mantener o un toque). */
    halfKey: AccessKey;
    /** pagina: tecla que pasa a la fila siguiente. */
    pageKey: AccessKey;
    /** capa: tecla que se mantiene. */
    layerKey: AccessKey;
    /** capa: fila a la que llevan Q…P mientras se mantiene (2 = la tercera). */
    layerRow: number;
    /** rueda: tecla que se mantiene. */
    wheelKey: AccessKey;
    wheelSource: WheelSource;
    /** rueda: true = soltar la tecla lanza lo señalado; false = hace falta clic. */
    wheelReleaseCasts: boolean;
    /** Apoyos «sobre ti» con indicador y aliado: alcance en casillas; 0 = como siempre. */
    selfBuffReach: number;
}

export const SPELL_ACCESS_DEFAULTS: SpellAccess = {
    mode: 'mano',
    rowsKey: 'ShiftLeft',
    halfKey: 'AltLeft',
    pageKey: 'Backquote',
    layerKey: 'ShiftLeft',
    layerRow: 2,
    wheelKey: 'Backquote',
    wheelSource: 'sinTecla',
    wheelReleaseCasts: true,
    selfBuffReach: 0,
};

export const SELF_BUFF_REACH_MAX = 8;
export const ROW_SIZE = 10;
export const ROWS = 5;
/** mano: la tercera fila de letras, que con la tecla de filas lanza la fila 5. */
export const THIRD_ROW_CODES = [
    'KeyZ',
    'KeyX',
    'KeyC',
    'KeyV',
    'KeyB',
    'KeyN',
    'KeyM',
    'Comma',
    'Period',
    'Slash',
] as const;
/** mano: un toque de la tecla de media fila más corto que esto (ms) la deja cambiada. */
export const HALF_TAP_MS = 260;
const HALF = ROW_SIZE / 2;

const STORE_KEY = 'frankmangames.devSpellAccess';
const STORE_VERSION = 2;

/** Normaliza lo leído (tipos y límites); lo desconocido vuelve al valor por defecto. */
export function sanitizeSpellAccess(raw: unknown): SpellAccess {
    const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const d = SPELL_ACCESS_DEFAULTS;
    const oneOf = <T extends string>(v: unknown, list: readonly T[], def: T): T =>
        list.includes(v as T) ? (v as T) : def;
    const num = (v: unknown, min: number, max: number, def: number): number =>
        typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : def;
    // Lo guardado antes de «mano» (sin `v`) llevaba «fijo» por ser el de serie, no por elegirlo.
    const mode = oneOf(o.mode, ACCESS_MODES, d.mode);
    const rowsKey = oneOf(o.rowsKey, ACCESS_KEYS, d.rowsKey);
    const halfKey = oneOf(o.halfKey, ACCESS_KEYS, d.halfKey);
    return {
        mode: mode === 'fijo' && o.v !== STORE_VERSION ? d.mode : mode,
        rowsKey,
        // Las dos teclas de «mano» no pueden ser la misma.
        halfKey: halfKey === rowsKey ? (rowsKey === d.halfKey ? d.rowsKey : d.halfKey) : halfKey,
        pageKey: oneOf(o.pageKey, ACCESS_KEYS, d.pageKey),
        layerKey: oneOf(o.layerKey, ACCESS_KEYS, d.layerKey),
        layerRow: num(o.layerRow, 1, ROWS - 1, d.layerRow),
        wheelKey: oneOf(o.wheelKey, ACCESS_KEYS, d.wheelKey),
        wheelSource: oneOf(o.wheelSource, WHEEL_SOURCES, d.wheelSource),
        wheelReleaseCasts: typeof o.wheelReleaseCasts === 'boolean' ? o.wheelReleaseCasts : d.wheelReleaseCasts,
        selfBuffReach: num(o.selfBuffReach, 0, SELF_BUFF_REACH_MAX, d.selfBuffReach),
    };
}

export function loadSpellAccess(): SpellAccess {
    try {
        const raw = localStorage.getItem(STORE_KEY);
        return sanitizeSpellAccess(raw ? JSON.parse(raw) : null);
    } catch {
        return { ...SPELL_ACCESS_DEFAULTS };
    }
}

export function saveSpellAccess(v: SpellAccess): void {
    try {
        localStorage.setItem(STORE_KEY, JSON.stringify({ ...v, v: STORE_VERSION }));
    } catch {
        /* sin almacenamiento: vale para esta sesión */
    }
}

/** Código de un botón del ratón como tecla de acceso (`Mouse3` = atrás, `Mouse4` = adelante). */
export function mouseCode(button: number): string {
    return `Mouse${button}`;
}

/** Huecos que muestra la rueda, en orden. `hasKey(i)`: el hueco i tiene tecla asignada. */
export function wheelSlots(
    hotbar: readonly (string | null)[],
    source: WheelSource,
    hasKey: (slot: number) => boolean,
): number[] {
    const out: number[] = [];
    for (let i = 0; i < hotbar.length; i++) {
        if (!hotbar[i]) continue;
        if (source === 'fila3' && Math.floor(i / ROW_SIZE) !== 2) continue;
        if (source === 'sinTecla' && hasKey(i)) continue;
        out.push(i);
    }
    return out;
}

/**
 * Sector de la rueda hacia el que apunta (dx, dy) desde el centro, en píxeles de pantalla (y hacia
 * abajo). El primero arriba y en el sentido del reloj. Null dentro de la zona muerta o sin huecos.
 */
export function wheelSector(dx: number, dy: number, count: number, dead = 24): number | null {
    if (count <= 0 || Math.hypot(dx, dy) < dead) return null;
    const a = (Math.atan2(dx, -dy) + 2 * Math.PI) % (2 * Math.PI);
    const step = (2 * Math.PI) / count;
    return Math.floor(((a + step / 2) % (2 * Math.PI)) / step) % count;
}

/** Estado de entrada de los modos de acceso: página activa, capa mantenida, rueda abierta. */
export class SpellAccessState {
    /** mano: la tecla de filas está mantenida. */
    rowsHeld = false;
    /** mano: las mitades están cambiadas de forma fija (toque corto). */
    halfLocked = false;
    /** mano: cuándo se pulsó la tecla de media fila (null = suelta). */
    private halfSince: number | null = null;
    /** pagina: fila activa. */
    page = 0;
    /** capa: la tecla está mantenida. */
    layerHeld = false;
    /** rueda: abierta (la tecla está mantenida). */
    wheelOpen = false;
    /** Hueco real que lanzó cada tecla al pulsarse, para soltarla igual aunque cambie la página. */
    private readonly pressed = new Map<string, number>();

    constructor(public opts: SpellAccess = { ...SPELL_ACCESS_DEFAULTS }) {}

    setOptions(opts: SpellAccess): void {
        this.opts = opts;
        this.page = 0;
        this.rowsHeld = false;
        this.halfLocked = false;
        this.halfSince = null;
        this.layerHeld = false;
        this.wheelOpen = false;
        this.pressed.clear();
    }

    /** ¿Usa el modo activo esta tecla (o botón del ratón)? */
    owns(code: string): boolean {
        const o = this.opts;
        return (
            (o.mode === 'mano' && (code === o.rowsKey || code === o.halfKey)) ||
            (o.mode === 'pagina' && code === o.pageKey) ||
            (o.mode === 'capa' && code === o.layerKey) ||
            (o.mode === 'rueda' && code === o.wheelKey)
        );
    }

    /** Pulsación de una tecla del modo. Devuelve qué pasó (para la interfaz). */
    down(code: string, now = 0): 'page' | 'layer' | 'wheel' | null {
        if (!this.owns(code)) return null;
        switch (this.opts.mode) {
            case 'mano':
                if (code === this.opts.rowsKey) this.rowsHeld = true;
                else this.halfSince ??= now;
                return 'layer';
            case 'pagina':
                this.page = (this.page + 1) % ROWS;
                return 'page';
            case 'capa':
                this.layerHeld = true;
                return 'layer';
            case 'rueda':
                if (this.wheelOpen) return null;
                this.wheelOpen = true;
                return 'wheel';
            default:
                return null;
        }
    }

    /** Suelta una tecla del modo. 'wheel' = se cerró la rueda (quien la pinta decide si lanza). */
    up(code: string, now = 0): 'layer' | 'wheel' | null {
        if (!this.owns(code)) return null;
        if (this.opts.mode === 'mano') {
            if (code === this.opts.rowsKey) this.rowsHeld = false;
            else if (this.halfSince !== null) {
                // Un toque sin lanzar nada deja las mitades cambiadas; mantener solo vale mientras tanto.
                if (now - this.halfSince < HALF_TAP_MS && !this.halfUsed) this.halfLocked = !this.halfLocked;
                this.halfSince = null;
            }
            this.halfUsed = false;
            return 'layer';
        }
        if (this.opts.mode === 'capa' && this.layerHeld) {
            this.layerHeld = false;
            return 'layer';
        }
        if (this.opts.mode === 'rueda' && this.wheelOpen) {
            this.wheelOpen = false;
            return 'wheel';
        }
        return null;
    }

    private halfUsed = false;

    /** Se perdió el foco de la ventana: se sueltan las teclas mantenidas (lo fijado con un toque sigue). */
    blur(): void {
        this.rowsHeld = false;
        this.halfSince = null;
        this.halfUsed = false;
        this.layerHeld = false;
        this.wheelOpen = false;
    }

    /** mano: ¿Q W E R T llevan ahora a los huecos 6–10? */
    get swapped(): boolean {
        return this.opts.mode === 'mano' && this.halfLocked !== (this.halfSince !== null);
    }

    /** mano: hueco de la fila 5 que lanza esta tecla con la de filas mantenida (null = no le toca). */
    thirdRowSlot(code: string): number | null {
        if (this.opts.mode !== 'mano' || !this.rowsHeld) return null;
        const i = (THIRD_ROW_CODES as readonly string[]).indexOf(code);
        return i < 0 ? null : 4 * ROW_SIZE + (this.swapped ? (i + HALF) % ROW_SIZE : i);
    }

    /** Hueco real de una tecla de la barra con lo que hay mantenido ahora (sin recordarla). */
    target(slot: number): number {
        if (this.opts.mode === 'mano') {
            const row = Math.floor(slot / ROW_SIZE);
            // Una tecla propia puesta por el jugador en las filas 3 a 5 la conserva.
            if (row >= 2) return slot;
            const col = slot % ROW_SIZE;
            const to = this.rowsHeld ? row + 2 : row;
            return to * ROW_SIZE + (this.swapped ? (col + HALF) % ROW_SIZE : col);
        }
        const row = this.activeRow();
        return row > 0 && slot < ROW_SIZE ? row * ROW_SIZE + slot : slot;
    }

    /** Fila a la que llevan ahora las teclas de la fila 1 (0 = ninguna desviación). */
    activeRow(): number {
        if (this.opts.mode === 'pagina') return this.page;
        if (this.opts.mode === 'capa' && this.layerHeld) return this.opts.layerRow;
        return 0;
    }

    /**
     * Hueco real de una tecla de la barra al pulsarse. Las de la fila 1 se desvían a la fila
     * activa; las demás no se tocan. `code` recuerda el hueco para `release`.
     */
    press(slot: number, code: string, real = this.target(slot)): number {
        if (this.halfSince !== null) this.halfUsed = true;
        this.pressed.set(code, real);
        return real;
    }

    /** Hueco real que soltar para esta tecla (el mismo que al pulsar); null si no lanzó ninguno. */
    release(slot: number, code: string): number;
    release(slot: number | null, code: string): number | null;
    release(slot: number | null, code: string): number | null {
        const real = this.pressed.get(code);
        this.pressed.delete(code);
        return real ?? slot;
    }
}

/**
 * mano: tecla que lanza ahora cada hueco. `own(i)` es la tecla propia del hueco y `third(c)`, la de la
 * tercera fila de letras. Las filas que piden la tecla de filas la llevan delante («⇧Q») si no está
 * mantenida; mantenida, las filas 1 y 2 se quedan sin tecla.
 */
export function handLabel(st: SpellAccessState, slot: number, own: (i: number) => string, third: (c: number) => string): string {
    const row = Math.floor(slot / ROW_SIZE);
    const col = slot % ROW_SIZE;
    const from = st.swapped ? (col + HALF) % ROW_SIZE : col;
    if (row < 2) return st.rowsHeld ? '' : own(row * ROW_SIZE + from);
    const mine = own(slot);
    if (mine) return mine;
    const base = row < 4 ? own((row - 2) * ROW_SIZE + from) : third(from);
    return base && !st.rowsHeld ? `⇧${base}` : base;
}

const THIRD_ROW_LABELS = ['Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '-'];
export const thirdRowLabel = (col: number): string => THIRD_ROW_LABELS[col] ?? '';

// --- Ajuste vigente de esta máquina y estado de entrada compartido (main.ts y la interfaz). ---

let current: SpellAccess = loadSpellAccess();
const listeners = new Set<(v: SpellAccess) => void>();

/** Estado de entrada único: lo usan la interfaz (pulsar) y `main.ts` (soltar). */
export const accessState = new SpellAccessState(current);

export function spellAccess(): SpellAccess {
    return current;
}

export function setSpellAccess(patch: Partial<SpellAccess>): void {
    current = sanitizeSpellAccess({ ...current, ...patch, v: STORE_VERSION });
    saveSpellAccess(current);
    accessState.setOptions(current);
    for (const fn of listeners) fn(current);
}

/** Avisa de cada cambio (y una vez ya, con el valor actual). Devuelve la baja. */
export function onSpellAccess(fn: (v: SpellAccess) => void): () => void {
    listeners.add(fn);
    fn(current);
    return () => listeners.delete(fn);
}

/** Tecla que lanza un hueco en reposo, con el modo vigente («Q», «⇧A»…), para el libro y los textos. */
export function slotKeyLabel(slot: number, own: (i: number) => string): string {
    return current.mode === 'mano' ? handLabel(new SpellAccessState(current), slot, own, thirdRowLabel) : own(slot);
}
