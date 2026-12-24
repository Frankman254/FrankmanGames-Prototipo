// ANIM-CARGA (creador, 2026-12-24): gestos de reposo que se suman al clip «Reposo» para que el
// personaje quieto no parezca una estatua. Son curvas propias, no clips: cada una dice cuántos
// grados gira cada hueso, medido en los ejes del personaje (+X delante, +Y arriba, +Z a su izquierda),
// así que valen para los seis héroes sin tocar sus archivos.
import { Matrix, Quaternion, TransformNode, Vector3, type Node } from '@babylonjs/core';

/** Grados: [ladearse, girar, inclinarse] alrededor de X, Y y Z del personaje. */
export type Turn = readonly [number, number, number];
export interface RestKey {
    t: number;
    turns: Readonly<Record<string, Turn>>;
}
export interface RestGesture {
    id: string;
    seconds: number;
    /** Claves en segundos; antes de la primera y tras la última, el reposo tal cual. */
    keys: readonly RestKey[];
}

/** Segundos quieto antes de hacer un gesto (con algo de azar por encima). */
export const REST_EVERY = 6;
/** Lo que tarda en apagarse si el personaje echa a andar a mitad de gesto. */
const FADE_SECONDS = 0.22;

const LOOK_LEFT = { head: [2, -26, 0], neck: [0, -14, 0], chest: [0, -7, 0] } as const;
const LOOK_RIGHT = { head: [-2, 28, -3], neck: [0, 15, 0], chest: [0, 8, 0] } as const;

export const REST_GESTURES: readonly RestGesture[] = [
    {
        id: 'mirar',
        seconds: 5.2,
        keys: [
            { t: 1.1, turns: LOOK_LEFT },
            { t: 1.9, turns: LOOK_LEFT },
            { t: 3.2, turns: LOOK_RIGHT },
            { t: 4.1, turns: LOOK_RIGHT },
        ],
    },
    {
        id: 'estirar',
        seconds: 5.2,
        keys: [
            { t: 0.8, turns: { chest: [0, 0, -5], head: [0, 0, -7], upperArmL: [-10, 0, 6], upperArmR: [10, 0, 6] } },
            {
                t: 2.4,
                turns: {
                    spine: [0, 0, 3],
                    chest: [0, 0, 7],
                    head: [0, 0, 11],
                    clavicleL: [-14, 0, 0],
                    clavicleR: [14, 0, 0],
                    upperArmL: [-128, 0, 0],
                    upperArmR: [128, 0, 0],
                    foreArmL: [-34, 0, 0],
                    foreArmR: [34, 0, 0],
                    handL: [-40, 0, 0],
                    handR: [40, 0, 0],
                },
            },
            {
                t: 3.3,
                turns: {
                    spine: [3, 0, 4],
                    chest: [5, 0, 8],
                    head: [0, 0, 14],
                    clavicleL: [-16, 0, 0],
                    clavicleR: [16, 0, 0],
                    upperArmL: [-132, 0, 0],
                    upperArmR: [132, 0, 0],
                    foreArmL: [-36, 0, 0],
                    foreArmR: [36, 0, 0],
                    handL: [-55, 0, 0],
                    handR: [55, 0, 0],
                },
            },
        ],
    },
    {
        id: 'mano',
        seconds: 5,
        keys: [
            {
                t: 1.2,
                turns: { head: [0, 14, -18], neck: [0, 6, -6], upperArmR: [0, 0, 34], foreArmR: [0, -22, 62] },
            },
            {
                t: 2.2,
                turns: { head: [4, 16, -20], neck: [0, 6, -6], upperArmR: [0, 0, 38], foreArmR: [0, -30, 70] },
            },
            {
                t: 3.4,
                turns: { head: [-3, 12, -19], neck: [0, 6, -6], upperArmR: [0, 0, 36], foreArmR: [0, -18, 66] },
            },
        ],
    },
    {
        id: 'hombros',
        seconds: 4.6,
        keys: [
            { t: 0.9, turns: { head: [15, 0, -4], neck: [7, 0, 0], clavicleL: [-7, 0, 0], clavicleR: [7, 0, 0] } },
            { t: 1.8, turns: { head: [0, 0, -15], neck: [0, 0, -6], chest: [0, 0, -3] } },
            { t: 2.7, turns: { head: [-15, 0, -4], neck: [-7, 0, 0], clavicleL: [4, 0, 0], clavicleR: [-4, 0, 0] } },
            { t: 3.6, turns: { head: [0, 0, 5], chest: [0, 0, 4] } },
        ],
    },
];

const WAVE_ARM = { head: [-5, 0, -2], clavicleR: [7, 0, 0], upperArmR: [45, 0, 12], handR: [60, 60, 0] } as const;
/** Saludo del vestíbulo. No sale solo: se pide con `start('saludo')`. */
export const WAVE: RestGesture = {
    id: 'saludo',
    seconds: 3,
    keys: [
        { t: 0.75, turns: { ...WAVE_ARM, foreArmR: [86, 0, 0] } },
        { t: 1.05, turns: { ...WAVE_ARM, foreArmR: [112, 0, 0] } },
        { t: 1.35, turns: { ...WAVE_ARM, foreArmR: [84, 0, 0] } },
        { t: 1.65, turns: { ...WAVE_ARM, foreArmR: [112, 0, 0] } },
        { t: 1.95, turns: { ...WAVE_ARM, foreArmR: [84, 0, 0] } },
        { t: 2.2, turns: { ...WAVE_ARM, foreArmR: [96, 0, 0] } },
    ],
};

const NONE: Turn = [0, 0, 0];

/** Giro de un hueso en el instante `t`: pasa por las claves sin tirones (velocidad cero en cada una). */
export function restTurn(g: RestGesture, joint: string, t: number): [number, number, number] {
    if (t <= 0 || t >= g.seconds) return [0, 0, 0];
    let i = 0;
    while (i < g.keys.length && g.keys[i]!.t <= t) i++;
    const a = g.keys[i - 1];
    const b = g.keys[i];
    const t0 = a?.t ?? 0;
    const t1 = b?.t ?? g.seconds;
    const k = (t - t0) / (t1 - t0);
    const s = k * k * k * (k * (6 * k - 15) + 10);
    const from = a?.turns[joint] ?? NONE;
    const to = b?.turns[joint] ?? NONE;
    return [0, 1, 2].map((n) => from[n]! + (to[n]! - from[n]!) * s) as [number, number, number];
}

/** Huesos que mueve algún gesto, del tronco a las manos: el padre se gira antes que el hijo. */
export const REST_JOINTS = [
    'spine',
    'chest',
    'neck',
    'head',
    'clavicleL',
    'clavicleR',
    'upperArmL',
    'upperArmR',
    'foreArmL',
    'foreArmR',
    'handL',
    'handR',
] as const;

interface Bone {
    name: string;
    node: TransformNode;
    /** Lo último que puso el gesto y lo que traía el clip: si el clip no escribe, no se acumula. */
    applied: Quaternion | null;
    animated: Quaternion;
}

/** Lleva los gestos de un personaje: cuándo toca uno, cuál y cuánto pesa. */
export class RestGestures {
    private readonly bones: Bone[] = [];
    private readonly inverse = Matrix.Identity();
    private readonly axis = new Vector3();
    private readonly world = new Vector3();
    private readonly spin = Quaternion.Identity();
    private current: RestGesture | null = null;
    private t = 0;
    private weight = 1;
    private wait = REST_EVERY * 0.6;
    private last = -1;

    constructor(
        private readonly root: TransformNode,
        joints: ReadonlyMap<string, Node>,
        private readonly random: () => number = Math.random,
    ) {
        for (const name of REST_JOINTS) {
            const node = joints.get(name);
            if (node instanceof TransformNode && node.rotationQuaternion)
                this.bones.push({ name, node, applied: null, animated: node.rotationQuaternion.clone() });
        }
    }

    get ok(): boolean {
        return this.bones.length === REST_JOINTS.length;
    }
    get playing(): string | null {
        return this.current?.id ?? null;
    }

    /** Empieza un gesto ya (por id). */
    start(id: string): boolean {
        const i = REST_GESTURES.findIndex((g) => g.id === id);
        const g = id === WAVE.id ? WAVE : REST_GESTURES[i];
        if (!g) return false;
        if (i >= 0) this.last = i;
        this.current = g;
        this.t = 0;
        this.weight = 1;
        return true;
    }

    /** `resting`: quieto, sin otro clip por encima. Si deja de estarlo, el gesto se apaga enseguida. */
    update(dt: number, resting: boolean): void {
        if (!this.current) {
            if (!resting) this.wait = Math.max(this.wait, REST_EVERY * 0.6);
            else if ((this.wait -= dt) <= 0) {
                // Nunca el mismo dos veces seguidas.
                const step = 1 + Math.floor(this.random() * (REST_GESTURES.length - 1));
                this.start(REST_GESTURES[(Math.max(0, this.last) + step) % REST_GESTURES.length]!.id);
            }
            return;
        }
        this.t += dt;
        if (!resting) this.weight -= dt / FADE_SECONDS;
        if (this.t >= this.current.seconds || this.weight <= 0) {
            this.current = null;
            this.wait = REST_EVERY + this.random() * 4;
        }
    }

    /** Tras las animaciones de cada fotograma: suma el giro del gesto a lo que puso el clip. */
    apply(): void {
        const g = this.current;
        if (!g) {
            for (const b of this.bones) {
                if (b.applied?.equalsWithEpsilon(b.node.rotationQuaternion!)) b.node.rotationQuaternion!.copyFrom(b.animated);
                b.applied = null;
            }
            return;
        }
        const rootWorld = this.root.computeWorldMatrix(true);
        const rootSide = Math.sign(rootWorld.determinant());
        for (const b of this.bones) {
            const q = b.node.rotationQuaternion!;
            if (!b.applied?.equalsWithEpsilon(q)) b.animated.copyFrom(q);
            const [x, y, z] = restTurn(g, b.name, this.t);
            const deg = Math.hypot(x, y, z) * Math.max(0, this.weight);
            const parent = (b.node.parent as TransformNode).computeWorldMatrix(true);
            if (deg < 1e-4) q.copyFrom(b.animated);
            else {
                this.axis.set(x, y, z);
                Vector3.TransformNormalToRef(this.axis, rootWorld, this.world);
                parent.invertToRef(this.inverse);
                Vector3.TransformNormalToRef(this.world, this.inverse, this.axis);
                this.axis.normalize();
                // Entre el personaje y el esqueleto del glTF puede haber un espejo, que invierte el giro.
                const side = rootSide * Math.sign(parent.determinant());
                Quaternion.RotationAxisToRef(this.axis, (side * deg * Math.PI) / 180, this.spin);
                this.spin.multiplyToRef(b.animated, q);
            }
            b.applied = b.applied ? b.applied.copyFrom(q) : q.clone();
            b.node.computeWorldMatrix(true);
        }
    }
}
