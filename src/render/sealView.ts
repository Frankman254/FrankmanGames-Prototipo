// Protección de los jefes (`src/sim/bossSeal.ts`) en el mundo: la burbuja del jefe que no recibe daño y
// los objetos que la abren (fogón, campana, bombillo y farol), generados aquí. El que toca usar ahora
// lleva halo dorado; al servir, se enciende (o se apaga, el bombillo) y suelta chispas.
import {
    Color3,
    FresnelParameters,
    Mesh,
    MeshBuilder,
    StandardMaterial,
    TransformNode,
    Vector3,
    type Scene,
} from '@babylonjs/core';
import type { SealObject, SealProp } from '../sim/bossSeal';
import type { World } from '../sim/world';
import type { HeightField } from '../world/terrain';
import { BurstPool, glowMaterial } from './fx/particles';
import { disposeWithHalo, setHalo } from './interactOutline';

type Rgb3 = [number, number, number];

interface Prop {
    root: TransformNode;
    /** Lo que se mueve: la campana al sonar, la llama al arder. */
    moving: TransformNode;
    /** Lo que alumbra encendido. */
    light: StandardMaterial;
    rgb: Rgb3;
    flames: Mesh[];
    halo: Mesh[];
    lit: boolean;
    next: boolean | null;
    /** Segundos desde que sirvió. */
    since: number;
}

interface Shell {
    mesh: Mesh;
    mat: StandardMaterial;
    /** 1 = protegido del todo; baja al abrirse. */
    strength: number;
    sealed: boolean;
}

const FIRE: Rgb3 = [1, 0.55, 0.16];
const GOLD: Rgb3 = [1, 0.8, 0.3];
const BULBS: readonly Rgb3[] = [
    [1, 0.25, 0.22],
    [0.3, 0.9, 0.4],
    [0.3, 0.6, 1],
    [1, 0.8, 0.25],
];
const SHELL: Rgb3 = [0.55, 0.85, 1];

export class SealView {
    private readonly props = new Map<string, Prop>();
    private readonly shells = new Map<number, Shell>();
    private readonly sparks: BurstPool;
    private time = 0;
    private made = 0;

    constructor(
        private readonly scene: Scene,
        private readonly ground: HeightField,
    ) {
        this.sparks = new BurstPool(scene, 4, 60);
    }

    sync(world: World, alpha: number, frameSeconds: number): void {
        this.time += frameSeconds;
        const props = new Set<string>();
        const shells = new Set<number>();
        for (const v of world.sealViews()) {
            const boss = world.enemies.get(v.enemyId);
            if (!boss) continue;
            shells.add(boss.id);
            const x = boss.prevPos.x + (boss.pos.x - boss.prevPos.x) * alpha;
            const y = boss.prevPos.y + (boss.pos.y - boss.prevPos.y) * alpha;
            this.shell(boss.id, boss.radius, x, y, v.sealed, frameSeconds);
            v.objects.forEach((o, k) => {
                // El sitio va en la clave: al volver a cerrarse salen otros nuevos.
                const key = `${boss.id}:${o.kind}:${o.pos.x.toFixed(2)}:${o.pos.y.toFixed(2)}`;
                props.add(key);
                this.prop(key, o, k, frameSeconds);
            });
        }
        for (const [key, p] of this.props)
            if (!props.has(key)) {
                disposeWithHalo(p.root);
                this.props.delete(key);
            }
        for (const [id, s] of this.shells)
            if (!shells.has(id)) {
                s.mesh.dispose(false, true);
                this.shells.delete(id);
            }
    }

    reset(): void {
        for (const p of this.props.values()) disposeWithHalo(p.root);
        for (const s of this.shells.values()) s.mesh.dispose(false, true);
        this.props.clear();
        this.shells.clear();
    }

    private shell(id: number, radius: number, x: number, y: number, sealed: boolean, dt: number): void {
        let s = this.shells.get(id);
        const size = Math.max(1.5, radius * 2);
        if (!s) {
            const mat = glowMaterial(this.scene, `sello${id}`, SHELL, 1);
            // Solo se ve el borde: al jefe hay que poder leerle los golpes.
            const rim = new FresnelParameters();
            rim.leftColor = new Color3(...SHELL);
            rim.rightColor = new Color3(0.02, 0.05, 0.08);
            rim.bias = 0.05;
            rim.power = 3.5;
            mat.emissiveFresnelParameters = rim;
            mat.backFaceCulling = true;
            const mesh = MeshBuilder.CreateSphere(`selloBurbuja${id}`, { diameter: 2, segments: 24 }, this.scene);
            mesh.material = mat;
            mesh.isPickable = false;
            s = { mesh, mat, strength: 0, sealed };
            this.shells.set(id, s);
        }
        const at = new Vector3(x, this.ground.sample(x, y) + size * 0.75, y);
        if (s.sealed !== sealed) {
            s.sealed = sealed;
            this.sparks.burst(at, {
                count: sealed ? 24 : 60,
                color: SHELL,
                core: [1, 1, 1],
                radius: size * 0.8,
                speed: sealed ? [0.3, 1] : [2, 5],
                size: [0.08, 0.2],
                life: [0.4, 0.9],
                gravity: sealed ? 0.5 : -3,
            });
        }
        s.strength += ((sealed ? 1 : 0) - s.strength) * Math.min(1, dt * 6);
        s.mesh.position.copyFrom(at);
        const breath = 1 + Math.sin(this.time * 2.4) * 0.02 + (sealed ? 0 : (1 - s.strength) * 0.5);
        s.mesh.scaling.set(size * breath, size * 1.15 * breath, size * breath);
        s.mat.alpha = s.strength * (0.6 + Math.sin(this.time * 2.4) * 0.1);
        s.mesh.setEnabled(s.strength > 0.02);
    }

    private prop(key: string, o: SealObject, k: number, dt: number): void {
        let p = this.props.get(key);
        if (!p) {
            p = this.build(o.kind, k);
            p.lit = o.lit;
            p.root.position.set(o.pos.x, this.ground.sample(o.pos.x, o.pos.y), o.pos.y);
            this.props.set(key, p);
        }
        if (p.next !== o.next) {
            p.next = o.next;
            for (const m of p.halo) setHalo(m, o.next);
        }
        if (o.lit && !p.lit) {
            p.lit = true;
            p.since = 0;
            this.sparks.burst(p.root.position.add(new Vector3(0, 1.2, 0)), {
                count: 40,
                color: p.rgb,
                core: [1, 1, 0.9],
                radius: 0.3,
                speed: [1, 3],
                size: [0.06, 0.16],
                life: [0.4, 0.9],
                gravity: -1,
            });
        }
        p.since += dt;
        // El fogón arde siempre; el bombillo luce cuando toca apagarlo; el farol, ya encendido.
        const on =
            o.kind === 'fogon'
                ? 1
                : o.kind === 'bombillo'
                  ? o.next
                      ? 1
                      : 0
                  : o.kind === 'farol'
                    ? o.lit
                        ? 1
                        : 0
                    : 0;
        const flicker = 0.85 + Math.sin(this.time * 9 + k * 2) * 0.1 + Math.sin(this.time * 23 + k) * 0.05;
        const glow =
            o.kind === 'campana' ? (p.lit ? Math.max(0, 0.6 - p.since * 0.4) : 0.12) : 0.12 + on * 0.85 * flicker;
        p.light.emissiveColor.set(p.rgb[0] * glow, p.rgb[1] * glow, p.rgb[2] * glow);
        if (o.kind === 'campana')
            p.moving.rotation.z = p.lit
                ? Math.sin(p.since * 9) * 0.7 * Math.exp(-p.since * 0.8)
                : Math.sin(this.time * 1.3 + k) * 0.03;
        p.flames.forEach((f, i) => {
            const s = 1 + Math.sin(this.time * (8 + i * 3) + k + i) * 0.14;
            f.scaling.set(1, s * (p.lit ? 1.5 : 1), 1);
        });
    }

    private build(kind: SealProp, k: number): Prop {
        const s = this.scene;
        const id = `sello${kind}${this.made++}`;
        const root = new TransformNode(id, s);
        const moving = new TransformNode(`${id}m`, s);
        moving.parent = root;
        const mat = (rgb: Rgb3, shine = 0.08): StandardMaterial => {
            const m = new StandardMaterial(`${id}mat`, s);
            m.diffuseColor = new Color3(...rgb);
            m.specularColor = new Color3(shine, shine, shine);
            return m;
        };
        const halo: Mesh[] = [];
        const flames: Mesh[] = [];
        const add = (m: Mesh, material: StandardMaterial, x: number, y: number, z: number, parent = root): Mesh => {
            m.parent = parent;
            m.material = material;
            m.position.set(x, y, z);
            m.isPickable = false;
            if (!material.disableLighting) halo.push(m);
            return m;
        };
        const rod = (h: number, bottom: number, top = bottom): Mesh =>
            MeshBuilder.CreateCylinder(
                id,
                { height: h, diameterBottom: bottom, diameterTop: top, tessellation: 12 },
                s,
            );
        const wood = mat([0.36, 0.22, 0.12]);
        let light: StandardMaterial;
        let rgb: Rgb3;

        if (kind === 'fogon') {
            // Fogón de tres piedras del campo, con su anillo de guijarros y la leña cruzada.
            const stone = mat([0.42, 0.39, 0.37]);
            rgb = FIRE;
            light = mat([0.2, 0.08, 0.04]);
            for (let i = 0; i < 9; i++) {
                const a = (i / 9) * Math.PI * 2;
                const big = i % 3 === 0;
                const rock = add(
                    MeshBuilder.CreateIcoSphere(id, { radius: big ? 0.26 : 0.17, subdivisions: 2 }, s),
                    stone,
                    Math.cos(a) * 0.62,
                    big ? 0.16 : 0.08,
                    Math.sin(a) * 0.62,
                );
                rock.scaling.set(1, big ? 1.1 : 0.75, 0.85);
                rock.rotation.y = a * 1.7;
            }
            for (let i = 0; i < 4; i++) {
                const log = add(rod(0.95, 0.14, 0.11), i % 2 ? light : wood, 0, 0.16 + i * 0.05, 0);
                log.rotation.set(Math.PI / 2 - 0.12, (i / 4) * Math.PI, 0);
            }
            const layers: [number, number, Rgb3, number][] = [
                [0.62, 1.25, FIRE, 0.5],
                [0.4, 0.95, [1, 0.75, 0.3], 0.65],
                [0.2, 0.6, [1, 0.95, 0.7], 0.8],
            ];
            for (const [d, h, color, a] of layers) {
                const flame = MeshBuilder.CreateLathe(
                    id,
                    {
                        shape: [0, 0.12, 0.3, 0.5, 0.72, 0.88, 1].map(
                            (t) => new Vector3((d / 2) * Math.sin(Math.PI * Math.pow(t, 0.6)) + 0.001, t * h, 0),
                        ),
                        tessellation: 14,
                    },
                    s,
                );
                flames.push(add(flame, glowMaterial(s, id, color, a), 0, 0.12, 0, moving));
            }
        } else if (kind === 'campana') {
            const bronze = mat([0.78, 0.55, 0.2], 0.7);
            rgb = GOLD;
            light = bronze;
            for (const x of [-0.62, 0.62]) {
                add(rod(1.9, 0.15, 0.12), wood, x, 0.95, 0);
                const foot = add(rod(0.8, 0.13), wood, x, 0.07, 0);
                foot.rotation.x = Math.PI / 2;
            }
            const beam = add(rod(1.65, 0.15), wood, 0, 1.85, 0);
            beam.rotation.z = Math.PI / 2;
            moving.position.y = 1.78;
            const shape = [
                [0.02, 0],
                [0.13, -0.02],
                [0.2, -0.12],
                [0.24, -0.35],
                [0.3, -0.56],
                [0.42, -0.72],
                [0.44, -0.79],
                [0.38, -0.79],
                [0.26, -0.56],
                [0.18, -0.2],
            ].map(([r, y]) => new Vector3(r!, y!, 0));
            add(
                MeshBuilder.CreateLathe(id, { shape, tessellation: 28, sideOrientation: Mesh.DOUBLESIDE }, s),
                bronze,
                0,
                0,
                0,
                moving,
            );
            add(MeshBuilder.CreateSphere(id, { diameter: 0.17, segments: 10 }, s), bronze, 0, -0.8, 0, moving);
            // Lazo rojo en el travesaño.
            const ribbon = mat([0.72, 0.1, 0.12]);
            for (const side of [-1, 1]) {
                const loop = add(
                    MeshBuilder.CreateTorus(id, { diameter: 0.2, thickness: 0.06, tessellation: 18 }, s),
                    ribbon,
                    side * 0.11,
                    1.95,
                    0.05,
                );
                loop.rotation.set(Math.PI / 2, 0, side * 0.5);
            }
        } else if (kind === 'bombillo') {
            rgb = BULBS[k % BULBS.length]!;
            light = mat([rgb[0] * 0.45, rgb[1] * 0.45, rgb[2] * 0.45], 0.8);
            const base = mat([0.2, 0.34, 0.2], 0.3);
            add(rod(0.16, 0.62, 0.5), base, 0, 0.08, 0);
            add(rod(0.34, 0.36, 0.34), base, 0, 0.32, 0);
            // Bombillo de luces de Navidad, en punta.
            const shape = [0, 0.08, 0.2, 0.36, 0.52, 0.7, 0.86, 0.96, 1].map(
                (t) =>
                    new Vector3(
                        0.4 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.82)), 0.8) + 0.001,
                        t * 1.15,
                        0,
                    ),
            );
            add(MeshBuilder.CreateLathe(id, { shape, tessellation: 24 }, s), light, 0, 0.48, 0, moving);
        } else {
            rgb = [1, 0.72, 0.3];
            light = mat([0.75, 0.42, 0.24]);
            add(rod(0.12, 0.6, 0.5), wood, 0, 0.06, 0);
            add(rod(1.0, 0.11, 0.09), wood, 0, 0.55, 0);
            // Farol de papel: cuerpo de seis caras con sus varillas y dos tapas.
            const body = MeshBuilder.CreateCylinder(
                id,
                { height: 0.62, diameterBottom: 0.46, diameterTop: 0.66, tessellation: 6 },
                s,
            );
            body.convertToFlatShadedMesh();
            add(body, light, 0, 1.38, 0, moving);
            for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2;
                const rib = add(rod(0.64, 0.035), wood, Math.cos(a) * 0.28, 1.38, Math.sin(a) * 0.28, moving);
                rib.rotation.set(Math.sin(a) * 0.155, 0, -Math.cos(a) * 0.155);
            }
            add(rod(0.05, 0.54), wood, 0, 1.06, 0, moving);
            add(rod(0.22, 0.74, 0.12), wood, 0, 1.8, 0, moving);
        }
        return { root, moving, light, rgb, flames, halo, lit: false, next: null, since: 0 };
    }
}
