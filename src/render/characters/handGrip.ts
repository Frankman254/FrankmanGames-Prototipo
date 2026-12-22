// PERS-PUL-01 (c): aplica la postura de agarre (`gripPose.ts`) a las manos del rig VRoid.
//
// Los ejes salen de la geometría en reposo, no del eje local de cada hueso: la palma se mide con
// la base del índice y la del meñique, y cada falange cierra girando hacia la palma. Así vale
// igual para la mano izquierda que para la derecha. Los dedos se ponen en absoluto (reposo +
// cierre), porque los clips del cuerpo los mueven a su aire; la muñeca se suma a lo que anima el
// clip, que sí la mueve en cada fotograma.
import { Quaternion, TransformNode, Vector3, type Node } from '@babylonjs/core';
import { FINGERS, type Finger, type GripPose } from './gripPose';

const DEG = Math.PI / 180;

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

export class HandGrip {
    private readonly hands = new Map<'L' | 'R', Hand>();
    private poses: { R: GripPose | null; L: GripPose | null } = { R: null, L: null };

    /** Se construye con el esqueleto en reposo (recién instanciado, antes del primer clip). */
    constructor(joints: ReadonlyMap<string, Node>) {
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
        return {
            wrist,
            flexAxis: toLocal(wrist, lateral),
            deviateAxis: toLocal(wrist, palm),
            fingers,
            applied: null,
            animated: (wrist.rotationQuaternion ?? Quaternion.Identity()).clone(),
            active: false,
        };
    }

    /** Postura de cada mano; `null` devuelve esa mano a lo que anima el clip. */
    set(poses: { R: GripPose | null; L: GripPose | null }): void {
        this.poses = poses;
    }

    /** Cada fotograma, tras las animaciones. */
    apply(): void {
        for (const [side, hand] of this.hands) {
            const pose = this.poses[side];
            if (!pose) {
                if (hand.active) this.release(hand);
                continue;
            }
            hand.active = true;
            for (const f of FINGERS) {
                const chain = hand.fingers.get(f) ?? [];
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
            Quaternion.RotationAxisToRef(hand.flexAxis, pose.wrist.flex * DEG, tmpQ);
            Quaternion.RotationAxisToRef(hand.deviateAxis, pose.wrist.deviate * DEG, tmpQ2);
            hand.animated.multiplyToRef(tmpQ, wq);
            wq.multiplyToRef(tmpQ2, wq);
            hand.applied = (hand.applied ?? new Quaternion()).copyFrom(wq);
        }
    }

    private release(hand: Hand): void {
        hand.active = false;
        if (hand.applied && hand.wrist.rotationQuaternion?.equalsWithEpsilon(hand.applied, 1e-7))
            hand.wrist.rotationQuaternion.copyFrom(hand.animated);
        hand.applied = null;
        for (const chain of hand.fingers.values()) for (const ph of chain) ph.node.rotationQuaternion?.copyFrom(ph.rest);
    }
}
