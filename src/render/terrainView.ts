// Terreno por páginas y trozos. Cada página trae su mezcla de suelo; cada trozo se dibuja con
// más o menos vértices según lo lejos que quede del jugador. Solo existe en memoria lo que se
// está usando: al alejarse la página, malla y textura se sueltan. Un faldón oculta las
// rendijas entre trozos de distinto detalle. Texturas de suelo de Blender.
import { Mesh, TransformNode, VertexData, type Material, type Scene } from '@babylonjs/core';
import { pathEdgeDistance } from '../sim/paths';
import type { TerrainDetailDef } from '../world/detail';
import { atlasToShape } from '../world/pageContext';
import { pageKey, type PageData } from '../world/pages';
import type { WorldShape } from '../world/shape';
import type { WorldStream } from '../world/stream';
import type { HeightField, TerrainDef } from '../world/terrain';
import { createGroundMaterial, GroundTextures } from './groundMaterial';
import { terrainChunkUpdate, terrainIndices, terrainSurfaceTint, terrainVertexCount } from './terrainViewLogic';

const SKIRT = 1.5;
/** Mallas que se pueden rehacer por fotograma, para que cambiar de detalle no dé tirones. */
const BUILDS_PER_FRAME = 1;
/** Metros entre muestras del tinte de zona: cambia despacio y calcularlo cuesta. */
const TINT_CELL = 8;

interface Chunk {
    x0: number;
    z0: number;
    size: number;
    level: number;
    mesh: Mesh | null;
}

interface Page {
    x0: number;
    z0: number;
    size: number;
    material: Material;
    disposeMaterial: () => void;
    chunks: Chunk[];
}

export type GroundTint = (x: number, z: number) => readonly [number, number, number];

export class TerrainView {
    readonly root: TransformNode;
    private readonly pages = new Map<string, Page>();
    private readonly textures: GroundTextures;
    private readonly tintCache = new Map<number, readonly [number, number, number]>();
    private readonly terrainDef: TerrainDef;
    private readonly shape: WorldShape;
    private primed = false;

    constructor(
        private readonly scene: Scene,
        def: TerrainDef & { playerStart: { x: number; y: number } },
        private readonly hf: HeightField,
        private readonly detail: TerrainDetailDef,
        private readonly tint: GroundTint,
        stream: WorldStream,
        private readonly grass: (x: number, z: number) => number = () => 0,
    ) {
        this.terrainDef = def;
        this.shape = atlasToShape(stream.ctx);
        this.root = new TransformNode('terrain', scene);
        // TEX-INT-01: un solo array con las texturas de suelo de CDX-TEX-01 para todas las páginas.
        this.textures = new GroundTextures(scene);
        stream.listen({ name: 'terreno', ready: (p) => this.addPage(p), released: (p) => this.removePage(p) });
        this.update(def.playerStart.x, def.playerStart.y);
    }

    /** Vértices dibujados ahora mismo (para la medición). */
    get vertexCount(): number {
        let n = 0;
        for (const p of this.pages.values()) for (const c of p.chunks) n += c.mesh?.getTotalVertices() ?? 0;
        return n;
    }

    get levels(): number[] {
        const out: number[] = [];
        for (const p of this.pages.values()) for (const c of p.chunks) out.push(c.level);
        return out;
    }

    get pageCount(): number {
        return this.pages.size;
    }

    private addPage(p: PageData): void {
        const { material, dispose } = createGroundMaterial(`terrain:${p.px}:${p.pz}`, this.scene, this.textures, p);
        const chunks: Chunk[] = [];
        const size = this.detail.chunkMeters;
        for (let z = 0; z < p.size; z += size) {
            for (let x = 0; x < p.size; x += size)
                chunks.push({ x0: p.x0 + x, z0: p.z0 + z, size, level: -1, mesh: null });
        }
        this.pages.set(pageKey(p.px, p.pz), { x0: p.x0, z0: p.z0, size: p.size, material, disposeMaterial: dispose, chunks });
    }

    private removePage(p: PageData): void {
        const key = pageKey(p.px, p.pz);
        const page = this.pages.get(key);
        if (!page) return;
        this.pages.delete(key);
        for (const c of page.chunks) c.mesh?.dispose(false, false);
        page.disposeMaterial();
    }

    update(px: number, pz: number): void {
        let budget = this.primed ? BUILDS_PER_FRAME : Infinity;
        this.primed = true;
        for (const page of this.pages.values()) {
            for (const c of page.chunks) {
                const update = terrainChunkUpdate({
                    detail: this.detail,
                    chunk: c,
                    playerX: px,
                    playerZ: pz,
                    currentLevel: c.level,
                    hasMesh: c.mesh !== null,
                    budget,
                });
                budget = update.budget;
                if (update.build) this.setLevel(page, c, update.level);
            }
        }
    }

    private tintAt(x: number, z: number): readonly [number, number, number] {
        const gx = Math.floor(x / TINT_CELL);
        const gz = Math.floor(z / TINT_CELL);
        const fx = x / TINT_CELL - gx;
        const fz = z / TINT_CELL - gz;
        const a = this.tintCell(gx, gz);
        const b = this.tintCell(gx + 1, gz);
        const c = this.tintCell(gx, gz + 1);
        const d = this.tintCell(gx + 1, gz + 1);
        const mix = (i: 0 | 1 | 2): number =>
            (a[i] * (1 - fx) + b[i] * fx) * (1 - fz) + (c[i] * (1 - fx) + d[i] * fx) * fz;
        return [mix(0), mix(1), mix(2)];
    }

    private tintCell(gx: number, gz: number): readonly [number, number, number] {
        const key = gx * 100003 + gz;
        let t = this.tintCache.get(key);
        if (!t) this.tintCache.set(key, (t = this.tint(gx * TINT_CELL, gz * TINT_CELL)));
        return t;
    }

    private setLevel(page: Page, c: Chunk, level: number): void {
        c.mesh?.dispose(false, false);
        const mesh = new Mesh(`terrain:${c.x0}:${c.z0}`, this.scene);
        this.chunkData(page, c, Math.max(this.hf.step, this.detail.levels[level]!.step)).applyToMesh(mesh);
        mesh.parent = this.root;
        mesh.material = page.material;
        mesh.isPickable = false; // el clic se resuelve contra el campo de alturas, no contra la malla
        mesh.receiveShadows = true;
        mesh.freezeWorldMatrix();
        c.mesh = mesh;
        c.level = level;
    }

    /** Malla de un trozo: rejilla de `step` metros más el faldón de su borde. */
    private chunkData(page: Page, c: Chunk, step: number): VertexData {
        const hf = this.hf;
        const n = Math.round(c.size / step);
        // Con tipo y tamaño justos: Babylon guarda estos arreglos, y uno normal ocupa el doble (PERF-01).
        const total = terrainVertexCount(n);
        const positions = new Float32Array(total * 3);
        const normals = new Float32Array(total * 3);
        const uvs = new Float32Array(total * 2);
        const colors = new Float32Array(total * 4);
        let v = 0;
        const e = hf.step;
        const vertex = (x: number, z: number, drop: number): void => {
            const height = hf.sampleTerrain(x, z);
            const p = v * 3;
            positions[p] = x;
            positions[p + 1] = height - drop;
            positions[p + 2] = z;
            const nx = hf.sampleTerrain(x - e, z) - hf.sampleTerrain(x + e, z);
            const nz = hf.sampleTerrain(x, z - e) - hf.sampleTerrain(x, z + e);
            const l = Math.hypot(nx, 2 * e, nz);
            normals[p] = nx / l;
            normals[p + 1] = (2 * e) / l;
            normals[p + 2] = nz / l;
            uvs[v * 2] = (x - page.x0) / page.size;
            uvs[v * 2 + 1] = (z - page.z0) / page.size;
            const tint = terrainSurfaceTint({
                x,
                z,
                seed: this.terrainDef.seed,
                biomeTint: this.tintAt(x, z),
                slope: Math.hypot(nx, nz) / (2 * e),
                pathEdgeDistance: pathEdgeDistance(this.terrainDef.paths, x, z),
                coastDistance: this.shape.coast(x, z),
                height,
                seaLevel: this.shape.seaLevel,
                grass: this.grass(x, z),
            });
            colors.set(tint, v * 4);
            colors[v * 4 + 3] = 1;
            v++;
        };
        for (let r = 0; r <= n; r++) for (let q = 0; q <= n; q++) vertex(c.x0 + q * step, c.z0 + r * step, 0);
        // Faldón: cada arista del borde baja un poco. Mismo orden que `terrainIndices`.
        const edge = (points: Array<[number, number]>): void => {
            for (let i = 0; i + 1 < points.length; i++) {
                const [q0, r0] = points[i]!;
                const [q1, r1] = points[i + 1]!;
                vertex(c.x0 + q0 * step, c.z0 + r0 * step, SKIRT);
                vertex(c.x0 + q1 * step, c.z0 + r1 * step, SKIRT);
            }
        };
        const span = Array.from({ length: n + 1 }, (_, i) => i);
        edge(span.map((i) => [i, 0]));
        edge(span.map((i) => [i, n]));
        edge(span.map((i) => [0, i]));
        edge(span.map((i) => [n, i]));
        const data = new VertexData();
        data.positions = positions;
        data.normals = normals;
        data.uvs = uvs;
        data.colors = colors;
        data.indices = terrainIndices(n);
        return data;
    }
}
