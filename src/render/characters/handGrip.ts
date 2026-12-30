// PERS-PUL-01 (c): aplica la postura de agarre (`gripPose.ts`) a las manos del rig VRoid.
//
// Los ejes salen de la geometría en reposo, no del eje local de cada hueso: la palma se mide con
// la base del índice y la del meñique, y cada falange cierra girando hacia la palma. Así vale
// igual para la mano izquierda que para la derecha. Los dedos se ponen en absoluto (reposo +
// cierre), porque los clips del cuerpo los mueven a su aire; la muñeca se suma a lo que anima el
// clip, que sí la mueve en cada fotograma.
import { Matrix, Quaternion, TransformNode, Vector3, type Node } from '@babylonjs/core';
import { FINGERS, GRIP_POSES, type Finger, type GripPose, type HandProfile } from './gripPose';
import { holdBasis, holdModeOf, holdTiltOf, palmToward, type V3 } from './holdPlacement';

const DEG = Math.PI / 180;

/** Dedos medidos por héroe (CDX-MANOS-01): mano → postura → hueso → giro local [x, y, z, w]. */
export type BakedHands = Readonly<
    Record<'L' | 'R', Readonly<Partial<Record<HandProfile, Readonly<Record<string, readonly number[]>>>>>>
>;

interface Phalanx {
    node: TransformNode;
    rest: Quaternion;
    /** Eje de cierre en el espacio local del hueso. */
    curlAxis: Vector3;
    /** Solo en la base del pulgar: eje que lo cruza por delante de la palma. */
    opposeAxis?: Vector3;
}

interface Hand {
    wrist: TransformNode;
    /** Ejes y centro de la palma en el espacio de la muñeca, medidos en reposo (AGARRE-ARMAS-01). */
    axes: { along: Vector3; palm: Vector3; thumb: Vector3; palmCenter: Vector3; unit: number };
    flexAxis: Vector3;
    deviateAxis: Vector3;
    fingers: Map<Finger, Phalanx[]>;
    /** Lo último que puso el agarre en la muñeca y lo que traía el clip antes de eso. */
    applied: Quaternion | null;
    animated: Quaternion;
    active: boolean;
}

const tmpQ = new Quaternion();
const tmpQ2 = new Quaternion();

function worldRot(n: TransformNode): Quaternion {
    n.computeWorldMatrix(true);
    const q = new Quaternion();
    n.getWorldMatrix().decompose(undefined, q, undefined);
    return q;
}

/** Vector del mundo al espacio local del hueso (su rotación de mundo invertida). */
function toLocal(n: TransformNode, v: Vector3): Vector3 {
    const inv = Quaternion.Inverse(worldRot(n));
    const out = Vector3.Zero();
    v.rotateByQuaternionToRef(inv, out);
    return out.normalize();
}

/** Ejes de mundo de la mano al espacio local de la muñeca (con su escala y su espejo). */
function localAxes(wrist: TransformNode, along: Vector3, palm: Vector3, thumb: Vector3, palmCenter: Vector3) {
    wrist.computeWorldMatrix(true);
    const inv = wrist.getWorldMatrix().clone().invert();
    const alongL = Vector3.TransformNormal(along, inv);
    return {
        along: alongL.normalizeToNew(),
        palm: Vector3.TransformNormal(palm, inv).normalize(),
        thumb: Vector3.TransformNormal(thumb, inv).normalize(),
        palmCenter: Vector3.TransformCoordinates(palmCenter, inv),
        unit: alongL.length(),
    };
}

export class HandGrip {
    private readonly hands = new Map<'L' | 'R', Hand>();
    private poses: { R: GripPose | null; L: GripPose | null } = { R: null, L: null };
    private profiles: { R: HandProfile | null; L: HandProfile | null } = { R: null, L: null };
    /** Postura de las manos que no llevan nada (la pone quien sabe qué clip suena). */
    private free: HandProfile | null = null;
    private drawing = false;
    /** Peso (0-1) del giro de muñeca de carrera (`GripPose.run`). */
    private running = 0;

    /** Se construye con el esqueleto en reposo (recién instanciado, antes del primer clip). */
    constructor(
        joints: ReadonlyMap<string, Node>,
        private readonly baked: BakedHands | null = null,
    ) {
        for (const side of ['L', 'R'] as const) {
            const hand = this.buildHand(joints, side);
            if (hand) this.hands.set(side, hand);
        }
    }

    get ok(): boolean {
        return this.hands.size === 2;
    }

    private buildHand(joints: ReadonlyMap<string, Node>, s: 'L' | 'R'): Hand | null {
        const get = (n: string): TransformNode | null => {
            const j = joints.get(n);
            return j instanceof TransformNode ? j : null;
        };
        const wrist = get(`hand${s}`);
        const index = get(`index_01${s}`);
        const pinky = get(`pinky_01${s}`);
        const middle = get(`middle_01${s}`);
        if (!wrist || !index || !pinky || !middle) return null;
        const pos = (n: TransformNode) => (n.computeWorldMatrix(true), n.getAbsolutePosition().clone());
        const w = pos(wrist);
        const along = pos(middle).subtract(w).normalize();
        // Normal de la palma: perpendicular a la mano, hacia donde se cierran los dedos. Con el
        // índice y el meñique a los lados, el producto cambia de signo entre manos; se orienta con
        // la punta del corazón, que en reposo ya cae algo hacia la palma, y si no, hacia abajo
        // (los VRoid reposan en T con la palma al suelo).
        let palm = Vector3.Cross(pos(index).subtract(w), pos(pinky).subtract(w)).normalize();
        const tip = get(`middle_03${s}`);
        const sag = tip ? pos(tip).subtract(pos(middle)) : null;
        const ref = sag && Math.abs(Vector3.Dot(sag.normalize(), palm)) > 0.05 ? sag : new Vector3(0, -1, 0);
        if (Vector3.Dot(palm, ref) < 0) palm = palm.scale(-1);
        const lateral = Vector3.Cross(along, palm).normalize();
        // A lo ancho de la palma, del meñique hacia el índice: por ahí sale la punta del arma.
        const across = pos(index).subtract(pos(pinky));
        const thumb = lateral.scale(Vector3.Dot(across, lateral) >= 0 ? 1 : -1);
        const fingers = new Map<Finger, Phalanx[]>();
        for (const f of FINGERS) {
            const chain: Phalanx[] = [];
            for (let i = 1; i <= 3; i++) {
                const node = get(`${f}_0${i}${s}`);
                if (!node?.rotationQuaternion) break;
                const child = get(i < 3 ? `${f}_0${i + 1}${s}` : `${f}_04_leaf${s}`);
                const dir = child ? pos(child).subtract(pos(node)).normalize() : along;
                // Girar `dir` hacia `palm` es girar alrededor de dir × palm.
                let axis = Vector3.Cross(dir, palm);
                if (axis.lengthSquared() < 1e-6) axis = lateral.clone();
                const ph: Phalanx = { node, rest: node.rotationQuaternion.clone(), curlAxis: toLocal(node, axis.normalize()) };
                // El pulgar cruza la palma girando alrededor de la dirección de la mano.
                // Girar alrededor de `along` lleva `dir` hacia along × dir: se elige el signo que
                // lo mete por el lado de la palma.
                if (f === 'thumb' && i === 1) {
                    const sign = Vector3.Dot(Vector3.Cross(along, dir), palm) >= 0 ? 1 : -1;
                    ph.opposeAxis = toLocal(node, along.scale(sign));
                }
                chain.push(ph);
            }
            fingers.set(f, chain);
        }
        const realPalm = this.measurePalm(fingers.get('middle') ?? [], palm, pos);
        return {
            wrist,
            axes: localAxes(wrist, along, realPalm, thumb, w.add(pos(middle)).scale(0.5)),
            flexAxis: toLocal(wrist, lateral),
            deviateAxis: toLocal(wrist, palm),
            fingers,
            applied: null,
            animated: (wrist.rotationQuaternion ?? Quaternion.Identity()).clone(),
            active: false,
        };
    }

    /**
     * Normal de la palma comprobada: se cierra el corazón 60° con su propio eje de cierre, se mira
     * hacia dónde va la punta y se deja el dedo como estaba. Los dedos ya se cierran bien; lo que
     * fallaba era el signo de la normal para colocar escudo y arco.
     */
    private measurePalm(chain: Phalanx[], palm: Vector3, pos: (n: TransformNode) => Vector3): Vector3 {
        const first = chain[0];
        const tip = chain[chain.length - 1]?.node;
        if (!first || !tip) return palm;
        const before = pos(tip);
        const q = first.node.rotationQuaternion!;
        const saved = q.clone();
        Quaternion.RotationAxisToRef(first.curlAxis, 60 * DEG, tmpQ);
        first.rest.multiplyToRef(tmpQ, q);
        for (const ph of chain) ph.node.computeWorldMatrix(true);
        const after = pos(tip);
        q.copyFrom(saved);
        for (const ph of chain) ph.node.computeWorldMatrix(true);
        const move = after.subtract(before);
        const v = palmToward([palm.x, palm.y, palm.z], [move.x, move.y, move.z]);
        return new Vector3(v[0], v[1], v[2]);
    }

    /** Postura de cada mano; `null` devuelve esa mano a lo que anima el clip. */
    set(
        poses: { R: GripPose | null; L: GripPose | null },
        profiles: { R: HandProfile | null; L: HandProfile | null } = { R: null, L: null },
    ): void {
        this.poses = poses;
        this.profiles = profiles;
    }

    /** ¿Está tirando de la cuerda del arco? Si no, esa mano va libre. */
    setDrawing(on: boolean): void {
        this.drawing = on;
    }

    setRunning(weight: number): void {
        this.running = weight;
    }

    setFree(profile: HandProfile | null): void {
        this.free = profile;
    }

    /** Dedos medidos del héroe para esa postura; `false` si no los trae. */
    private applyBaked(side: 'L' | 'R', hand: Hand, profile: HandProfile | null): boolean {
        const table = profile ? this.baked?.[side]?.[profile] : undefined;
        if (!table) return false;
        for (const [f, chain] of hand.fingers)
            chain.forEach((ph, i) => {
                const q = table[`${f}_0${i + 1}${side}`];
                if (q) ph.node.rotationQuaternion!.copyFromFloats(q[0]!, q[1]!, q[2]!, q[3]!);
            });
        return true;
    }

    /** Cada fotograma, tras las animaciones. */
    apply(): void {
        for (const [side, hand] of this.hands) {
            const pose = this.profiles[side] === 'cuerda' && !this.drawing ? null : this.poses[side];
            if (!pose) {
                if (this.applyBaked(side, hand, this.free)) hand.active = true;
                else if (hand.active) this.release(hand);
                continue;
            }
            hand.active = true;
            const measured = this.applyBaked(side, hand, this.profiles[side]);
            for (const f of FINGERS) {
                const chain = measured ? [] : (hand.fingers.get(f) ?? []);
                chain.forEach((ph, i) => {
                    const q = ph.node.rotationQuaternion!;
                    Quaternion.RotationAxisToRef(ph.curlAxis, (pose.curl[f][i] ?? 0) * DEG, tmpQ);
                    ph.rest.multiplyToRef(tmpQ, q);
                    if (ph.opposeAxis && pose.oppose) {
                        Quaternion.RotationAxisToRef(ph.opposeAxis, pose.oppose * DEG, tmpQ2);
                        q.multiplyToRef(tmpQ2, q);
                    }
                });
            }
            const wq = hand.wrist.rotationQuaternion;
            if (!wq) continue;
            // Si el clip no escribió la muñeca este fotograma, sigue la del clip anterior.
            if (!hand.applied || !wq.equalsWithEpsilon(hand.applied, 1e-7)) hand.animated.copyFrom(wq);
            const flex = pose.wrist.flex + (pose.run?.flex ?? 0) * this.running;
            const deviate = pose.wrist.deviate + (pose.run?.deviate ?? 0) * this.running;
            Quaternion.RotationAxisToRef(hand.flexAxis, flex * DEG, tmpQ);
            Quaternion.RotationAxisToRef(hand.deviateAxis, deviate * DEG, tmpQ2);
            hand.animated.multiplyToRef(tmpQ, wq);
            wq.multiplyToRef(tmpQ2, wq);
            hand.applied = (hand.applied ?? new Quaternion()).copyFrom(wq);
        }
    }

    /**
     * AGARRE-ARMAS-01 (b): transformación local, en el hueso de la muñeca, que cruza el mango del
     * objeto por la palma y lo centra en el hueco del puño de su postura. Se mide con el esqueleto
     * en reposo; `null` si el tipo no se empuña o falta la mano.
     * Con `marked`, el sitio es el del agarre `Grip_<arma>` del modelo y no el de su origen.
     */
    holdMatrix(side: 'L' | 'R', kind: string, marked = false): Matrix | null {
        const hand = this.hands.get(side);
        const mode = holdModeOf(kind);
        if (!hand || !mode) return null;
        const pose = side === 'R' && kind === 'bow' ? null : (GRIP_POSES[kind] ?? null);
        hand.wrist.computeWorldMatrix(true);
        const inv = hand.wrist.getWorldMatrix().clone().invert();
        const v3 = (v: Vector3): V3 => [v.x, v.y, v.z];
        const a = hand.axes;
        const basis = holdBasis(mode, {
            along: v3(a.along),
            palm: v3(a.palm),
            thumb: v3(a.thumb),
            ring: v3(this.ringCenter(hand, pose ?? GRIP_POSES.sword!, inv, a.along)),
            palmCenter: v3(a.palmCenter),
            unit: a.unit,
        }, holdTiltOf(kind), marked);
        const { x, y, z, at } = basis;
        return Matrix.FromValues(x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, at[0], at[1], at[2], 1);
    }

    /**
     * Centro del hueco del puño en el espacio de la muñeca: se cierran los dedos con la postura, se
     * toma por cada dedo (índice a meñique) la media de sus articulaciones y de un punto de la palma
     * tras el nudillo, y se devuelven los dedos como estaban.
     */
    private ringCenter(hand: Hand, pose: GripPose, inv: Matrix, alongL: Vector3): Vector3 {
        const saved: Array<[TransformNode, Quaternion]> = [];
        for (const f of FINGERS) {
            (hand.fingers.get(f) ?? []).forEach((ph, i) => {
                const q = ph.node.rotationQuaternion!;
                saved.push([ph.node, q.clone()]);
                Quaternion.RotationAxisToRef(ph.curlAxis, (pose.curl[f][i] ?? 0) * DEG, tmpQ);
                ph.rest.multiplyToRef(tmpQ, q);
            });
        }
        const along = alongL.normalizeToNew();
        const sum = Vector3.Zero();
        let n = 0;
        for (const f of ['index', 'middle', 'ring', 'pinky'] as const) {
            const chain = hand.fingers.get(f) ?? [];
            if (chain.length === 0) continue;
            const pts = chain.map((ph) => (ph.node.computeWorldMatrix(true), Vector3.TransformCoordinates(ph.node.getAbsolutePosition(), inv)));
            const leaf = chain[chain.length - 1]!.node.getChildren((c) => c instanceof TransformNode, true)[0] as TransformNode | undefined;
            if (leaf) pts.push((leaf.computeWorldMatrix(true), Vector3.TransformCoordinates(leaf.getAbsolutePosition(), inv)));
            const seg = pts.length > 1 ? Vector3.Distance(pts[0]!, pts[1]!) : 0;
            pts.push(pts[0]!.subtract(along.scale(seg)));
            const c = pts.reduce((acc, p) => acc.addInPlace(p), Vector3.Zero()).scaleInPlace(1 / pts.length);
            sum.addInPlace(c);
            n++;
        }
        for (const [node, q] of saved) node.rotationQuaternion!.copyFrom(q);
        for (const chain of hand.fingers.values()) for (const ph of chain) ph.node.computeWorldMatrix(true);
        return n ? sum.scaleInPlace(1 / n) : Vector3.Zero();
    }

    private release(hand: Hand): void {
        hand.active = false;
        if (hand.applied && hand.wrist.rotationQuaternion?.equalsWithEpsilon(hand.applied, 1e-7))
            hand.wrist.rotationQuaternion.copyFrom(hand.animated);
        hand.applied = null;
        for (const chain of hand.fingers.values()) for (const ph of chain) ph.node.rotationQuaternion?.copyFrom(ph.rest);
    }
}
