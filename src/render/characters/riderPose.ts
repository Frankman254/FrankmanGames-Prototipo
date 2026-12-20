import { Matrix, Quaternion, TransformNode, Vector3, type Node } from '@babylonjs/core';

interface LegPose {
    /** Dirección del muslo y la tibia en el espacio del jugador (+X delante, +Y arriba). */
    thigh: readonly [number, number, number];
    shin: readonly [number, number, number];
}

// El ancho del lomo se midió en Blender con idle_ground/Reposo y la escala de cada modelo.
// En aves, la rodilla sube y abre más para dejar sitio al plumaje y a las alas plegadas.
const NARROW: LegPose = { thigh: [0.64, -0.46, 0.62], shin: [-0.24, -0.97, -0.04] };
const TAPIR: LegPose = { thigh: [0.57, -0.39, 0.72], shin: [-0.22, -0.97, 0.13] };
const BIRD: LegPose = { thigh: [0.53, -0.10, 0.83], shin: [-0.10, -0.89, 0.45] };
const WIDE_BIRD: LegPose = { thigh: [0.46, 0.12, 0.88], shin: [0.12, -0.72, 0.68] };

function legPose(model?: string): LegPose {
    switch (model) {
        case 'montura_tapir': return TAPIR;
        case 'aguila_arpia':
        case 'crestalba': return WIDE_BIRD;
        case 'diostede':
        case 'falcopama':
        case 'falcopama_v2':
        case 'falcopama_v3': return BIRD;
        default: return NARROW;
    }
}

interface Segment {
    joint: TransformNode;
    rest: Quaternion;
    direction: Vector3;
    animated: Quaternion;
    applied: Quaternion | null;
    side: number;
    kind: 'thigh' | 'shin' | 'foot' | 'upperArm' | 'foreArm';
}

/** Pose anatómica independiente del eje local y del roll de los huesos importados. */
export class RiderPose {
    private readonly legs: Segment[] = [];
    private readonly arms: Segment[] = [];
    private readonly inverseParent = Matrix.Identity();
    private readonly target = new Vector3();
    private readonly rotated = new Vector3();
    private readonly delta = Quaternion.Identity();
    private active = false;
    private armsActive = false;

    constructor(private readonly root: TransformNode, joints: ReadonlyMap<string, Node>) {
        const rootInverse = root.computeWorldMatrix(true).clone().invert();
        const hips = joints.get('hips');
        if (!(hips instanceof TransformNode)) return;
        hips.computeWorldMatrix(true);
        const hipZ = Vector3.TransformCoordinates(hips.getAbsolutePosition(), rootInverse).z;
        for (const suffix of ['L', 'R']) {
            const thigh = joints.get(`thigh${suffix}`);
            if (!(thigh instanceof TransformNode)) continue;
            thigh.computeWorldMatrix(true);
            const lateral = Vector3.TransformCoordinates(thigh.getAbsolutePosition(), rootInverse).z - hipZ;
            const side = lateral < 0 ? -1 : 1;
            this.add(this.legs, joints, `thigh${suffix}`, `shin${suffix}`, side, 'thigh');
            this.add(this.legs, joints, `shin${suffix}`, `foot${suffix}`, side, 'shin');
            this.add(this.legs, joints, `foot${suffix}`, `ball${suffix}`, side, 'foot');
            this.add(this.arms, joints, `upperArm${suffix}`, `foreArm${suffix}`, side, 'upperArm');
            this.add(this.arms, joints, `foreArm${suffix}`, `hand${suffix}`, side, 'foreArm');
        }
    }

    private add(segments: Segment[], joints: ReadonlyMap<string, Node>, name: string, childName: string, side: number, kind: Segment['kind']): void {
        const joint = joints.get(name);
        const child = joints.get(childName);
        if (!(joint instanceof TransformNode) || !(child instanceof TransformNode) || !joint.rotationQuaternion || child.parent !== joint) return;
        const rest = joint.rotationQuaternion.clone();
        const direction = child.position.clone();
        if (direction.lengthSquared() < 1e-10) return;
        direction.rotateByQuaternionToRef(rest, direction).normalize();
        segments.push({ joint, rest, direction, animated: rest.clone(), applied: null, side, kind });
    }

    apply(model: string | undefined, relaxedArms: boolean): void {
        const profile = legPose(model);
        const rootWorld = this.root.computeWorldMatrix(true);
        for (const segment of this.legs) {
            const direction = segment.kind === 'thigh' ? profile.thigh : segment.kind === 'shin' ? profile.shin : [1, -0.12, 0.12];
            this.align(segment, direction, rootWorld);
        }
        if (relaxedArms) {
            for (const segment of this.arms) {
                const direction = segment.kind === 'upperArm' ? [0.38, -0.90, 0.15] : [0.92, -0.35, -0.13];
                this.align(segment, direction, rootWorld);
            }
        }
        this.armsActive = relaxedArms;
        this.active = true;
    }

    /** Apunta al hijo en el espacio anatómico del jugador, convertido al espacio real del padre. */
    private align(segment: Segment, direction: readonly number[], rootWorld: Matrix): void {
        const node = segment.joint;
        const rotation = node.rotationQuaternion!;
        if (!segment.applied?.equalsWithEpsilon(rotation)) segment.animated.copyFrom(rotation);
        this.target.set(direction[0]!, direction[1]!, segment.side * direction[2]!);
        Vector3.TransformNormalToRef(this.target, rootWorld, this.rotated);
        node.parent!.computeWorldMatrix(true).invertToRef(this.inverseParent);
        Vector3.TransformNormalToRef(this.rotated, this.inverseParent, this.target).normalize();
        Quaternion.FromUnitVectorsToRef(segment.direction, this.target, this.delta);
        this.delta.multiplyToRef(segment.rest, rotation);
        if (segment.applied) segment.applied.copyFrom(rotation);
        else segment.applied = rotation.clone();
        node.computeWorldMatrix(true);
    }

    clear(): void {
        if (!this.active) return;
        const segments = this.armsActive ? [...this.legs, ...this.arms] : this.legs;
        for (const segment of segments) {
            segment.joint.rotationQuaternion!.copyFrom(segment.animated);
            segment.applied = null;
        }
        this.active = false;
        this.armsActive = false;
    }
}
