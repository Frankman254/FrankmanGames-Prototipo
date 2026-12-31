// MAPA-SITIOS-01: los cofres del mundo abierto en pantalla. El hito y su decorado son piezas de
// `data/vegetation.json`; aquí sólo van los cofres, con el modelo y la animación de los de mazmorra.
import {
    MeshBuilder,
    TransformNode,
    Vector3,
    type AbstractMesh,
    type AnimationGroup,
    type Scene,
} from '@babylonjs/core';
import type { SiteChestView } from '../sim/worldSites';
import type { World } from '../sim/world';
import { quietInstantiate } from './assetCache';
import { chestModel } from './dungeonView';
import { BurstPool } from './fx/particles';
import { disposeWithHalo, goldOutline, setHalo } from './interactOutline';

/** Un poco mayor que el de mazmorra: se busca en campo abierto. */
const SCALE = 1.1;
const NEAR = 85;
const FAR = 100;
/** El estado de los cofres no cambia en cada fotograma. */
const LOOK_SECONDS = 0.2;

interface Els {
    root: TransformNode;
    meshes: AbstractMesh[];
    clip: AnimationGroup | null;
    open: boolean;
}

export class SiteView {
    private readonly chests = new Map<string, Els>();
    private readonly sparks: BurstPool;
    private views: SiteChestView[] = [];
    private look = 0;

    constructor(
        private readonly scene: Scene,
        private readonly ground: { sample(x: number, y: number): number },
    ) {
        this.sparks = new BurstPool(scene, 2, 60);
    }

    /** Cofre bajo el cursor. */
    pick(x: number, y: number): string | null {
        const hit = this.scene.pick(x, y, (m) => m.isPickable && m.isEnabled() && siteChestOf(m) !== null);
        return hit?.hit && hit.pickedMesh ? siteChestOf(hit.pickedMesh) : null;
    }

    view(id: string): SiteChestView | null {
        return this.views.find((v) => v.id === id) ?? null;
    }

    sync(world: World, dt: number): void {
        this.look -= dt;
        if (this.look > 0) return;
        this.look = LOOK_SECONDS;
        this.views = world.sites?.views() ?? [];
        if (this.views.length === 0) {
            for (const c of this.chests.values()) c.root.setEnabled(false);
            return;
        }
        for (const v of this.views) {
            let c = this.chests.get(v.id);
            const d = Math.hypot(v.x - world.player.pos.x, v.y - world.player.pos.y);
            const show = d < (c?.root.isEnabled() ? FAR : NEAR);
            if (!c) {
                if (!show) continue;
                c = this.build(v);
            }
            c.root.setEnabled(show);
            // El terreno de una página llega después que el jugador (cargar partida, viajar): se vuelve a asentar.
            if (show) c.root.position.y = this.ground.sample(v.x, v.y);
            const open = v.waitMs > 0;
            if (show && c.open !== open) {
                c.open = open;
                this.pose(c, true);
                if (open) this.burst(c.root.position);
            }
        }
    }

    /** Partida nueva o cargada: cada cofre se coloca en su estado sin animarse. */
    reset(): void {
        for (const c of this.chests.values()) {
            c.clip?.dispose();
            disposeWithHalo(c.root); // el modelo trae copia propia de sus materiales
        }
        this.chests.clear();
        this.views = [];
        this.look = 0;
    }

    private build(v: SiteChestView): Els {
        const root = new TransformNode(`siteChest-${v.id}`, this.scene);
        root.position.set(v.x, this.ground.sample(v.x, v.y), v.y);
        root.rotation.y = (v.rotDeg * Math.PI) / 180;
        root.scaling.setAll(SCALE);
        const hit = MeshBuilder.CreateBox(
            `siteChestHit-${v.id}`,
            { width: 1.24, height: 0.9, depth: 0.95 },
            this.scene,
        );
        hit.parent = root;
        hit.position.y = 0.45;
        hit.isVisible = false;
        hit.isPickable = true;
        hit.metadata = { siteChest: v.id };
        const c: Els = { root, meshes: [], clip: null, open: v.waitMs > 0 };
        this.chests.set(v.id, c);
        void this.load(c);
        return c;
    }

    private async load(c: Els): Promise<void> {
        try {
            const inst = quietInstantiate(this.scene, await chestModel(this.scene), c.root.name);
            for (const g of inst.animationGroups) g.stop();
            if (c.root.isDisposed()) {
                inst.dispose();
                return;
            }
            for (const n of inst.rootNodes) {
                n.parent = c.root;
                c.meshes.push(...n.getChildMeshes(false));
            }
            c.clip = inst.animationGroups.find((g) => g.name.endsWith('Abrir')) ?? null;
            for (const m of c.meshes) {
                m.isPickable = false;
                goldOutline(m);
            }
            this.pose(c, false);
        } catch (err) {
            console.error('[modelos] no se pudo poner el cofre', err);
        }
    }

    private pose(c: Els, animated: boolean): void {
        for (const m of c.meshes) setHalo(m, !c.open);
        const g = c.clip;
        if (!g) return;
        if (c.open) g.start(false, 1, animated ? g.from : g.to, g.to);
        else g.start(false, 1, g.from, g.from);
    }

    private burst(at: Vector3): void {
        this.sparks.burst(at.add(new Vector3(0, 0.7, 0)), {
            count: 45,
            color: [1, 0.78, 0.3],
            core: [1, 1, 0.9],
            radius: 0.35,
            speed: [1, 3.2],
            size: [0.06, 0.16],
            life: [0.5, 1],
            gravity: -2,
        });
    }
}

function siteChestOf(m: { metadata?: unknown }): string | null {
    return (m.metadata as { siteChest?: string } | null | undefined)?.siteChest ?? null;
}
