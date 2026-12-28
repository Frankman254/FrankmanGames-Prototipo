// HZ-PUL-FX: piezas reutilizables de los hechizos, dibujadas en tres mallas compartidas (suelo,
// aire y vivas) sea cual sea el número de lanzadores. La tarjeta gráfica anima cada pieza con la
// hora de nacimiento, así que una pieza cuesta una sola subida al aparecer. Los depósitos son
// circulares: al llenarse se pisa la pieza más vieja, y ése es el tope de efectos en pantalla.
import {
    Buffer,
    Constants,
    Mesh,
    ShaderMaterial,
    Vector3,
    VertexBuffer,
    type Observer,
    type Scene,
} from '@babylonjs/core';
import type { ShapeDef } from '../../data/schema';
import type { Rgb } from '../../world/dayNight';
import {
    AIR_PATTERNS,
    GROUND_MOTIONS,
    GROUND_PATTERNS,
    GROUND_SHAPES,
    type AirPattern,
    type GroundMotion,
    type GroundPattern,
    type PieceCurve,
} from '../../data/spellFxTypes';
import './pieceShaders';

/** Topes (piezas vivas a la vez en toda la pantalla). */
export const GROUND_SLOTS = 40;
export const AIR_QUADS = 1536;
export const LIVE_QUADS = 512;
const GRID = 12;
const GROUND_VERTS = (GRID + 1) * (GRID + 1);
const GROUND_STRIDE = 19;
const AIR_STRIDE = 21;
/** Segundos sin piezas tras los que se pone a cero el reloj (precisión de los `float`). */
const REBASE_AFTER = 120;

const AIR = new Map<string, number>(AIR_PATTERNS.map((p, i) => [p, i]));
const GROUND = new Map<string, number>(GROUND_PATTERNS.map((p, i) => [p, i]));
const MOTION = new Map<string, number>(GROUND_MOTIONS.map((p, i) => [p, i]));
const SHAPE = new Map<string, number>(GROUND_SHAPES.map((p, i) => [p, i]));

/** Cómo cambia de tamaño una pieza de aire: fija, abre, cierra, brota, crece. */
const CURVE: Record<PieceCurve, number> = { still: 0, open: 1, close: 2, pop: 3, grow: 4 };

export interface AirLook {
    pat: AirPattern;
    color: Rgb;
    alpha: number;
    seconds: number;
    delay: number;
    curve: PieceCurve;
}

export interface GroundLook {
    pat: GroundPattern;
    motion: GroundMotion;
    /** Fracción de la vida en la que el frente llega al borde. */
    front: number;
    color: Rgb;
    alpha: number;
    seconds: number;
    delay: number;
    /** Del jugador local: borde más vivo que el de los demás. */
    own: boolean;
    /** Marca sin borde: adorno de un golpe, no un área que hace daño. */
    plain?: boolean;
    /** Zona viva: no la pisan los lanzamientos nuevos mientras quede otro hueco. */
    keep?: boolean;
}

/** Piezas pintadas por un mismo aviso (`FxPieces.recorded`). */
export interface PieceTicket {
    air: { q: number; birth: number }[];
    ground: { slot: number; end: number }[];
}

/** Medidas de una forma en el sombreador y su caja en metros locales (x hacia delante). */
export function shapeBox(s: ShapeDef): { a: number; b: number; box: [number, number, number, number] } {
    switch (s.type) {
        case 'circle':
            return { a: s.radius, b: 0, box: [-s.radius, -s.radius, s.radius, s.radius] };
        case 'cone': {
            const half = (s.angleDeg * Math.PI) / 360;
            const w = half >= Math.PI / 2 ? s.length : s.length * Math.sin(half);
            return { a: s.length, b: half * 2, box: [half > Math.PI / 2 ? -s.length : 0, -w, s.length, w] };
        }
        case 'line':
            return { a: s.length, b: s.width, box: [0, -s.width / 2, s.length, s.width / 2] };
        case 'square':
            return { a: s.size, b: 0, box: [-s.size / 2, -s.size / 2, s.size / 2, s.size / 2] };
        default: {
            const w = s.width ?? 1;
            const r = Math.max(s.arm, w / 2);
            return { a: s.arm, b: w, box: [-r, -r, r, r] };
        }
    }
}

/** Malla de cuadros con un búfer intercalado propio. */
class QuadBatch {
    readonly data: Float32Array;
    readonly buffer: Buffer;
    readonly mesh: Mesh;

    constructor(
        scene: Scene,
        name: string,
        readonly vertices: number,
        readonly stride: number,
        layout: readonly [string, number][],
        indices: number[],
        material: ShaderMaterial,
        alphaIndex: number,
    ) {
        this.data = new Float32Array(vertices * stride);
        this.buffer = new Buffer(scene.getEngine(), this.data, true, stride);
        this.mesh = new Mesh(name, scene);
        let at = 0;
        for (const [kind, size] of layout) {
            this.mesh.setVerticesBuffer(this.buffer.createVertexBuffer(kind, at, size), false);
            at += size;
        }
        this.mesh.setIndices(indices, vertices);
        this.mesh.material = material;
        this.mesh.isPickable = false;
        this.mesh.alwaysSelectAsActiveMesh = true;
        this.mesh.doNotSyncBoundingInfo = true;
        this.mesh.alphaIndex = alphaIndex;
        this.mesh.setEnabled(false);
    }

    /** Sube los vértices [from, from+count). */
    upload(from: number, count: number): void {
        const a = from * this.stride;
        this.buffer.updateDirectly(this.data.subarray(a, a + count * this.stride), a);
    }

    dispose(): void {
        this.mesh.dispose(false, false);
        this.buffer.dispose();
    }
}

const QUAD_U = [0, 1, 1, 0];
const QUAD_V = [0, 0, 1, 1];

function quadIndices(quads: number): number[] {
    const out: number[] = [];
    for (let i = 0; i < quads; i++) out.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    return out;
}

const AIR_LAYOUT: readonly [string, number][] = [
    [VertexBuffer.PositionKind, 3],
    ['off', 3],
    ['look', 4],
    ['timing', 4],
    ['vel', 3],
    ['tint', 4],
];

export class FxPieces {
    private readonly ground: QuadBatch;
    private readonly air: QuadBatch;
    private readonly live: QuadBatch;
    private readonly groundMat: ShaderMaterial;
    private readonly airMat: ShaderMaterial;
    private readonly groundEnd = new Float64Array(GROUND_SLOTS);
    private readonly keep = new Uint8Array(GROUND_SLOTS);
    private nextGround = 0;
    private nextAir = 0;
    private airEnd = 0;
    private record: PieceTicket | null = null;
    private dirtyFrom = -1;
    private dirtyCount = 0;
    private liveCount = 0;
    private now = 1;
    private idle = 0;
    private readonly right = new Vector3(1, 0, 0);
    private readonly up = new Vector3(0, 1, 0);
    private readonly eye = new Vector3();
    private readonly before: Observer<Scene> | null;

    constructor(
        private readonly scene: Scene,
        private readonly height: (x: number, z: number) => number,
    ) {
        const mat = (name: string, attributes: string[], uniforms: string[]): ShaderMaterial => {
            const m = new ShaderMaterial(name, scene, name, { attributes, uniforms, needAlphaBlending: true });
            m.alphaMode = Constants.ALPHA_PREMULTIPLIED;
            m.backFaceCulling = false;
            m.disableDepthWrite = true;
            return m;
        };
        this.groundMat = mat(
            'fxGround',
            ['position', 'look', 'timing', 'dims', 'tint'],
            ['viewProjection', 'eye', 'now'],
        );
        this.airMat = mat(
            'fxAir',
            ['position', 'off', 'look', 'timing', 'vel', 'tint'],
            ['viewProjection', 'eye', 'camRight', 'camUp', 'now'],
        );
        const gi: number[] = [];
        for (let s = 0; s < GROUND_SLOTS; s++)
            for (let j = 0; j < GRID; j++)
                for (let i = 0; i < GRID; i++) {
                    const v = s * GROUND_VERTS + j * (GRID + 1) + i;
                    gi.push(v, v + 1, v + GRID + 2, v, v + GRID + 2, v + GRID + 1);
                }
        // Los avisos de los enemigos llevan el orden por defecto (el último): se pintan encima.
        this.ground = new QuadBatch(
            scene,
            'fxPiecesGround',
            GROUND_SLOTS * GROUND_VERTS,
            GROUND_STRIDE,
            [
                [VertexBuffer.PositionKind, 3],
                ['look', 4],
                ['timing', 4],
                ['dims', 4],
                ['tint', 4],
            ],
            gi,
            this.groundMat,
            0,
        );
        this.air = new QuadBatch(
            scene,
            'fxPiecesAir',
            AIR_QUADS * 4,
            AIR_STRIDE,
            AIR_LAYOUT,
            quadIndices(AIR_QUADS),
            this.airMat,
            2,
        );
        this.live = new QuadBatch(
            scene,
            'fxPiecesLive',
            LIVE_QUADS * 4,
            AIR_STRIDE,
            AIR_LAYOUT,
            quadIndices(LIVE_QUADS),
            this.airMat,
            1,
        );
        this.before = scene.onBeforeRenderObservable.add(() => this.flush());
    }

    /** Hora de las piezas (s). */
    get time(): number {
        return this.now;
    }

    /** Piezas vivas ahora: suelo, y si queda algo en el aire. */
    get active(): { ground: number; air: boolean; live: number } {
        let g = 0;
        for (const e of this.groundEnd) if (e > this.now) g++;
        return { ground: g, air: this.airEnd > this.now, live: this.liveCount };
    }

    /** Avanza el reloj y vacía las piezas vivas (se vuelven a escribir en este fotograma). */
    begin(seconds: number): void {
        this.now += seconds;
        this.liveCount = 0;
        const busy = this.airEnd > this.now || this.groundEnd.some((e) => e > this.now);
        this.idle = busy ? 0 : this.idle + seconds;
        if (this.idle > REBASE_AFTER) this.reset();
    }

    /** Marca en el suelo con la forma y el tamaño reales; devuelve su hueco para apagarla antes. */
    area(s: ShapeDef, x: number, z: number, dir: number, look: GroundLook): number {
        let slot = this.nextGround;
        for (let i = 0; i < GROUND_SLOTS && this.keep[slot] && this.groundEnd[slot]! > this.now; i++)
            slot = (slot + 1) % GROUND_SLOTS;
        this.keep[slot] = look.keep ? 1 : 0;
        this.nextGround = (slot + 1) % GROUND_SLOTS;
        const { a, b, box } = shapeBox(s);
        const birth = this.now + look.delay;
        this.groundEnd[slot] = birth + look.seconds;
        this.record?.ground.push({ slot, end: birth + look.seconds });
        const cos = Math.cos(dir);
        const sin = Math.sin(dir);
        const seed = Math.random();
        const pat = GROUND.get(look.pat) ?? 0;
        const motion = MOTION.get(look.motion) ?? 0;
        const shape = SHAPE.get(s.type) ?? 0;
        const d = this.ground.data;
        let o = slot * GROUND_VERTS * GROUND_STRIDE;
        for (let j = 0; j <= GRID; j++)
            for (let i = 0; i <= GRID; i++) {
                const lx = box[0] + ((box[2] - box[0]) * i) / GRID;
                const lz = box[1] + ((box[3] - box[1]) * j) / GRID;
                const wx = x + lx * cos - lz * sin;
                const wz = z + lx * sin + lz * cos;
                d[o] = wx;
                d[o + 1] = this.height(wx, wz) + 0.07;
                d[o + 2] = wz;
                d[o + 3] = lx;
                d[o + 4] = lz;
                d[o + 5] = pat;
                d[o + 6] = seed;
                d[o + 7] = birth;
                d[o + 8] = look.seconds;
                d[o + 9] = motion;
                d[o + 10] = shape;
                d[o + 11] = a;
                d[o + 12] = b;
                d[o + 13] = look.front;
                d[o + 14] = look.plain ? -1 : look.own ? 1 : 0;
                d[o + 15] = look.color[0];
                d[o + 16] = look.color[1];
                d[o + 17] = look.color[2];
                d[o + 18] = look.alpha;
                o += GROUND_STRIDE;
            }
        this.ground.upload(slot * GROUND_VERTS, GROUND_VERTS);
        return slot;
    }

    /** Apaga una marca antes de tiempo (si el hueco sigue siendo suyo: `end` lo comprueba). */
    endArea(slot: number, end: number): void {
        if (this.groundEnd[slot] !== end) return;
        this.groundEnd[slot] = 0;
        const d = this.ground.data;
        for (let v = 0; v < GROUND_VERTS; v++) d[(slot * GROUND_VERTS + v) * GROUND_STRIDE + 8] = 0.001;
        this.ground.upload(slot * GROUND_VERTS, GROUND_VERTS);
    }

    /** Guarda en una lista lo que pinte `draw`, para poder apagarlo antes de tiempo con `cut`. */
    recorded(draw: () => void): PieceTicket {
        const ticket: PieceTicket = { air: [], ground: [] };
        const before = this.record;
        this.record = ticket;
        draw();
        this.record = before;
        return ticket;
    }

    /** Apaga las piezas de una lista que sigan siendo suyas (el hechizo se ha cortado). */
    cut(ticket: PieceTicket): void {
        for (const g of ticket.ground) this.endArea(g.slot, g.end);
        const d = this.air.data;
        for (const { q, birth } of ticket.air) {
            const o = q * 4 * AIR_STRIDE;
            if (Math.abs(d[o + 10]! - birth) > 1e-3) continue;
            for (let i = 0; i < 4; i++) d[o + i * AIR_STRIDE + 20] = 0;
            this.air.upload(q * 4, 4);
        }
    }

    endOf(slot: number): number {
        return this.groundEnd[slot] ?? 0;
    }

    private writeQuad(
        d: Float32Array,
        q: number,
        at: readonly number[],
        off: readonly number[],
        uv: readonly number[] | null,
        pat: number,
        seed: number,
        mode: number,
        vx: number,
        vy: number,
        vz: number,
        look: AirLook,
    ): void {
        const birth = this.now + look.delay;
        let o = q * 4 * AIR_STRIDE;
        for (let i = 0; i < 4; i++) {
            d[o] = at[i * 3]!;
            d[o + 1] = at[i * 3 + 1]!;
            d[o + 2] = at[i * 3 + 2]!;
            d[o + 3] = off[i * 3]!;
            d[o + 4] = off[i * 3 + 1]!;
            d[o + 5] = off[i * 3 + 2]!;
            d[o + 6] = uv ? uv[i * 2]! : QUAD_U[i]!;
            d[o + 7] = uv ? uv[i * 2 + 1]! : QUAD_V[i]!;
            d[o + 8] = pat;
            d[o + 9] = seed;
            d[o + 10] = birth;
            d[o + 11] = look.seconds;
            d[o + 12] = mode;
            d[o + 13] = CURVE[look.curve];
            d[o + 14] = vx;
            d[o + 15] = vy;
            d[o + 16] = vz;
            d[o + 17] = look.color[0];
            d[o + 18] = look.color[1];
            d[o + 19] = look.color[2];
            d[o + 20] = look.alpha;
            o += AIR_STRIDE;
        }
    }

    private readonly at12 = new Array<number>(12).fill(0);
    private readonly off12 = new Array<number>(12).fill(0);
    private readonly uv8 = new Array<number>(8).fill(0);

    /** Reserva un cuadro del aire (o de las vivas) y devuelve su índice, o -1 si no cabe. */
    private take(live: boolean, look: AirLook): number {
        if (live) return this.liveCount < LIVE_QUADS ? this.liveCount++ : -1;
        const q = this.nextAir;
        this.nextAir = (q + 1) % AIR_QUADS;
        this.airEnd = Math.max(this.airEnd, this.now + look.delay + look.seconds);
        this.record?.air.push({ q, birth: this.now + look.delay });
        if (this.dirtyFrom < 0) this.dirtyFrom = q;
        this.dirtyCount = Math.min(AIR_QUADS, this.dirtyCount + 1);
        return q;
    }

    private same(x: number, y: number, z: number): void {
        for (let i = 0; i < 4; i++) {
            this.at12[i * 3] = x;
            this.at12[i * 3 + 1] = y;
            this.at12[i * 3 + 2] = z;
        }
    }

    /**
     * Tarjeta de `w`×`h`: `upright` clavada por la base (llamas, púas, columnas); si no, de cara a
     * la cámara y centrada (glifos, chispas, humo). `spin` la gira (rad) en su plano.
     */
    card(
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        upright: boolean,
        look: AirLook,
        vel: readonly [number, number, number] = [0, 0, 0],
        spin = 0,
        live = false,
        seed = Math.random(),
    ): void {
        const q = this.take(live, look);
        if (q < 0) return;
        this.same(x, y, z);
        const c = Math.cos(spin);
        const s = Math.sin(spin);
        for (let i = 0; i < 4; i++) {
            const ox = (QUAD_U[i]! - 0.5) * w;
            const oy = (QUAD_V[i]! - (upright ? 0 : 0.5)) * h;
            this.off12[i * 3] = upright ? ox : ox * c - oy * s;
            this.off12[i * 3 + 1] = upright ? oy : ox * s + oy * c;
            this.off12[i * 3 + 2] = 0;
        }
        this.writeQuad(
            (live ? this.live : this.air).data,
            q,
            this.at12,
            this.off12,
            null,
            AIR.get(look.pat) ?? 0,
            seed,
            upright ? 2 : 1,
            vel[0],
            vel[1],
            vel[2],
            look,
        );
    }

    /** Cinta de `a` a `b` girada hacia la cámara (rayos, cadenas, flechas en vuelo). */
    beam(a: Vector3, b: Vector3, width: number, look: AirLook, live = false, seed = Math.random()): void {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dy, dz);
        if (len < 1e-3) return;
        const q = this.take(live, look);
        if (q < 0) return;
        const k = width / 2 / len;
        for (let i = 0; i < 4; i++) {
            const e = QUAD_V[i] ? b : a;
            this.at12[i * 3] = e.x;
            this.at12[i * 3 + 1] = e.y;
            this.at12[i * 3 + 2] = e.z;
            this.off12[i * 3] = dx * k;
            this.off12[i * 3 + 1] = dy * k;
            this.off12[i * 3 + 2] = dz * k;
        }
        this.writeQuad(
            (live ? this.live : this.air).data,
            q,
            this.at12,
            this.off12,
            null,
            AIR.get(look.pat) ?? 0,
            seed,
            3,
            0,
            0,
            0,
            look,
        );
    }

    /** Cortina vertical en círculo o en arco (olas, muros de viento, grecas alrededor del cuerpo). */
    curtain(
        x: number,
        y: number,
        z: number,
        radius: number,
        h: number,
        look: AirLook,
        from = 0,
        sweep = Math.PI * 2,
        live = false,
        seed = Math.random(),
    ): void {
        const n = Math.max(4, Math.min(24, Math.round((sweep * Math.max(radius, 0.8)) / (live ? 0.45 : 0.36))));
        this.same(x, y, z);
        for (let k = 0; k < n; k++) {
            const q = this.take(live, look);
            if (q < 0) return;
            for (let i = 0; i < 4; i++) {
                const u = (k + QUAD_U[i]!) / n;
                const an = from + sweep * u;
                this.off12[i * 3] = Math.cos(an) * radius;
                this.off12[i * 3 + 1] = QUAD_V[i]! * h;
                this.off12[i * 3 + 2] = Math.sin(an) * radius;
                this.uv8[i * 2] = u;
                this.uv8[i * 2 + 1] = QUAD_V[i]!;
            }
            this.writeQuad(
                (live ? this.live : this.air).data,
                q,
                this.at12,
                this.off12,
                this.uv8,
                AIR.get(look.pat) ?? 0,
                seed,
                0,
                0,
                0,
                0,
                look,
            );
        }
    }

    /** Media luna plana (tajos): abanico entre `inner` y `radius`, inclinado `tilt` hacia arriba. */
    slash(
        x: number,
        y: number,
        z: number,
        dir: number,
        radius: number,
        inner: number,
        sweep: number,
        tilt: number,
        look: AirLook,
    ): void {
        const n = Math.max(6, Math.min(16, Math.round(sweep / 0.25)));
        const seed = Math.random();
        this.same(x, y, z);
        for (let k = 0; k < n; k++) {
            const q = this.take(false, look);
            for (let i = 0; i < 4; i++) {
                const u = (k + QUAD_U[i]!) / n;
                const an = dir - sweep / 2 + sweep * u;
                const r = QUAD_V[i] ? radius : inner;
                this.off12[i * 3] = Math.cos(an) * r;
                this.off12[i * 3 + 1] = (u - 0.5) * 2 * tilt * (r / radius);
                this.off12[i * 3 + 2] = Math.sin(an) * r;
                this.uv8[i * 2] = u;
                this.uv8[i * 2 + 1] = QUAD_V[i]!;
            }
            this.writeQuad(
                this.air.data,
                q,
                this.at12,
                this.off12,
                this.uv8,
                AIR.get(look.pat) ?? 0,
                seed,
                0,
                0,
                0,
                0,
                look,
            );
        }
    }

    /** Sube lo nuevo y prepara los sombreadores; corre justo antes de dibujar. */
    flush(): void {
        if (this.dirtyCount > 0) {
            const tail = Math.min(this.dirtyCount, AIR_QUADS - this.dirtyFrom);
            this.air.upload(this.dirtyFrom * 4, tail * 4);
            if (tail < this.dirtyCount) this.air.upload(0, (this.dirtyCount - tail) * 4);
            this.dirtyFrom = -1;
            this.dirtyCount = 0;
        }
        this.ground.mesh.setEnabled(this.groundEnd.some((e) => e > this.now));
        this.air.mesh.setEnabled(this.airEnd > this.now);
        this.live.mesh.setEnabled(this.liveCount > 0);
        if (this.liveCount > 0) {
            this.live.upload(0, this.liveCount * 4);
            const sub = this.live.mesh.subMeshes?.[0];
            if (sub) sub.indexCount = this.liveCount * 6;
        }
        const cam = this.scene.activeCamera;
        if (cam) {
            const w = cam.getWorldMatrix();
            Vector3.TransformNormalToRef(Vector3.RightReadOnly, w, this.right);
            Vector3.TransformNormalToRef(Vector3.UpReadOnly, w, this.up);
            this.eye.copyFrom(cam.globalPosition);
        }
        this.groundMat.setFloat('now', this.now).setVector3('eye', this.eye);
        this.airMat
            .setFloat('now', this.now)
            .setVector3('eye', this.eye)
            .setVector3('camRight', this.right)
            .setVector3('camUp', this.up);
    }

    /** Apaga todo y pone el reloj a cero. */
    reset(): void {
        this.ground.data.fill(0);
        this.air.data.fill(0);
        this.ground.upload(0, this.ground.vertices);
        this.air.upload(0, this.air.vertices);
        this.groundEnd.fill(0);
        this.airEnd = 0;
        this.nextAir = 0;
        this.nextGround = 0;
        this.dirtyFrom = -1;
        this.dirtyCount = 0;
        this.liveCount = 0;
        this.now = 1;
        this.idle = 0;
    }

    dispose(): void {
        this.scene.onBeforeRenderObservable.remove(this.before);
        for (const b of [this.ground, this.air, this.live]) b.dispose();
        this.groundMat.dispose();
        this.airMat.dispose();
    }
}
