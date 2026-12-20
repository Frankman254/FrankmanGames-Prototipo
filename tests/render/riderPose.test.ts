import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { NullEngine, Quaternion, Scene, TransformNode, Vector3, type Node } from '@babylonjs/core';
import { RiderPose } from '../../src/render/characters/riderPose';
import { RiderSeat, mountSeatFit, SEAT_SINK } from '../../src/render/riderSeat';

/** Los dos muslos tienen el mismo largo pero ejes de reposo distintos, como los GLB importados. */
function rider() {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const root = new TransformNode('root', scene);
    root.position.set(3, 1, -2);
    root.rotation.y = Math.PI * 0.37;
    root.scaling.set(1.07, 0.94, 0.94);
    const hips = new TransformNode('hips', scene);
    hips.parent = root;
    hips.position.y = 0.9;
    const joints = new Map<string, Node>([['hips', hips]]);
    for (const [suffix, side] of [['L', -1], ['R', 1]] as const) {
        const thigh = new TransformNode(`thigh${suffix}`, scene);
        thigh.parent = hips;
        thigh.position.z = side * 0.09;
        thigh.rotationQuaternion = Quaternion.RotationYawPitchRoll(side * 0.8, side * 0.24, side * 0.32);
        const shin = new TransformNode(`shin${suffix}`, scene);
        shin.parent = thigh;
        const inverse = thigh.rotationQuaternion.conjugate();
        shin.position = new Vector3(0, -0.43, 0).rotateByQuaternionToRef(inverse, new Vector3());
        shin.rotationQuaternion = Quaternion.RotationYawPitchRoll(side * 0.16, 0.2, -side * 0.1);
        const foot = new TransformNode(`foot${suffix}`, scene);
        foot.parent = shin;
        foot.position = new Vector3(0, -0.42, 0).rotateByQuaternionToRef(shin.rotationQuaternion.conjugate(), new Vector3());
        foot.rotationQuaternion = Quaternion.RotationYawPitchRoll(0.15, side * 0.09, 0.3);
        const ball = new TransformNode(`ball${suffix}`, scene);
        ball.parent = foot;
        ball.position = new Vector3(0.17, -0.04, 0).rotateByQuaternionToRef(foot.rotationQuaternion.conjugate(), new Vector3());
        for (const n of [thigh, shin, foot, ball]) joints.set(n.name, n);
    }
    function coordinates(name: string): Vector3 {
        const joint = joints.get(name) as TransformNode;
        joint.computeWorldMatrix(true);
        const inv = root.computeWorldMatrix(true).clone().invert();
        return Vector3.TransformCoordinates(joint.getAbsolutePosition(), inv);
    }
    return { engine, scene, root, joints, coordinates, pose: new RiderPose(root, joints) };
}

describe('Pose del jinete', () => {
    it('abre las piernas en ambos lados independientemente del eje local del hueso', () => {
        const r = rider();
        try {
            r.pose.apply('montura_caballo', false);
            for (const [suffix, side] of [['L', -1], ['R', 1]] as const) {
                const thigh = r.coordinates(`thigh${suffix}`);
                const knee = r.coordinates(`shin${suffix}`);
                const ankle = r.coordinates(`foot${suffix}`);
                const toe = r.coordinates(`ball${suffix}`);
                expect(side * knee.z).toBeGreaterThan(side * thigh.z + 0.15);
                expect(side * ankle.z).toBeGreaterThan(0.19);
                expect(knee.x).toBeGreaterThan(thigh.x + 0.15);
                expect(ankle.y).toBeLessThan(knee.y - 0.2);
                expect(toe.x).toBeGreaterThan(ankle.x);
            }
        } finally { r.engine.dispose(); }
    });
    it('abre más los muslos para una montura ancha y no acumula giros', () => {
        const r = rider();
        try {
            r.pose.apply('montura_caballo', false);
            const narrow = Math.abs(r.coordinates('shinL').z);
            r.pose.apply('aguila_arpia', false);
            const wide = r.coordinates('shinL');
            expect(Math.abs(wide.z)).toBeGreaterThan(narrow + 0.06);
            for (let i = 0; i < 10; i++) r.pose.apply('aguila_arpia', false);
            expect(Vector3.Distance(wide, r.coordinates('shinL'))).toBeLessThan(1e-5);
            r.pose.clear();
            expect(Math.abs(r.coordinates('shinL').z)).toBeLessThan(0.18);
        } finally { r.engine.dispose(); }
    });
});

interface GlbNode {
    name: string;
    children?: number[];
    translation?: [number, number, number];
    rotation?: [number, number, number, number];
    scale?: [number, number, number];
}

const mountModels = ['montura_mula', 'montura_tapir', 'montura_caballo', 'aguila_arpia', 'diostede', 'crestalba', 'falcopama', 'falcopama_v2', 'falcopama_v3'];

// Reproduce la conversión de coordenadas del cargador GLTF de Babylon y la rotación de inner del jugador.
function realRig(name: string) {
    const file = readFileSync(`assets/models/heroes_vroid/${name}.glb`);
    const glb = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString()) as {
        nodes: GlbNode[];
        scenes: Array<{ nodes: number[] }>;
        scene: number;
        skins: Array<{ joints: number[] }>;
    };
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const root = new TransformNode('player', scene);
    const inner = new TransformNode('inner', scene);
    inner.parent = root;
    inner.rotation.y = Math.PI / 2;
    inner.scaling.set(1.07, 0.94, 1.07);
    const handedness = new TransformNode('__root__', scene);
    handedness.parent = inner;
    handedness.rotationQuaternion = new Quaternion(0, 1, 0, 0);
    handedness.scaling.set(1, 1, -1);
    const nodes = glb.nodes.map((n) => {
        const tn = new TransformNode(n.name, scene);
        tn.position.set(...(n.translation ?? [0, 0, 0]));
        tn.rotationQuaternion = new Quaternion(...(n.rotation ?? [0, 0, 0, 1]));
        tn.scaling.set(...(n.scale ?? [1, 1, 1]));
        return tn;
    });
    for (const [index, node] of glb.nodes.entries())
        for (const child of node.children ?? []) nodes[child]!.parent = nodes[index]!;
    for (const index of glb.scenes[glb.scene]!.nodes) nodes[index]!.parent = handedness;
    const joints = new Map<string, Node>(glb.skins[0]!.joints.map(i => [glb.nodes[i]!.name, nodes[i]!]));
    const pose = new RiderPose(root, joints);
    const hips = joints.get('hips') as TransformNode;
    function local(name: string): Vector3 {
        const joint = joints.get(name) as TransformNode;
        joint.computeWorldMatrix(true);
        return Vector3.TransformCoordinates(joint.getAbsolutePosition(), root.computeWorldMatrix(true).clone().invert());
    }
    return { engine, root, hips, pose, local };
}

describe('Los seis héroes VRoid en las nueve mascoturas', () => {
    for (const name of ['cazador', 'cazador_f', 'centinela', 'centinela_f', 'oraculo', 'oraculo_f']) {
        it(`${name}: las rodillas y los tobillos permanecen a los lados del asiento al girar`, () => {
            const r = realRig(name);
            try {
                for (const [i, model] of mountModels.entries()) {
                    // El clip de reposo/carrera y el giro del jugador no cambian la orientación anatómica.
                    r.root.position.set(30 + i, 2.5, 17);
                    r.root.rotation.y = i * 0.71;
                    r.hips.rotationQuaternion!.copyFrom(r.hips.rotationQuaternion!.multiply(Quaternion.RotationYawPitchRoll(0.03, 0.045, -0.02)));
                    r.pose.apply(model, true);
                    const hip = r.local('hips');
                    const leftThigh = r.local('thighL');
                    const rightThigh = r.local('thighR');
                    const leftKnee = r.local('shinL');
                    const rightKnee = r.local('shinR');
                    const leftFoot = r.local('footL');
                    const rightFoot = r.local('footR');
                    const side = Math.sign(leftThigh.z - hip.z);
                    expect(side * (leftKnee.z - hip.z)).toBeGreaterThan(0.23);
                    expect(-side * (rightKnee.z - hip.z)).toBeGreaterThan(0.23);
                    expect(side * (leftFoot.z - hip.z)).toBeGreaterThan(0.20);
                    expect(-side * (rightFoot.z - hip.z)).toBeGreaterThan(0.20);
                    expect(leftKnee.x).toBeGreaterThan(leftThigh.x + 0.1);
                    expect(rightKnee.x).toBeGreaterThan(rightThigh.x + 0.1);
                    expect(leftFoot.y).toBeLessThan(leftKnee.y - 0.20);
                    expect(rightFoot.y).toBeLessThan(rightKnee.y - 0.20);
                }
            } finally { r.engine.dispose(); }
        });
    }
});


it('el asiento calibrado evita desplazamientos tardíos y se limpia al desmontar', () => {
    const seat = new RiderSeat();
    expect(seat.calibrated('caballo')).toBe(-SEAT_SINK);
    expect(seat.settled).toBe(true);
    seat.reset();
    expect(seat.settled).toBe(false);
    for (const mount of mountModels) expect(mountSeatFit(mount)).toBeDefined();
    expect(mountSeatFit('montura_caballo')!.forward).toBeGreaterThan(0.1);
    expect(mountSeatFit('falcopama_v2')!.height).toBe(0);
    expect(mountSeatFit('desconocida')).toBeUndefined();
});
