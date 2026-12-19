// PN1-26: luciérnagas (cocuyos) de ambiente. Una esfera pequeña sin luz propia de la escena
// (solo emisiva) repetida por instancias; cada luz crece al encenderse y desaparece al apagarse.
// Un halo más grande y tenue alrededor da el resplandor sin capa de brillo.
import { Color3, Matrix, MeshBuilder, StandardMaterial, type Mesh, type Scene } from '@babylonjs/core';
import firefliesJson from '../../data/fireflies.json';
import { fireflyAt, fireflyGlow, loadFireflies, swarmFireflies, type Firefly, type FirefliesDef } from '../world/fireflies';
import type { HeightField } from '../world/terrain';
import type { World } from '../sim/world';

interface SwarmState {
    x: number;
    z: number;
    radius: number;
    flies: Firefly[];
    /** Altura del suelo bajo cada luz (se mide una vez). */
    ground: Float32Array | null;
}

/** El halo mide esto respecto al punto, y brilla esta fracción. */
const HALO_SCALE = 3.5;
const HALO_ALPHA = 0.16;

export class FireflyView {
    readonly def: FirefliesDef;
    private readonly core: Mesh;
    private readonly halo: Mesh;
    private readonly swarms: SwarmState[];
    private readonly matrices: Float32Array;
    private readonly haloMatrices: Float32Array;
    private visible = true;
    private seconds = 0;

    constructor(
        scene: Scene,
        private readonly ground: HeightField,
        private readonly night: { start: number; end: number } | null,
    ) {
        this.def = loadFireflies(firefliesJson);
        const [r, g, b] = this.def.color;
        const coreMat = new StandardMaterial('fireflyCore', scene);
        coreMat.disableLighting = true;
        coreMat.emissiveColor = new Color3(r, g, b);
        coreMat.fogEnabled = false;
        const haloMat = new StandardMaterial('fireflyHalo', scene);
        haloMat.disableLighting = true;
        haloMat.emissiveColor = new Color3(r, g, b);
        haloMat.alpha = HALO_ALPHA;
        haloMat.fogEnabled = false;
        this.core = MeshBuilder.CreateIcoSphere('fireflies', { radius: 0.5, subdivisions: 1 }, scene);
        this.core.material = coreMat;
        this.halo = MeshBuilder.CreateIcoSphere('firefliesHalo', { radius: 0.5, subdivisions: 3 }, scene);
        this.halo.material = haloMat;
        for (const m of [this.core, this.halo]) {
            m.isPickable = false;
            m.doNotSyncBoundingInfo = true;
            m.alwaysSelectAsActiveMesh = true;
        }
        this.swarms = this.def.swarms.map((s) => ({ x: s.x, z: s.y, radius: s.radius, flies: swarmFireflies(this.def, s), ground: null }));
        const total = this.swarms.reduce((n, s) => n + s.flies.length, 0);
        this.matrices = new Float32Array(total * 16);
        this.haloMatrices = new Float32Array(total * 16);
        this.core.thinInstanceSetBuffer('matrix', this.matrices, 16, false);
        this.halo.thinInstanceSetBuffer('matrix', this.haloMatrices, 16, false);
        this.core.thinInstanceCount = 0;
        this.halo.thinInstanceCount = 0;
    }

    setVisible(on: boolean): void {
        this.visible = on;
        this.core.setEnabled(on);
        this.halo.setEnabled(on);
    }

    /** Coloca las luces visibles de este fotograma. `pos` es el personaje (x, z del mundo). */
    sync(world: World, pos: { x: number; y: number }, dt: number): void {
        this.seconds += dt;
        const glow = this.night ? fireflyGlow(this.def, this.night, world.timeOfDay) : 0;
        if (!this.visible || glow <= 0.001) {
            this.core.thinInstanceCount = 0;
            this.halo.thinInstanceCount = 0;
            return;
        }
        const m = Matrix.Identity();
        let n = 0;
        const far = this.def.drawDistance;
        for (const s of this.swarms) {
            if (Math.hypot(s.x - pos.x, s.z - pos.y) > far + s.radius) continue;
            if (!s.ground) s.ground = Float32Array.from(s.flies, (f) => this.ground.sample(f.x, f.z));
            for (let i = 0; i < s.flies.length; i++) {
                const p = fireflyAt(this.def, s.flies[i]!, s.ground[i]!, this.seconds);
                const size = this.def.size * p.light * glow;
                if (size < 0.004) continue;
                Matrix.ScalingToRef(size, size, size, m);
                m.setTranslationFromFloats(p.x, p.y, p.z);
                m.copyToArray(this.matrices, n * 16);
                Matrix.ScalingToRef(size * HALO_SCALE, size * HALO_SCALE, size * HALO_SCALE, m);
                m.setTranslationFromFloats(p.x, p.y, p.z);
                m.copyToArray(this.haloMatrices, n * 16);
                n++;
            }
        }
        this.core.thinInstanceCount = n;
        this.halo.thinInstanceCount = n;
        this.core.thinInstanceBufferUpdated('matrix');
        this.halo.thinInstanceBufferUpdated('matrix');
    }
}
