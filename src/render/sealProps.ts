// Objetos que abren la protección de los jefes, hechos por código. Los que se mueven o se rompen cuelgan de `moving`.
import {
    Color3,
    Mesh,
    MeshBuilder,
    StandardMaterial,
    TransformNode,
    Vector3,
    VertexBuffer,
    type Scene,
} from '@babylonjs/core';
import type { SealObject, SealProp } from '../sim/bossSeal';
import { glowMaterial } from './fx/particles';

export type Rgb3 = [number, number, number];

export interface Prop {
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

/** Cuándo alumbra: siempre, cuando le toca, ya usado, o un destello al recibir el golpe. */
type PropLight = 'siempre' | 'turno' | 'usado' | 'golpe';
/** Qué le pasa al servir. */
type PropUsed = 'nada' | 'suena' | 'tiembla' | 'gira' | 'rompe';

export const SEAL_PROP_STYLE: Record<SealProp, { light: PropLight; used: PropUsed }> = {
    fogon: { light: 'siempre', used: 'nada' },
    campana: { light: 'golpe', used: 'suena' },
    bombillo: { light: 'turno', used: 'nada' },
    farol: { light: 'usado', used: 'nada' },
    cirio: { light: 'usado', used: 'nada' },
    tinaja: { light: 'golpe', used: 'rompe' },
    regalo: { light: 'golpe', used: 'rompe' },
    nasa: { light: 'golpe', used: 'tiembla' },
    roca: { light: 'golpe', used: 'tiembla' },
    fumarola: { light: 'turno', used: 'nada' },
    espejo: { light: 'golpe', used: 'rompe' },
    nido: { light: 'golpe', used: 'tiembla' },
    barril: { light: 'golpe', used: 'rompe' },
    ancla: { light: 'golpe', used: 'tiembla' },
    valvula: { light: 'turno', used: 'gira' },
    poste: { light: 'golpe', used: 'tiembla' },
};

/** Cuánto alumbra ahora, de 0 a 1. */
export function propLight(light: PropLight, o: Pick<SealObject, 'lit' | 'next'>, since: number): number {
    if (light === 'siempre') return 1;
    if (light === 'turno') return o.next ? 1 : 0;
    if (light === 'usado') return o.lit ? 1 : 0;
    return o.lit ? Math.max(0, 0.6 - since * 0.4) : 0;
}

const FIRE: Rgb3 = [1, 0.55, 0.16];
const GOLD: Rgb3 = [1, 0.8, 0.3];
const BULBS: readonly Rgb3[] = [
    [1, 0.25, 0.22],
    [0.3, 0.9, 0.4],
    [0.3, 0.6, 1],
    [1, 0.8, 0.25],
];

export function buildSealProp(s: Scene, kind: SealProp, k: number, id: string): Prop {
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
        MeshBuilder.CreateCylinder(id, { height: h, diameterBottom: bottom, diameterTop: top, tessellation: 12 }, s);
    const box = (w: number, h: number, d: number): Mesh =>
        MeshBuilder.CreateBox(id, { width: w, height: h, depth: d }, s);
    /** Pieza de torno: puntos [radio, altura]. */
    const turned = (material: StandardMaterial, points: [number, number][]): Mesh =>
        add(
            MeshBuilder.CreateLathe(
                id,
                {
                    shape: points.map(([r, y]) => new Vector3(r, y, 0)),
                    tessellation: 28,
                    sideOrientation: Mesh.DOUBLESIDE,
                },
                s,
            ),
            material,
            0,
            0.06,
            0,
            moving,
        );
    const rock = (
        material: StandardMaterial,
        radius: number,
        x: number,
        y: number,
        z: number,
        scale: Rgb3,
        parent = root,
    ): void => {
        const m = add(
            MeshBuilder.CreateIcoSphere(id, { radius, subdivisions: 3, flat: false, updatable: true }, s),
            material,
            x,
            y,
            z,
            parent,
        );
        // Bultos suaves para que no parezca una bola.
        const at = m.getVerticesData(VertexBuffer.PositionKind)!;
        for (let i = 0; i < at.length; i += 3) {
            const [u, v, w] = [at[i]! / radius, at[i + 1]! / radius, at[i + 2]! / radius];
            const bump =
                1 + 0.13 * Math.sin(u * 3.1 + x * 7) * Math.cos(w * 2.7 + 1) + 0.09 * Math.sin(v * 4.3 + w * 3);
            for (let j = 0; j < 3; j++) at[i + j] = at[i + j]! * bump;
        }
        m.updateVerticesData(VertexBuffer.PositionKind, at);
        m.createNormals(false);
        m.scaling.set(...scale);
        m.rotation.y = x * 5 + z * 3;
    };
    /** Llama o vapor en gota. */
    const drop = (d: number, h: number): Mesh =>
        MeshBuilder.CreateLathe(
            id,
            {
                shape: [0, 0.12, 0.3, 0.5, 0.72, 0.88, 1].map(
                    (t) => new Vector3((d / 2) * Math.sin(Math.PI * Math.pow(t, 0.6)) + 0.001, t * h, 0),
                ),
                tessellation: 14,
            },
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
            flames.push(add(drop(d, h), glowMaterial(s, id, color, a), 0, 0.12, 0, moving));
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
                new Vector3(0.4 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.82)), 0.8) + 0.001, t * 1.15, 0),
        );
        add(MeshBuilder.CreateLathe(id, { shape, tessellation: 24 }, s), light, 0, 0.48, 0, moving);
    } else if (kind === 'farol') {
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
    } else if (kind === 'cirio') {
        // Tres velas gordas de altura distinta sobre un plato de hierro, con la cera corrida.
        rgb = FIRE;
        light = mat([0.86, 0.8, 0.64]);
        const iron = mat([0.16, 0.15, 0.16], 0.4);
        add(rod(0.1, 0.7, 0.85), iron, 0, 0.05, 0);
        for (const [x, z, h] of [
            [0, 0.1, 1.05],
            [-0.22, -0.12, 0.72],
            [0.22, -0.12, 0.5],
        ] as const) {
            add(rod(h, 0.24, 0.2), light, x, 0.1 + h / 2, z);
            add(rod(0.06, 0.32, 0.24), light, x, 0.13, z);
            add(rod(0.08, 0.02), iron, x, 0.14 + h, z);
            flames.push(add(drop(0.13, 0.34), glowMaterial(s, id, FIRE, 0.75), x, 0.13 + h, z, moving));
        }
    } else if (kind === 'tinaja') {
        // Tinaja de barro panzona, con dos asas y el agua a ras de boca.
        const clay = mat([0.62, 0.32, 0.18]);
        rgb = [0.3, 0.65, 0.95];
        light = mat([0.16, 0.36, 0.5], 0.8);
        add(rod(0.08, 0.95, 0.8), mat([0.34, 0.26, 0.2]), 0, 0.04, 0);
        turned(clay, [
            [0.24, 0],
            [0.46, 0.25],
            [0.54, 0.55],
            [0.44, 0.88],
            [0.24, 1.04],
            [0.3, 1.16],
            [0.25, 1.17],
            [0.2, 1.04],
        ]);
        add(rod(0.03, 0.44), light, 0, 1.08, 0, moving);
        for (const side of [-1, 1]) {
            const ear = add(
                MeshBuilder.CreateTorus(id, { diameter: 0.3, thickness: 0.07, tessellation: 18 }, s),
                clay,
                side * 0.42,
                0.88,
                0,
                moving,
            );
            ear.rotation.x = Math.PI / 2;
        }
    } else if (kind === 'regalo') {
        // Caja envuelta con cinta cruzada y lazo.
        const paper = BULBS[k % BULBS.length]!;
        const ribbon = mat([0.95, 0.85, 0.5], 0.4);
        rgb = GOLD;
        light = mat([paper[0] * 0.75, paper[1] * 0.6, paper[2] * 0.7]);
        add(box(0.85, 0.62, 0.85), light, 0, 0.31, 0, moving);
        add(box(0.93, 0.16, 0.93), light, 0, 0.68, 0, moving);
        add(box(0.18, 0.79, 0.95), ribbon, 0, 0.395, 0, moving);
        add(box(0.95, 0.79, 0.18), ribbon, 0, 0.395, 0, moving);
        for (const side of [-1, 1]) {
            const loop = add(
                MeshBuilder.CreateTorus(id, { diameter: 0.32, thickness: 0.09, tessellation: 18 }, s),
                ribbon,
                side * 0.17,
                0.9,
                0,
                moving,
            );
            loop.rotation.set(Math.PI / 2, 0, side * 0.6);
        }
    } else if (kind === 'nasa') {
        // Nasa de cangrejero: barril de varas acostado, con la boca abierta.
        rgb = GOLD;
        light = mat([0.55, 0.4, 0.2]);
        moving.position.y = 0.5;
        for (let i = 0; i < 5; i++) {
            const hoop = add(
                MeshBuilder.CreateTorus(
                    id,
                    { diameter: i === 2 ? 1 : i % 4 ? 0.95 : 0.78, thickness: 0.07, tessellation: 22 },
                    s,
                ),
                wood,
                (i - 2) * 0.34,
                0,
                0,
                moving,
            );
            hoop.rotation.z = Math.PI / 2;
        }
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            const slat = add(rod(1.45, 0.05), light, 0, Math.sin(a) * 0.46, Math.cos(a) * 0.46, moving);
            slat.rotation.z = Math.PI / 2;
        }
    } else if (kind === 'roca') {
        // Peñasco con dos piedras al pie y musgo encima.
        rgb = GOLD;
        light = mat([0.4, 0.4, 0.38]);
        rock(light, 0.72, 0, 0.6, 0, [1, 1.25, 0.9], moving);
        rock(light, 0.36, 0.62, 0.2, 0.25, [1, 0.8, 1]);
        rock(light, 0.28, -0.6, 0.16, 0.3, [1.1, 0.8, 1]);
        rock(mat([0.17, 0.24, 0.12]), 0.44, -0.06, 1.24, 0.05, [1.15, 0.5, 0.95], moving);
    } else if (kind === 'fumarola') {
        // Boca de volcán pequeña: anillo de piedra quemada y vapor caliente.
        rgb = FIRE;
        light = mat([0.3, 0.12, 0.06]);
        const burnt = mat([0.2, 0.16, 0.15]);
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            rock(burnt, 0.24, Math.cos(a) * 0.52, 0.12 + (i % 2) * 0.05, Math.sin(a) * 0.52, [1, 1.1, 0.9]);
        }
        add(rod(0.12, 0.9), light, 0, 0.1, 0);
        flames.push(add(drop(0.6, 1.7), glowMaterial(s, id, [1, 0.5, 0.2], 0.35), 0, 0.12, 0, moving));
        flames.push(add(drop(0.32, 1.1), glowMaterial(s, id, [1, 0.8, 0.45], 0.55), 0, 0.12, 0, moving));
    } else if (kind === 'espejo') {
        // Espejo de pie, ovalado, con marco dorado y patas cruzadas.
        rgb = [0.75, 0.9, 1];
        light = mat([0.55, 0.68, 0.8], 1);
        const gilt = mat([0.75, 0.55, 0.22], 0.7);
        for (const side of [-1, 1]) {
            const leg = add(rod(0.95, 0.09), wood, side * 0.3, 0.38, 0);
            leg.rotation.z = side * 0.42;
            const foot = add(rod(0.7, 0.09), wood, side * 0.46, 0.05, 0);
            foot.rotation.x = Math.PI / 2;
        }
        const frame = add(
            MeshBuilder.CreateTorus(id, { diameter: 0.92, thickness: 0.11, tessellation: 36 }, s),
            gilt,
            0,
            1.25,
            0,
        );
        frame.rotation.x = Math.PI / 2;
        frame.scaling.z = 1.45;
        const glass = add(rod(0.05, 0.86), light, 0, 1.25, 0, moving);
        glass.rotation.x = Math.PI / 2;
        glass.scaling.z = 1.45;
    } else if (kind === 'nido') {
        // Nido grande de ramas sobre un tocón, con dos huevos.
        rgb = GOLD;
        light = mat([0.86, 0.82, 0.7]);
        add(rod(0.85, 0.62, 0.48), wood, 0, 0.42, 0);
        const twig = mat([0.45, 0.33, 0.18]);
        for (let i = 0; i < 3; i++) {
            const ring = add(
                MeshBuilder.CreateTorus(id, { diameter: 0.72 + i * 0.12, thickness: 0.17, tessellation: 20 }, s),
                twig,
                0,
                0.88 + i * 0.1,
                0,
                moving,
            );
            ring.rotation.y = i;
        }
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            const stick = add(
                rod(0.72, 0.045, 0.02),
                i % 2 ? twig : wood,
                Math.cos(a) * 0.46,
                1.02,
                Math.sin(a) * 0.46,
                moving,
            );
            stick.rotation.set(1.25, -a + (i % 3) * 0.3, 0);
        }
        for (const x of [-0.13, 0.13]) {
            const egg = add(
                MeshBuilder.CreateSphere(id, { diameter: 0.26, segments: 12 }, s),
                light,
                x,
                1.1,
                x * 0.4,
                moving,
            );
            egg.scaling.y = 1.3;
        }
    } else if (kind === 'barril') {
        // Barril de pólvora con aros de hierro y mecha.
        rgb = FIRE;
        light = mat([0.62, 0.12, 0.08]);
        turned(mat([0.45, 0.27, 0.13]), [
            [0.01, 0],
            [0.34, 0],
            [0.43, 0.3],
            [0.45, 0.52],
            [0.43, 0.74],
            [0.34, 1.04],
            [0.01, 1.04],
        ]);
        const iron = mat([0.2, 0.2, 0.22], 0.5);
        for (const [y, d] of [
            [0.16, 0.8],
            [0.88, 0.8],
        ] as const)
            add(
                MeshBuilder.CreateTorus(id, { diameter: d, thickness: 0.07, tessellation: 24 }, s),
                iron,
                0,
                y,
                0,
                moving,
            );
        add(rod(0.2, 0.915), light, 0, 0.52, 0, moving);
        const fuse = add(rod(0.3, 0.04), mat([0.8, 0.75, 0.6]), 0.04, 1.16, 0, moving);
        fuse.rotation.z = -0.35;
    } else if (kind === 'ancla') {
        // Ancla vieja clavada en el suelo, con cadena alrededor.
        rgb = GOLD;
        light = mat([0.24, 0.27, 0.3], 0.5);
        moving.position.y = 0.1;
        add(rod(1.7, 0.16, 0.13), light, 0, 0.8, 0, moving);
        add(
            MeshBuilder.CreateTorus(id, { diameter: 0.34, thickness: 0.08, tessellation: 20 }, s),
            light,
            0,
            1.78,
            0,
            moving,
        ).rotation.x = Math.PI / 2;
        add(rod(1, 0.11), wood, 0, 1.42, 0, moving).rotation.z = Math.PI / 2;
        for (const side of [-1, 1]) {
            const arm = add(rod(0.8, 0.12, 0.17), light, side * 0.32, 0.18, 0, moving);
            arm.rotation.z = side * -1.05;
            const fluke = add(rod(0.34, 0.3, 0.02), light, side * 0.68, 0.46, 0, moving);
            fluke.rotation.z = side * -0.4;
        }
        const chain = mat([0.38, 0.36, 0.34], 0.6);
        for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            const link = add(
                MeshBuilder.CreateTorus(id, { diameter: 0.26, thickness: 0.06, tessellation: 12 }, s),
                chain,
                Math.cos(a) * 0.72,
                0.07,
                Math.sin(a) * 0.72,
            );
            link.rotation.set(i % 2 ? 0.9 : 0, -a, 0);
            link.scaling.z = 1.3;
        }
    } else if (kind === 'valvula') {
        // Volante de compuerta sobre su tubo, con luz de aviso.
        rgb = [0.3, 0.75, 1];
        light = mat([0.2, 0.4, 0.55], 0.6);
        const iron = mat([0.3, 0.34, 0.36], 0.5);
        const red = mat([0.62, 0.13, 0.1], 0.4);
        add(rod(0.14, 0.95, 0.85), iron, 0, 0.07, 0);
        add(rod(0.9, 0.4), iron, 0, 0.55, 0);
        add(rod(0.12, 0.58), light, 0, 0.78, 0);
        add(rod(0.3, 0.1), iron, 0, 1.12, 0);
        moving.position.y = 1.26;
        add(MeshBuilder.CreateTorus(id, { diameter: 0.95, thickness: 0.1, tessellation: 28 }, s), red, 0, 0, 0, moving);
        for (let i = 0; i < 3; i++) {
            const spoke = add(rod(0.9, 0.07), red, 0, 0, 0, moving);
            spoke.rotation.set(Math.PI / 2, (i / 3) * Math.PI, 0);
        }
    } else {
        // Poste de parada: madera con franjas, letrero y dos cables sueltos.
        rgb = GOLD;
        light = mat([0.85, 0.66, 0.16]);
        rock(mat([0.42, 0.41, 0.4]), 0.4, 0, 0.08, 0, [1.1, 0.5, 1.1]);
        add(rod(2.6, 0.26, 0.2), wood, 0, 1.3, 0, moving);
        for (const y of [0.55, 0.85]) add(rod(0.15, 0.275), light, 0, y, 0, moving);
        add(rod(1.1, 0.1), wood, 0, 2.35, 0, moving).rotation.z = Math.PI / 2;
        add(box(0.72, 0.46, 0.06), light, 0, 1.8, 0.15, moving);
        for (const x of [-0.45, 0.45]) add(rod(0.16, 0.1, 0.06), mat([0.8, 0.85, 0.85], 0.6), x, 2.48, 0, moving);
    }
    return { root, moving, light, rgb, flames, halo, lit: false, next: null, since: 0 };
}
