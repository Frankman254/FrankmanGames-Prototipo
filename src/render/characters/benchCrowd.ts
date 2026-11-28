// Corro de humanoides para la medición (`?bench`): N personajes procedurales
// del jugador y de los PNJ, cada uno con su paleta y su aspecto, que alternan
// correr, reposo, ataque, hechizo, evasión e impacto. Sólo render: no existen
// en la simulación.
import type { AbstractMesh, Observer, Scene } from '@babylonjs/core';
import type { AnimationDataDef, AssetEntry, AssetManifest } from '../../data/worldSchema';
import type { AnimState } from '../../world/rigs';
import type { HeightField } from '../../world/terrain';
import type { AssetCache } from '../assetCache';
import { createCharacter, type CharacterModel } from './characterModel';

/**
 * `id@nombre` (solo medición): la entrada `id` con su plantilla, paletas y clips, pero con el
 * modelo candidato `assets/models/candidatos/<nombre>.glb`. Sirve para comparar un modelo de la
 * fábrica con el original sin tocar `data/assets.json` (ASSET-FACTORY-01).
 */
const CANDIDATOS = 'assets/models/candidatos/';

export function candidateEntry(e: AssetEntry, candidate: string | undefined): AssetEntry {
    if (!candidate || e.kind !== 'gltf' || !/^[\w-]+$/.test(candidate)) return e;
    return { ...e, file: `${CANDIDATOS}${candidate}.glb` };
}

const CYCLE: AnimState[] =['run', 'idle', 'attack', 'run', 'cast', 'evade', 'run', 'hit'];

export class CharacterCrowd {
    private readonly models: CharacterModel[] = [];
    private readonly obs: Observer<Scene>;
    private time = 0;

    constructor(
        private readonly scene: Scene,
        chars: { assets: AssetManifest; animation: AnimationDataDef },
        cache: AssetCache,
        ground: HeightField,
        center: { x: number; z: number },
        n: number,
        private readonly shadows: {
            addCasters(m: readonly AbstractMesh[]): void;
            removeCasters(m: readonly AbstractMesh[]): void;
        },
        /** Ids de `data/assets.json` que forman el corro (`?asset=`, ASSET-FACTORY-01); sin ellos, jugador y PNJ. */
        assetIds?: readonly string[],
    ) {
        const variants: Array<[string, AssetEntry, string]> = [];
        for (const spec of assetIds ?? ['player', 'npc']) {
            const [id, candidate] = spec.split('@') as [string, string | undefined];
            const base = chars.assets[id];
            if (!base) continue;
            const e = candidateEntry(base, candidate);
            // La caché carga por id del manifiesto: el candidato se registra solo en memoria.
            if (e !== base) chars.assets[spec] = e;
            const palettes = Object.keys(e.palettes);
            if (palettes.length === 0) variants.push([spec, e, 'default']);
            for (const p of palettes) variants.push([spec, e, p]);
        }
        if (variants.length === 0) throw new Error(`corro sin modelos: ${(assetIds ?? []).join(', ')}`);
        for (let i = 0; i < n; i++) {
            const [id, entry, palette] = variants[i % variants.length]!;
            const m = createCharacter(scene, id, `crowd${i}`, entry, chars.animation, cache, palette);
            const a = (i / Math.max(1, n)) * Math.PI * 2;
            const r = 4 + (i % 3) * 1.5;
            const x = center.x + Math.cos(a) * r;
            const z = center.z + Math.sin(a) * r;
            m.root.position.set(x, ground.sample(x, z), z);
            m.root.rotation.y = -a - Math.PI / 2;
            shadows.addCasters(m.meshes);
            this.models.push(m);
        }
        this.obs = scene.onBeforeRenderObservable.add(() => this.update(scene.getEngine().getDeltaTime() / 1000));
    }

    private update(dt: number): void {
        this.time += dt;
        this.models.forEach((m, i) => {
            const s = CYCLE[(Math.floor(this.time / 1.5) + i) % CYCLE.length]!;
            if (m.state !== s || (m.finished && s !== 'run' && s !== 'idle')) m.play(s, { restart: m.state === s });
            m.update(dt, s === 'run' ? 3.2 : 0);
        });
    }

    dispose(): void {
        this.scene.onBeforeRenderObservable.remove(this.obs);
        for (const m of this.models) {
            this.shadows.removeCasters(m.meshes);
            m.dispose();
        }
    }
}
