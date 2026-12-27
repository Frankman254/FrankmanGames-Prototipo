// Mover, girar y escalar con teclas (G, R, S): la pieza sigue al ratón hasta confirmar.
// Lógica pura: no sabe de Babylon ni del documento. El editor le pasa ratón y teclas,
// y aplica al documento lo que diga `result()`.

export type ModalKind = 'move' | 'rotate' | 'scale';
export type ModalAxis = 'x' | 'z' | null;

export interface Point {
    x: number;
    y: number;
}

export interface ModalStart {
    kind: ModalKind;
    /** Sitio, giro y escala de la pieza al empezar. */
    origin: Point;
    rotDeg: number;
    /** Centro de la pieza en pantalla (px): el giro y la escala se miden alrededor. */
    pivot: Point;
    mouse: Point;
    /** Punto del suelo bajo el ratón, o null si no toca suelo. */
    ground: Point | null;
    /** Giro mínimo de la pieza en grados (90 en las casas del mundo); 0 = libre. */
    rotStep?: number;
}

export interface ModalResult {
    x: number;
    y: number;
    rotDeg: number;
    /** Factor sobre el tamaño inicial. */
    factor: number;
}

export const SNAP = { move: 0.5, rotate: 15, scale: 0.1 } as const;
/** Con Mayús el ratón cuenta la décima parte. */
const FINE = 0.1;
const MIN_FACTOR = 0.05;

const snapTo = (v: number, step: number): number => Math.round(v / step) * step;
const clean = (v: number): number => Math.round(v * 1000) / 1000;

export class ModalTransform {
    readonly kind: ModalKind;
    axis: ModalAxis = null;
    /** Número tecleado; mientras haya uno, el ratón no manda. */
    typed = '';
    private snap = false;
    private dx = 0;
    private dy = 0;
    private angle = 0;
    private factor = 1;
    private mouse: Point;
    private ground: Point | null;

    constructor(private readonly start: ModalStart) {
        this.kind = start.kind;
        this.mouse = { ...start.mouse };
        this.ground = start.ground ? { ...start.ground } : null;
    }

    pointer(mouse: Point, ground: Point | null, mods: { fine: boolean; snap: boolean }): void {
        this.snap = mods.snap;
        const k = mods.fine ? FINE : 1;
        if (ground) {
            if (this.ground) {
                this.dx += (ground.x - this.ground.x) * k;
                this.dy += (ground.y - this.ground.y) * k;
            }
            this.ground = { ...ground };
        }
        const p = this.start.pivot;
        const a0 = Math.atan2(this.mouse.y - p.y, this.mouse.x - p.x);
        const a1 = Math.atan2(mouse.y - p.y, mouse.x - p.x);
        let da = ((a1 - a0) * 180) / Math.PI;
        if (da > 180) da -= 360;
        if (da < -180) da += 360;
        this.angle += da * k;
        const d0 = Math.max(12, Math.hypot(this.mouse.x - p.x, this.mouse.y - p.y));
        const d1 = Math.max(12, Math.hypot(mouse.x - p.x, mouse.y - p.y));
        this.factor = Math.max(MIN_FACTOR, this.factor * (d1 / d0) ** k);
        this.mouse = { ...mouse };
    }

    /** Tecla durante la operación. `ignored` = no es de aquí. */
    key(key: string): 'update' | 'confirm' | 'cancel' | 'ignored' {
        const k = key.length === 1 ? key.toLowerCase() : key;
        if (k === 'Enter' || k === ' ') return 'confirm';
        if (k === 'Escape') return 'cancel';
        if (this.kind === 'move' && (k === 'x' || k === 'z' || k === 'y')) {
            const axis = k === 'x' ? 'x' : 'z';
            this.axis = this.axis === axis ? null : axis;
            return 'update';
        }
        if (k === 'Backspace') {
            this.typed = this.typed.slice(0, -1);
            return 'update';
        }
        if (k === '-') {
            this.typed = this.typed.startsWith('-') ? this.typed.slice(1) : `-${this.typed}`;
            return 'update';
        }
        if (k === '.' || k === ',') {
            if (!this.typed.includes('.')) this.typed += '.';
            return 'update';
        }
        if (/^\d$/.test(k)) {
            this.typed += k;
            return 'update';
        }
        return 'ignored';
    }

    private get number(): number | null {
        const n = parseFloat(this.typed);
        return Number.isFinite(n) ? n : null;
    }

    result(): ModalResult {
        const s = this.start;
        const out: ModalResult = { x: s.origin.x, y: s.origin.y, rotDeg: s.rotDeg, factor: 1 };
        const n = this.number;
        if (this.kind === 'move') {
            // Un número sin eje va en X, que es lo primero que se teclea.
            let dx = n !== null ? (this.axis === 'z' ? 0 : n) : this.axis === 'z' ? 0 : this.dx;
            let dy = n !== null ? (this.axis === 'z' ? n : 0) : this.axis === 'x' ? 0 : this.dy;
            if (n === null && this.snap) {
                if (this.axis !== 'z') dx = snapTo(s.origin.x + dx, SNAP.move) - s.origin.x;
                if (this.axis !== 'x') dy = snapTo(s.origin.y + dy, SNAP.move) - s.origin.y;
            }
            out.x = clean(s.origin.x + dx);
            out.y = clean(s.origin.y + dy);
        } else if (this.kind === 'rotate') {
            let a = n ?? this.angle;
            if (s.rotStep) a = snapTo(a, s.rotStep);
            else if (n === null && this.snap) a = snapTo(a, SNAP.rotate);
            out.rotDeg = clean((((s.rotDeg + a) % 360) + 360) % 360);
        } else {
            let f = n ?? this.factor;
            if (n === null && this.snap) f = snapTo(f, SNAP.scale);
            out.factor = clean(Math.max(MIN_FACTOR, Math.abs(f)));
        }
        return out;
    }

    /** Línea de ayuda que se enseña sobre el mapa. */
    hud(): string {
        const r = this.result();
        const s = this.start;
        const typed = this.typed ? ` · tecleado: ${this.typed}` : '';
        if (this.kind === 'move') {
            const axis = this.axis ? ` · solo eje ${this.axis.toUpperCase()}` : '';
            const f = (v: number): string => `${v >= 0 ? '+' : ''}${v.toFixed(2)}`;
            return `Mover  X ${f(r.x - s.origin.x)} m  Z ${f(r.y - s.origin.y)} m${axis}${typed}`;
        }
        if (this.kind === 'rotate') {
            const by = s.rotStep ? ` · esta pieza gira de ${s.rotStep} en ${s.rotStep}°` : '';
            return `Girar  ${Math.round(r.rotDeg * 10) / 10}°${by}${typed}`;
        }
        return `Escalar  ×${r.factor.toFixed(2)}${typed}`;
    }
}
