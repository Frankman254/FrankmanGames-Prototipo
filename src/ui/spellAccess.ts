// HZ-UX-01 — Acceso a los hechizos (Opciones › Desarrollo). Creador (2026-11-28): «es muy dificil
// llegar a los hechizos y mas en la linea 3 que no le tenemos atajos, no vamos a poder poner atajos
// en todas las teclas, nos tocará idear un sistema en el cual no eliminemos hechizos pero podamos
// lanzarlos facilmente y llegar a ellos rapidamente sin combinaciones extrañas»; «pon varias
// opciones configurables en la pestaña de desarrollo para manejar esto».
//
// Modos (sólo uno activo; los de prueba se eligen en Desarrollo y son de esta máquina):
//   - fijo:   como siempre: cada fila tiene sus teclas (la 3, las que asigne el jugador).
//   - pagina: las teclas de la fila 1 (Q…P) lanzan la fila activa; una tecla pasa de fila 1 → 2 → 3.
//   - capa:   mientras se mantiene una tecla, Q…P lanzan la fila 3.
//   - rueda:  mientras se mantiene una tecla sale una rueda con los hechizos sin tecla (o la
//             fila 3); se elige moviendo el ratón hacia uno y se lanza al soltar o con clic.
// Además, `apoyosConIndicador`: los apoyos «sobre ti» se apuntan como los de un blanco (aliado
// bajo el cursor o, si no hay, uno mismo) con este alcance; 0 = como siempre.
//
// Lógica pura salvo `load`/`save` (localStorage, protegidos).

export const ACCESS_MODES = ['fijo', 'pagina', 'capa', 'rueda'] as const;
export type AccessMode = (typeof ACCESS_MODES)[number];
export const ACCESS_MODE_NAMES: Record<AccessMode, string> = {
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
    mode: 'fijo',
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
export const ROWS = 3;

const STORE_KEY = 'frankmangames.devSpellAccess';

/** Normaliza lo leído (tipos y límites); lo desconocido vuelve al valor por defecto. */
export function sanitizeSpellAccess(raw: unknown): SpellAccess {
    const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const d = SPELL_ACCESS_DEFAULTS;
    const oneOf = <T extends string>(v: unknown, list: readonly T[], def: T): T =>
        list.includes(v as T) ? (v as T) : def;
    const num = (v: unknown, min: number, max: number, def: number): number =>
        typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : def;
    return {
        mode: oneOf(o.mode, ACCESS_MODES, d.mode),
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
        localStorage.setItem(STORE_KEY, JSON.stringify(v));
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
    /** pagina: fila activa (0–2). */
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
        this.layerHeld = false;
        this.wheelOpen = false;
        this.pressed.clear();
    }

    /** ¿Usa el modo activo esta tecla (o botón del ratón)? */
    owns(code: string): boolean {
        const o = this.opts;
        return (
            (o.mode === 'pagina' && code === o.pageKey) ||
            (o.mode === 'capa' && code === o.layerKey) ||
            (o.mode === 'rueda' && code === o.wheelKey)
        );
    }

    /** Pulsación de una tecla del modo. Devuelve qué pasó (para la interfaz). */
    down(code: string): 'page' | 'layer' | 'wheel' | null {
        if (!this.owns(code)) return null;
        switch (this.opts.mode) {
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
    up(code: string): 'layer' | 'wheel' | null {
        if (!this.owns(code)) return null;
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
    press(slot: number, code: string): number {
        const row = this.activeRow();
        const real = row > 0 && slot < ROW_SIZE ? row * ROW_SIZE + slot : slot;
        this.pressed.set(code, real);
        return real;
    }

    /** Hueco real que soltar para esta tecla (el mismo que al pulsar). */
    release(slot: number, code: string): number {
        const real = this.pressed.get(code);
        this.pressed.delete(code);
        return real ?? slot;
    }
}

// --- Ajuste vigente de esta máquina y estado de entrada compartido (main.ts y la interfaz). ---

let current: SpellAccess = loadSpellAccess();
const listeners = new Set<(v: SpellAccess) => void>();

/** Estado de entrada único: lo usan la interfaz (pulsar) y `main.ts` (soltar). */
export const accessState = new SpellAccessState(current);

export function spellAccess(): SpellAccess {
    return current;
}

export function setSpellAccess(patch: Partial<SpellAccess>): void {
    current = sanitizeSpellAccess({ ...current, ...patch });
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
