// CDX-PN1-02: los peces de Codex (assets/models/peces/, copiados por scripts/integrar_estanque.py) en
// lugar de las siluetas de los bancos. Cada pez de la simulación (src/sim/shoals.ts) lleva el modelo de
// una especie que pica en ese estanque a esa hora, elegida por su id y el peso de la tabla de botín.
// Los clips son en el sitio: «nadar» en bucle, «picar» cuando va al corcho o ha picado.
// Solo hay modelos cerca del jugador; lejos se quitan.
import '@babylonjs/loaders/glTF';
import { TransformNode, type AnimationGroup, type AssetContainer, type Scene } from '@babylonjs/core';
import { loadModelContainer } from './modelContainer';

const FILES: Record<string, string> = import.meta.glob('/assets/models/peces/*.glb', {
    query: '?url',
    import: 'default',
    eager: true,
});

/** Especies con modelo (el id del objeto de data/rpg/items.json). */
export const FISH_MODELS: readonly string[] = Object.keys(FILES).map((f) => f.slice(f.lastIndexOf('/') + 1, -4));

/** Especie del pez `fishId` según los pesos de la tabla (solo las que tienen modelo). */
export function fishSpecies(fishId: number, entries: ReadonlyArray<{ itemId: string; weight: number }>): string | null {
    const list = entries.filter((e) => FISH_MODELS.includes(e.itemId) && e.weight > 0);
    const total = list.reduce((s, e) => s + e.weight, 0);
    if (total <= 0) return null;
    // Mezcla del id: peces seguidos no salen de la misma especie por orden.
    // Mezcla final de murmur3: reparte bien los ids seguidos.
    let h = (fishId + 1) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h = (h ^ (h >>> 16)) >>> 0;
    let roll = (h / 4294967296) * total;
    for (const e of list) {
        roll -= e.weight;
        if (roll < 0) return e.itemId;
    }
    return list[list.length - 1]!.itemId;
}

interface FishModel {
    species: string;
    root: TransformNode;
    swim: AnimationGroup | undefined;
    bite: AnimationGroup | undefined;
    groups: AnimationGroup[];
    biting: boolean;
}

export class PondFish {
    private readonly containers = new Map<string, Promise<AssetContainer | null>>();
    private readonly loaded = new Map<string, AssetContainer>();
    private readonly models = new Map<number, FishModel>();

    constructor(private readonly scene: Scene) {}

    /** Empieza a cargar la especie; devuelve true si ya está lista. */
    private ready(species: string): boolean {
        if (this.loaded.has(species)) return true;
        if (!this.containers.has(species)) {
            const url = FILES[`/assets/models/peces/${species}.glb`];
            const p = url
                ? loadModelContainer(url, this.scene)
                      .then((c) => {
                          this.loaded.set(species, c);
                          return c;
                      })
                      .catch((e: unknown) => {
                          console.warn(`[peces] no se pudo cargar ${species}`, e);
                          return null;
                      })
                : Promise.resolve(null);
            this.containers.set(species, p);
        }
        return false;
    }

    /**
     * Pone (o mueve) el modelo del pez. Devuelve false si aún no hay modelo: entonces se ve la silueta.
     * `heading`: rumbo de la simulación (x = cos, z = sin).
     */
    place(fishId: number, species: string, x: number, y: number, z: number, heading: number, state: string): boolean {
        let m = this.models.get(fishId);
        if (m && m.species !== species) {
            this.drop(fishId);
            m = undefined;
        }
        if (!m) {
            if (!this.ready(species)) return false;
            const c = this.loaded.get(species)!;
            const inst = c.instantiateModelsToScene((n) => `pez${fishId}:${n}`, false);
            const root = new TransformNode(`pez${fishId}`, this.scene);
            for (const n of inst.rootNodes) n.parent = root;
            for (const mesh of root.getChildMeshes(false)) mesh.isPickable = false;
            const swim = inst.animationGroups.find((g) => g.name.endsWith('nadar'));
            const bite = inst.animationGroups.find((g) => g.name.endsWith('picar'));
            for (const g of inst.animationGroups) g.stop();
            // Cada pez empieza el ciclo en un punto distinto.
            swim?.start(true, 0.9 + (fishId % 5) * 0.05, swim.from + ((fishId * 0.37) % 1) * (swim.to - swim.from));
            m = { species, root, swim, bite, groups: inst.animationGroups, biting: false };
            this.models.set(fishId, m);
        }
        m.root.setEnabled(true);
        m.root.position.set(x, y, z);
        // El modelo mira a +z; el rumbo apunta a (cos, sin) en (x, z).
        m.root.rotation.y = Math.PI / 2 - heading;
        const biting = state === 'lured' || state === 'hooked';
        if (biting !== m.biting) {
            m.biting = biting;
            if (biting) {
                m.swim?.stop();
                m.bite?.start(true);
            } else {
                m.bite?.stop();
                m.swim?.start(true);
            }
        }
        return true;
    }

    /** Esconde el pez sin quitarlo (huyó o lo pescaste: volverá). */
    hide(fishId: number): void {
        this.models.get(fishId)?.root.setEnabled(false);
    }

    drop(fishId: number): void {
        const m = this.models.get(fishId);
        if (!m) return;
        for (const g of m.groups) g.dispose();
        m.root.dispose(false, false);
        this.models.delete(fishId);
    }

    /** Quita los modelos de los peces que no están en `keep`. */
    prune(keep: ReadonlySet<number>): void {
        for (const id of [...this.models.keys()]) if (!keep.has(id)) this.drop(id);
    }

    get count(): number {
        return this.models.size;
    }
}
