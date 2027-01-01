// PASTO-BLOQUES-01: dibuja los bloques de pasto (src/world/grassBlocks.ts) alrededor del jugador.
// Trozos de 16 m que se hacen al acercarse y se sueltan al alejarse: con más de diez matas por
// metro cuadrado no se pueden guardar para toda la isla. Los trozos a la vista se juntan en
// seis mallas (una por mata) de thin instances: `plantStand.ts` (WIN-02).
import { type Mesh, type Observer, type Scene } from '@babylonjs/core';
import { ringFraction } from '../world/detail';
import { GRASS_BLOCKS, grassTile, TILE_METERS, tileHasGrass, TUFT_KINDS, type GrassTuft } from '../world/grassBlocks';
import type { Overworld } from '../world/overworld';
import { atlasToShape } from '../world/pageContext';
import { pageKey } from '../world/pages';
import { PlantStand, spread, type PlantGroup } from './plantStand';
import { skipDepthPass } from './depthPass';
import { staticMesh } from './staticModels';
import { grassMaterial, vegetationChunkState } from './vegetationView';

interface Tile {
    x0: number;
    z0: number;
    groups: Array<{ kind: number; group: PlantGroup }>;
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
        has: (x0, z0) => ow.stream.isActive(x0, z0) && tileHasGrass(ow.vegetation.props, x0, z0, ow.vegetation.biomes),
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

/**
 * Las matas que siguen a la vista de lejos (`spread` bajo) son más anchas: tapan la tierra que
 * dejan las que se van aclarando.
 */
const tuftSpan = (order: number): number => 1.35 - 0.4 * order;

/**
 * WIN-05: la cámara normal ve unos 26 m y el trozo mide 16: se dibujaba mucho pasto fuera de la
 * pantalla. Cada trozo se descarta por cuartos, con menos holgura que los árboles.
 */
const CULL_SPLIT = 2;
const GRASS_LEAVE_MARGIN = 4;

/** Reparte las matas de un trozo en los cuadros con que se descarta; salen sólo los que tienen algo. */
export function splitForCulling<T extends { x: number; z: number }>(list: readonly T[], x0: number, z0: number): T[][] {
    const side = TILE_METERS / CULL_SPLIT;
    const at = (v: number): number => Math.min(CULL_SPLIT - 1, Math.max(0, Math.floor(v / side)));
    const out: T[][] = Array.from({ length: CULL_SPLIT * CULL_SPLIT }, () => []);
    for (const t of list) out[at(t.z - z0) * CULL_SPLIT + at(t.x - x0)]!.push(t);
    return out.filter((l) => l.length > 0);
}

/** Milisegundos por fotograma para hacer trozos nuevos. */
const BUILD_BUDGET_MS = 2;

export class GrassBlocksView {
    private readonly bases: Mesh[];
    private readonly stands: PlantStand[];
    private readonly observer: Observer<Scene>;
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
        this.stands = this.bases.map((mesh) => new PlantStand([{ mesh, castShadow: false }], GRASS_LEAVE_MARGIN));
        // Sin contorno negro: son dos tercios de los triángulos y se dibujaban dos veces.
        for (const s of this.stands) for (const { mesh } of s.parts) skipDepthPass(mesh);
        this.observer = scene.onBeforeActiveMeshesEvaluationObservable.add(() => {
            for (const s of this.stands) s.refresh(scene.frustumPlanes);
        });
        source.listen?.((touched) => {
            for (const [key, t] of this.tiles) if (touched(t.x0, t.z0)) this.drop(key, t);
        });
    }

    /** Matas que se dibujan ahora mismo. */
    get drawnInstances(): number {
        return this.stands.reduce((n, s) => n + s.drawn, 0);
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
            const tile: Tile = { x0: m.x0, z0: m.z0, groups: [] };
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
                              const items = list.map((t) => ({ ...t, rotY: t.turn, scale: t.scale * tuftSpan(spread({ ...t, rotY: t.turn })) }));
                              for (const part of splitForCulling(items, tile.x0, tile.z0))
                                  tile.groups.push({ kind, group: this.stands[kind]!.addGroup(part, GRASS_BLOCKS.ring, true) });
                              this.apply(tile);
                          },
                      ],
            ),
        );
    }

    private refresh(): void {
        for (const t of this.tiles.values()) this.apply(t);
    }

    private apply(t: Tile): void {
        const distance = this.distance(t.x0, t.z0);
        const f = ringFraction(GRASS_BLOCKS.ring, distance, this.range) * this.density;
        for (const { kind, group } of t.groups) {
            const { count, enabled } = vegetationChunkState(group.total, f, this.visible);
            this.stands[kind]!.setCount(group, enabled ? count : 0, distance, false);
        }
    }

    dispose(): void {
        this.rebuild();
        this.queue.length = 0;
        this.scene.onBeforeActiveMeshesEvaluationObservable.remove(this.observer);
        for (const s of this.stands) s.dispose();
        for (const b of this.bases) b.dispose(false, false);
    }

    private drop(key: string, t: Tile): void {
        this.tiles.delete(key);
        for (const { kind, group } of t.groups) this.stands[kind]!.removeGroups(new Set([group]));
    }
}
