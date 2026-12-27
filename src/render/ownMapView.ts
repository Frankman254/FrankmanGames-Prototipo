// Dibuja un mapa propio (ED-MAPAS): suelo pintado con lomas alrededor, agua, losas, pasto en matas,
// las piezas del catálogo y su Piedra Pintada. `sync` sigue los cambios del editor sin rehacerlo todo.
import {
    Color3,
    Material,
    Matrix,
    Mesh,
    MeshBuilder,
    Quaternion,
    StandardMaterial,
    TransformNode,
    Vector3,
    VertexData,
    type AbstractMesh,
    type AssetContainer,
    type Ray,
    type Scene,
    type Texture,
} from '@babylonjs/core';
import { hash } from '../world/grassBlocks';
import {
    OWN_MAP_ORIGIN,
    ownMapSolids,
    piezaDe,
    SUELOS,
    sueloDe,
    type OwnMapDef,
    type PiezaPuesta,
    type Suelo,
    type SueloCeldas,
} from '../world/ownMap';
import { ownGrassTile, ownTileHasGrass } from '../world/ownMapGrass';
import { GrassBlocksView } from './grassBlocksView';
import { goldOutline } from './interactOutline';
import { modelFile } from './modelFiles';
import { OcclusionPlugin } from './occlusion';
import { staticMesh, staticTexture } from './staticModels';
import { travelStoneMaterial } from './stoneView';
import type { LampPost } from './vegetationView';

type Rgb = readonly [number, number, number];
const COLOR: Record<Suelo, Rgb> = {
    pasto: [0.44, 0.45, 0.24],
    tierra: [0.52, 0.41, 0.29],
    arena: [0.82, 0.74, 0.56],
    nieve: [0.9, 0.91, 0.92],
    losa: [0.42, 0.39, 0.35],
    agua: [0.56, 0.5, 0.38],
};
const AGUA = SUELOS.indexOf('agua');
const LOSA = SUELOS.indexOf('losa');
/** Metros de lomas (o de mar) que se ven por fuera del borde. */
const FUERA = 90;
const HONDO = 0.9;
/** Piezas que alumbran de noche, por su nombre del catálogo. */
const ALUMBRA = /farol|l[aá]mpara|fogata|antorcha|poste de luz|quinqu[eé]/i;

interface Puesta {
    pieza: string;
    root: TransformNode;
    meshes: AbstractMesh[];
}
interface Molde {
    mesh: Mesh;
    /** Sitio de la malla dentro de la pieza. */
    local: Matrix;
}

export interface Casters {
    addCasters(meshes: readonly AbstractMesh[]): void;
    removeCasters(meshes: readonly AbstractMesh[]): void;
}

export class OwnMapView {
    readonly root: TransformNode;
    /** Piedra de vuelta: clic = salir del mapa. */
    readonly stone: Mesh;
    lamps: LampPost[] = [];
    private readonly stoneRoot: TransformNode;
    private readonly crystal: Mesh;
    private time = 0;
    private suelo: SueloCeldas;
    private ground: Mesh | null = null;
    private groundKey = '';
    private water: Mesh | null = null;
    private ripples: Texture | null = null;
    private slabs: Mesh | null = null;
    private readonly slabBase: Mesh;
    private readonly claro: StandardMaterial;
    private readonly pasto: GrassBlocksView;
    private grassKey = '';
    private readonly puestas: Puesta[] = [];
    private readonly moldes = new Map<string, Promise<Molde[]>>();
    private readonly materiales = new Map<Material, Material>();
    private readonly sueltos: Material[] = [];
    private disposed = false;

    constructor(
        private readonly scene: Scene,
        private readonly shadows: Casters,
        private def: OwnMapDef,
        wind = 1,
    ) {
        this.root = new TransformNode(`mapa:${def.id}`, scene);
        this.suelo = sueloDe(def);
        this.claro = this.mate('mapa-suelo', [1, 1, 1]);
        const o = OWN_MAP_ORIGIN;
        this.pasto = new GrassBlocksView(scene, {
            wind,
            has: (x0, z0) => ownTileHasGrass(this.suelo, x0 - o.x, z0 - o.y),
            tufts: (x0, z0) =>
                ownGrassTile(this.suelo, ownMapSolids(this.def, { x: 0, y: 0 }), x0 - o.x, z0 - o.y).map((t) => ({
                    ...t,
                    x: t.x + o.x,
                    z: t.z + o.y,
                })),
        });

        this.slabBase = MeshBuilder.CreateBox('mapa:losa', { width: 0.92, height: 0.06, depth: 0.92 }, scene);
        this.slabBase.material = this.mate('mapa-losa', [0.6, 0.58, 0.54]);
        this.slabBase.setEnabled(false);
        this.slabBase.parent = this.root;

        this.stoneRoot = new TransformNode('mapa:piedra', scene);
        this.stoneRoot.parent = this.root;
        const rock = travelStoneMaterial(scene);
        this.sueltos.push(rock);
        const lit = this.mate('mapa-cristal', [0.3, 0.8, 0.9]);
        lit.emissiveColor = new Color3(0.25, 0.75, 0.85);
        this.stone = staticMesh(scene, 'p_base', 'mapa:piedra-base');
        this.stone.material = rock;
        const ring = staticMesh(scene, 'p_aro', 'mapa:piedra-aro');
        this.crystal = staticMesh(scene, 'p_cristal', 'mapa:piedra-cristal');
        ring.material = this.crystal.material = lit;
        for (const m of [this.stone, ring, this.crystal]) {
            m.parent = this.stoneRoot;
            m.isPickable = m === this.stone;
        }
        goldOutline(this.stone);
        this.sync(def);
    }

    // ---- Cambios del editor ---------------------------------------------------

    /** Pone la vista como dice `def`; sólo rehace lo que cambió. */
    sync(def: OwnMapDef): void {
        this.def = def;
        const groundKey = `${def.ancho}|${def.fondo}|${JSON.stringify(def.suelo)}`;
        if (groundKey !== this.groundKey) {
            this.groundKey = groundKey;
            this.suelo = sueloDe(def);
            this.buildGround();
            this.buildSlabs();
        }
        const o = OWN_MAP_ORIGIN;
        this.stoneRoot.position.set(o.x + def.piedra.x, 0.05, o.y + def.piedra.y);
        while (this.puestas.length > def.piezas.length) this.quitar(this.puestas.pop()!);
        def.piezas.forEach((p, i) => {
            const now = this.puestas[i];
            if (now?.pieza === p.pieza) this.colocar(now, p);
            else {
                if (now) this.quitar(now);
                this.puestas[i] = this.poner(p, i);
            }
        });
        this.lamps = def.piezas.flatMap((p) => {
            const c = piezaDe(p.pieza);
            return c && ALUMBRA.test(c.name) ? [{ x: o.x + p.x, y: c.h * p.escala * 0.85, z: o.y + p.y }] : [];
        });
    }

    /** Rehace el pasto donde haga falta. Aparte de `sync`: al arrastrar no se rehace en cada fotograma. */
    syncGrass(): void {
        const key = `${this.groundKey}|${JSON.stringify(ownMapSolids(this.def, { x: 0, y: 0 }))}`;
        if (key === this.grassKey) return;
        this.grassKey = key;
        this.pasto.rebuild();
    }

    // ---- Piezas -----------------------------------------------------------------

    private poner(p: PiezaPuesta, i: number): Puesta {
        const root = new TransformNode(`mapa:pieza:${i}`, this.scene);
        root.parent = this.root;
        const out: Puesta = { pieza: p.pieza, root, meshes: [] };
        this.colocar(out, p);
        for (const part of piezaDe(p.pieza)?.parts ?? [])
            void this.molde(part.model, part.node)
                .then((list) => {
                    if (this.disposed || root.isDisposed()) return;
                    const added = list.map(({ mesh, local }) => {
                        const m = mesh.createInstance(mesh.name);
                        m.parent = root;
                        local.decomposeToTransformNode(m);
                        m.isPickable = false;
                        return m;
                    });
                    out.meshes.push(...added);
                    this.shadows.addCasters(added);
                })
                .catch((e: unknown) => console.warn(`[mapas] no se pudo poner ${p.pieza}`, e));
        return out;
    }

    private colocar(q: Puesta, p: PiezaPuesta): void {
        const o = OWN_MAP_ORIGIN;
        q.root.position.set(o.x + p.x, 0, o.y + p.y);
        q.root.rotation.y = (p.rot * Math.PI) / 180;
        q.root.scaling.setAll(p.escala);
    }

    private quitar(q: Puesta): void {
        this.shadows.removeCasters(q.meshes);
        q.root.dispose(false, false);
    }

    /** Mallas de una pieza, una vez por mapa; cada copia es una instancia (un dibujo por malla). */
    private molde(model: string, node?: string): Promise<Molde[]> {
        const key = `${model}/${node ?? ''}`;
        let p = this.moldes.get(key);
        if (!p) this.moldes.set(key, (p = this.cargarMolde(model, node)));
        return p;
    }

    private async cargarMolde(model: string, node?: string): Promise<Molde[]> {
        const c = await modelFile(this.scene, model);
        if (this.disposed) return [];
        return this.mallas(c, node).map((from) => {
            const mesh = new Mesh(`mapa:${from.name}`, this.scene);
            VertexData.ExtractFromMesh(from, true, true).applyToMesh(mesh);
            mesh.material = from.material ? this.material(from.material) : null;
            mesh.parent = this.root;
            mesh.isPickable = false;
            mesh.receiveShadows = false;
            // El molde no se dibuja: sólo sus instancias.
            mesh.isVisible = false;
            return { mesh, local: from.computeWorldMatrix(true).clone() };
        });
    }

    private mallas(c: AssetContainer, node?: string): Mesh[] {
        const solid = c.meshes.filter((m): m is Mesh => m instanceof Mesh && m.getTotalVertices() > 0);
        if (!node) return solid;
        const top = [...c.transformNodes, ...c.meshes].filter((n) => n.name === node);
        return solid.filter((m) => top.some((t) => t === m || m.isDescendantOf(t)));
    }

    private material(from: Material): Material {
        let m = this.materiales.get(from);
        if (!m) {
            m = from.clone(`mapa:${from.name}`) ?? from;
            if (!OcclusionPlugin.hasPlugin(m)) new OcclusionPlugin(m);
            this.materiales.set(from, m);
        }
        return m;
    }

    /** Editor: índice en `def.piezas` de la pieza que toca el rayo, o −1. */
    pick(ray: Ray): { index: number; distance: number } | null {
        const owner = new Map<AbstractMesh, number>();
        this.puestas.forEach((q, i) => q.meshes.forEach((m) => owner.set(m, i)));
        const hit = this.scene.pickWithRay(ray, (m) => owner.has(m) && m.isEnabled());
        return hit?.hit && hit.pickedMesh ? { index: owner.get(hit.pickedMesh)!, distance: hit.distance } : null;
    }

    // ---- Suelo ------------------------------------------------------------------

    private mate(name: string, c: Rgb): StandardMaterial {
        const m = new StandardMaterial(name, this.scene);
        m.diffuseColor = new Color3(...c);
        m.specularColor = new Color3(0.03, 0.03, 0.03);
        m.fogEnabled = false;
        this.sueltos.push(m);
        return m;
    }

    private cell(cx: number, cy: number): number {
        const s = this.suelo;
        return cx < 0 || cy < 0 || cx >= s.cols || cy >= s.rows
            ? SUELOS.indexOf(this.def.suelo.base)
            : s.cells[cy * s.cols + cx]!;
    }

    private buildGround(): void {
        const { ancho, fondo } = this.def;
        const axis = (n: number): number[] => {
            const out: number[] = [];
            for (let v = -FUERA; v < 0; v += 5) out.push(v);
            for (let v = 0; v <= n; v++) out.push(v);
            for (let v = Math.ceil(n) + 5; v <= n + FUERA; v += 5) out.push(v);
            return out;
        };
        const xs = axis(ancho);
        const zs = axis(fondo);
        const o = OWN_MAP_ORIGIN;
        const pos: number[] = [];
        const col: number[] = [];
        const idx: number[] = [];
        const isla = this.def.suelo.base === 'agua';
        const wide = this.suelo.cells.includes(AGUA);
        zs.forEach((z, j) =>
            xs.forEach((x, i) => {
                const around = [this.cell(x - 1, z - 1), this.cell(x, z - 1), this.cell(x - 1, z), this.cell(x, z)];
                const out = Math.hypot(Math.max(0, -x, x - ancho), Math.max(0, -z, z - fondo));
                // La orilla sigue la curva del trazo y no el borde de las celdas: el fondo baja según
                // cuánta agua hay alrededor, y la mitad cae justo en la línea del agua.
                let wet = 0;
                if (isla || around.some((k) => k === AGUA) || wide) {
                    for (let a = -2; a < 2; a++)
                        for (let b = -2; b < 2; b++) if (this.cell(x + a, z + b) === AGUA) wet++;
                    wet /= 16;
                }
                let y = -HONDO * Math.max(0, Math.min(1, (wet - 0.4) / 0.56));
                if (around.every((k) => k === AGUA)) y = Math.min(y, -0.3);
                if (!isla && out > 0) {
                    const t = Math.min(1, out / 45);
                    y =
                        t *
                        t *
                        (3 - 2 * t) *
                        (7 + 3 * Math.sin(x * 0.07 + z * 0.03) + 2.5 * Math.sin(z * 0.09 - x * 0.04));
                }
                pos.push(o.x + x, y - 0.01, o.y + z);
                const shade = 0.94 + 0.12 * hash(x * 1.7, z * 1.3);
                const c = [0, 0, 0];
                for (const k of around) COLOR[SUELOS[k]!].forEach((v, n) => (c[n]! += (v * shade) / 4));
                col.push(c[0]!, c[1]!, c[2]!, 1);
                if (i === 0 || j === 0) return;
                const w = xs.length;
                const k = j * w + i;
                idx.push(k - w - 1, k, k - w, k - w - 1, k - 1, k);
            }),
        );
        const normals: number[] = [];
        VertexData.ComputeNormals(pos, idx, normals);
        if (normals[1]! < 0) {
            for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2]!, idx[i + 1]!];
            VertexData.ComputeNormals(pos, idx, normals);
        }
        const v = new VertexData();
        Object.assign(v, { positions: pos, indices: idx, normals, colors: col });
        this.ground?.dispose(false, false);
        const g = new Mesh('mapa:suelo', this.scene);
        v.applyToMesh(g);
        g.material = this.claro;
        g.isPickable = true;
        g.receiveShadows = true;
        g.parent = this.root;
        g.freezeWorldMatrix();
        this.ground = g;

        const wet = isla || this.suelo.cells.includes(AGUA);
        if (wet && !this.water) {
            this.water = MeshBuilder.CreateGround(
                'mapa:agua',
                { width: ancho + FUERA * 2, height: fondo + FUERA * 2 },
                this.scene,
            );
            this.water.position.set(o.x + ancho / 2, -0.16, o.y + fondo / 2);
            const m = this.mate('mapa-agua', [0.1, 0.36, 0.44]);
            const ripples = staticTexture(this.scene, 'mar_relieve');
            ripples.uScale = (ancho + FUERA * 2) / 9;
            ripples.vScale = (fondo + FUERA * 2) / 9;
            ripples.level = 0.45;
            m.bumpTexture = this.ripples = ripples;
            m.specularColor.set(0.35, 0.38, 0.4);
            m.alpha = 0.78;
            this.water.material = m;
            this.water.isPickable = false;
            this.water.parent = this.root;
        }
        this.water?.setEnabled(wet);
    }

    /** Una losa por celda, un poco girada, para que el camino no parezca pintado. */
    private buildSlabs(): void {
        this.slabs?.dispose(false, false);
        this.slabs = null;
        const s = this.suelo;
        const mats: number[] = [];
        const cols: number[] = [];
        const o = OWN_MAP_ORIGIN;
        for (let cy = 0; cy < s.rows; cy++)
            for (let cx = 0; cx < s.cols; cx++) {
                if (s.cells[cy * s.cols + cx] !== LOSA) continue;
                const a = hash(cx * 3.1, cy * 1.9);
                const m = Matrix.Compose(
                    new Vector3(0.94 + 0.06 * a, 1, 1 - 0.06 * a),
                    Quaternion.RotationYawPitchRoll((a - 0.5) * 0.12, 0, 0),
                    new Vector3(o.x + cx + 0.5, 0.01 + a * 0.015, o.y + cy + 0.5),
                );
                mats.push(...m.asArray());
                const t = 0.86 + 0.22 * hash(cy, cx * 2.3);
                cols.push(t, t, t * 0.98, 1);
            }
        if (mats.length === 0) return;
        const mesh = this.slabBase.clone('mapa:losas', this.root);
        mesh.makeGeometryUnique();
        mesh.setEnabled(true);
        mesh.isPickable = false;
        mesh.receiveShadows = true;
        mesh.thinInstanceSetBuffer('matrix', new Float32Array(mats), 16, true);
        mesh.thinInstanceSetBuffer('color', new Float32Array(cols), 4, true);
        mesh.thinInstanceRefreshBoundingInfo(false);
        this.slabs = mesh;
    }

    // ---- Vida -------------------------------------------------------------------

    /** `x`, `z`: alrededor de quién se dibuja el pasto (el jugador, o el foco de la cámara del editor). */
    update(dt: number, lampsOn: number, x: number, z: number): void {
        this.time += dt;
        this.crystal.position.y = 1.6 + Math.sin(this.time * 1.6) * 0.12;
        this.crystal.rotation.y = this.time * 0.8;
        const k = 1 - 0.35 * lampsOn;
        this.claro.diffuseColor.set(k, k, k);
        this.claro.emissiveColor.set(0.03 * lampsOn, 0.04 * lampsOn, 0.07 * lampsOn);
        this.pasto.update(dt, x, z);
        if (this.ripples) {
            this.ripples.uOffset += dt * 0.012;
            this.ripples.vOffset += dt * 0.008;
        }
    }

    dispose(): void {
        this.disposed = true;
        this.puestas.splice(0).forEach((q) => this.quitar(q));
        this.pasto.dispose();
        this.root.dispose(false, false);
        for (const m of [...this.sueltos, ...this.materiales.values()]) m.dispose(false, false);
        this.moldes.clear();
    }
}
