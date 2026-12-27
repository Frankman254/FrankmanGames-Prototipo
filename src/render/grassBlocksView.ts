// PASTO-BLOQUES-01: dibuja los bloques de pasto (src/world/grassBlocks.ts) alrededor del jugador.
// Trozos de 16 m que se hacen al acercarse y se sueltan al alejarse: con más de diez matas por
// metro cuadrado no se pueden guardar para toda la isla. Un trozo son hasta seis mallas (una por
// mata) de thin instances con la geometría compartida.
import { Matrix, Quaternion, Vector3, type AbstractMesh, type Mesh, type Scene } from '@babylonjs/core';
import { ringFraction } from '../world/detail';
import { GRASS_BLOCKS, grassTile, TILE_METERS, tileHasGrass, TUFT_KINDS, type GrassTuft } from '../world/grassBlocks';
import type { Overworld } from '../world/overworld';
import { atlasToShape } from '../world/pageContext';
import { pageKey } from '../world/pages';
import { shareStaticGeometry } from './sharedGeometry';
import { staticMesh } from './staticModels';
import { grassMaterial, vegetationChunkState } from './vegetationView';

interface Tile {
    x0: number;
    z0: number;
    meshes: Array<{ mesh: Mesh; total: number; shown: number; inScene: boolean }>;
}

/** De dónde salen las matas: el mundo abierto o un mapa propio (ED-MAPAS). */
export interface GrassSource {
    wind: number;
    has(x0: number, z0: number): boolean;
    tufts(x0: number, z0: number): GrassTuft[];
    /** Avisa de los trozos (por su esquina) que hay que rehacer. */
    listen?(forget: (touched: (x0: number, z0: number) => boolean) => void): void;
}

/** El pasto de Villa Raspadura, Iguanera y lo puesto a mano en el mundo. */
export function worldGrass(ow: Overworld): GrassSource {
    const seaLevel = atlasToShape(ow.stream.ctx).seaLevel;
    return {
        wind: ow.vegetation.kinds['hierba']?.wind ?? 1,
        has: (x0, z0) => ow.stream.isActive(x0, z0) && tileHasGrass(ow.vegetation.props, x0, z0),
        tufts: (x0, z0) =>
            grassTile(
                {
                    terrain: ow.def,
                    padMargin: ow.def.structures.padMargin,
                    vegetation: ow.vegetation,
                    seaLevel,
                    height: (x, z) => ow.heights.sample(x, z),
                },
                x0,
                z0,
            ),
        // Una página que llega o se va (también al guardar en el editor) rehace sus trozos.
        listen: (forget) => {
            const f = (page: { px: number; pz: number }): void => {
                const s = ow.stream.size;
                const key = pageKey(page.px, page.pz);
                forget((x0, z0) => pageKey(Math.floor(x0 / s), Math.floor(z0 / s)) === key);
            };
            ow.stream.listen({ name: 'pasto en bloques', ready: f, released: f });
        },
    };
}

/** Milisegundos por fotograma para hacer trozos nuevos. */
const BUILD_BUDGET_MS = 2;

export class GrassBlocksView {
    private readonly bases: Mesh[];
    private readonly tiles = new Map<string, Tile>();
    private readonly queue: Array<() => void> = [];
    private range = 1;
    private density = 1;
    private visible = true;
    private recheck = 0;
    private px = 0;
    private pz = 0;

    constructor(
        private readonly scene: Scene,
        private readonly source: GrassSource,
    ) {
        const mat = grassMaterial(scene, 'pasto-bloques:mat', source.wind);
        this.bases = Array.from({ length: TUFT_KINDS }, (_, i) => {
            const m = staticMesh(scene, `mata_0${i + 1}`, `pasto-bloques:${i + 1}`);
            m.material = mat;
            m.isPickable = false;
            m.setEnabled(false);
            return m;
        });
        source.listen?.((touched) => {
            for (const [key, t] of this.tiles) if (touched(t.x0, t.z0)) this.drop(key, t);
        });
    }

    /** Matas que se dibujan ahora mismo. */
    get drawnInstances(): number {
        let n = 0;
        for (const t of this.tiles.values()) for (const m of t.meshes) if (m.inScene) n += m.shown;
        return n;
    }

    get pendingBuilds(): number {
        return this.queue.length;
    }

    setRange(scale: number): void {
        this.range = scale;
        this.refresh();
    }

    setDensity(fraction: number): void {
        this.density = Math.min(1, Math.max(0, fraction));
        this.refresh();
    }

    setVisible(visible: boolean): void {
        this.visible = visible;
        this.refresh();
    }

    /** Modo edición: bloques puestos, movidos o quitados a mano (o sólo los trozos que `touched` diga). */
    rebuild(touched?: (x0: number, z0: number) => boolean): void {
        for (const [key, t] of this.tiles) if (!touched || touched(t.x0, t.z0)) this.drop(key, t);
        this.recheck = 0;
    }

    update(dt: number, x: number, z: number): void {
        this.px = x;
        this.pz = z;
        if (!this.visible) return;
        const end = performance.now() + BUILD_BUDGET_MS;
        while (this.queue.length > 0 && performance.now() < end) this.queue.shift()!();
        this.recheck -= dt;
        if (this.recheck > 0) return;
        this.recheck = 0.25;
        this.want();
        this.refresh();
    }

    private distance(x0: number, z0: number): number {
        return Math.hypot(
            Math.max(x0 - this.px, 0, this.px - x0 - TILE_METERS),
            Math.max(z0 - this.pz, 0, this.pz - z0 - TILE_METERS),
        );
    }

    /** Pide los trozos que faltan, de cerca a lejos, y suelta los que quedaron atrás. */
    private want(): void {
        const off = GRASS_BLOCKS.ring.off * this.range;
        for (const [key, t] of this.tiles) if (this.distance(t.x0, t.z0) > off + TILE_METERS) this.drop(key, t);
        if (this.density === 0) return;
        const missing: Array<{ key: string; x0: number; z0: number; d: number }> = [];
        const first = (v: number): number => Math.floor((v - off) / TILE_METERS) * TILE_METERS;
        for (let z0 = first(this.pz); z0 < this.pz + off; z0 += TILE_METERS)
            for (let x0 = first(this.px); x0 < this.px + off; x0 += TILE_METERS) {
                const key = `${x0}_${z0}`;
                const d = this.distance(x0, z0);
                if (d >= off || this.tiles.has(key)) continue;
                if (!this.source.has(x0, z0)) continue;
                missing.push({ key, x0, z0, d });
            }
        missing.sort((a, b) => a.d - b.d);
        for (const m of missing) {
            const tile: Tile = { x0: m.x0, z0: m.z0, meshes: [] };
            this.tiles.set(m.key, tile);
            this.queue.push(() => this.build(m.key, tile));
        }
    }

    private build(key: string, tile: Tile): void {
        if (this.tiles.get(key) !== tile) return;
        const tufts = this.source.tufts(tile.x0, tile.z0);
        const byKind: GrassTuft[][] = Array.from({ length: TUFT_KINDS }, () => []);
        for (const t of tufts) byKind[t.kind]!.push(t);
        // Primero en la cola: el trozo que se empezó se termina antes de pasar al siguiente.
        this.queue.unshift(
            ...byKind.flatMap((list, kind) =>
                list.length === 0
                    ? []
                    : [
                          () => {
                              if (this.tiles.get(key) !== tile) return;
                              const m = {
                                  mesh: this.instances(kind, key, list),
                                  total: list.length,
                                  shown: -1,
                                  inScene: true,
                              };
                              tile.meshes.push(m);
                              this.apply(tile, m);
                          },
                      ],
            ),
        );
    }

    private instances(kind: number, key: string, tufts: readonly GrassTuft[]): Mesh {
        const base = this.bases[kind]!;
        // Mezclado y estable: dibujar sólo las primeras aclara el trozo por igual.
        const order = (t: GrassTuft): number => {
            const h = Math.sin(t.x * 12.9898 + t.z * 78.233) * 43758.5453;
            return h - Math.floor(h);
        };
        const list = tufts.map((t) => ({ t, o: order(t) })).sort((a, b) => a.o - b.o);
        const mesh = base.clone(`${base.name}#${key}`, null, true, false);
        if (!shareStaticGeometry(base, mesh)) mesh.makeGeometryUnique();
        mesh.setEnabled(true);
        const mats = new Float32Array(list.length * 16);
        const cols = new Float32Array(list.length * 4);
        const m = new Matrix();
        const q = new Quaternion();
        const s = new Vector3();
        const p = new Vector3();
        list.forEach(({ t }, i) => {
            Quaternion.RotationYawPitchRollToRef(t.turn, 0, 0, q);
            Matrix.ComposeToRef(s.setAll(t.scale), q, p.set(t.x, t.y, t.z), m);
            m.copyToArray(mats, i * 16);
            cols.set([t.tint * t.tone[0], t.tint * t.tone[1], t.tint * t.tone[2] * 0.96, 1], i * 4);
        });
        mesh.thinInstanceSetBuffer('matrix', mats, 16, true);
        mesh.thinInstanceSetBuffer('color', cols, 4, true);
        mesh.thinInstanceRefreshBoundingInfo(false);
        mesh.isPickable = false;
        mesh.freezeWorldMatrix();
        return mesh;
    }

    private refresh(): void {
        for (const t of this.tiles.values()) for (const m of t.meshes) this.apply(t, m);
    }

    private apply(t: Tile, m: Tile['meshes'][number]): void {
        const f = ringFraction(GRASS_BLOCKS.ring, this.distance(t.x0, t.z0), this.range) * this.density;
        const { count, enabled } = vegetationChunkState(m.total, f, this.visible);
        if (count === m.shown && enabled === m.inScene) return;
        m.shown = count;
        // Nunca 0 instancias: ver `applyChunk` en vegetationView.ts.
        m.mesh.thinInstanceCount = Math.max(1, count);
        m.mesh.setEnabled(enabled);
        if (enabled === m.inScene) return;
        m.inScene = enabled;
        if (enabled) this.scene.addMesh(m.mesh as AbstractMesh);
        else this.scene.removeMesh(m.mesh as AbstractMesh);
    }

    dispose(): void {
        this.rebuild();
        this.queue.length = 0;
        for (const b of this.bases) b.dispose(false, false);
    }

    private drop(key: string, t: Tile): void {
        this.tiles.delete(key);
        for (const m of t.meshes) m.mesh.dispose(false, false);
    }
}
