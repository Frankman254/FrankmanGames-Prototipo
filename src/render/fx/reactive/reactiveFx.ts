// Efectos reactivos al audio, EXPERIMENTALES (VIBRIX-VFX-01). Solo los monta
// el laboratorio de desarrollo `vibrixlab.html`; ningún mapa de producción los
// usa. Leen `ReactiveAudio` (src/audio/analysis/) y nunca escriben en la
// simulación.
//
// Cada efecto tiene una forma base que no depende del audio (el indicador de
// juego) y una capa reactiva que solo suma. Con `enabled = false` o en silencio
// queda la base exacta.
//
// Ideas de Vibrix (`LiveWallpaperAnimeGlitch`, commit 3af06354, del creador y
// sin licencia pública), reescritas para Babylon: espectro circular
// (`src/features/spectrum/runtime/CircularSpectrum.ts`), ondas de choque por
// golpe con enfriamiento (`src/features/spectrum/runtime/spectrumFrameEffects.ts`).
import {
    Color3,
    Color4,
    Matrix,
    Mesh,
    MeshBuilder,
    ParticleSystem,
    PointLight,
    Quaternion,
    Vector3,
    type Scene,
    type StandardMaterial,
} from '@babylonjs/core';
import { sampleLogSpectrum } from '../../../audio/analysis/signals';
import type { ReactiveAudio } from '../../../audio/analysis/reactiveAudio';
import type { Rgb } from '../../../world/dayNight';
import { glowMaterial, softDot, trail } from '../particles';
import { lodFor, lodWeight, modulate, RingPool, ringShape, type ReactiveLod } from './reactiveLogic';

export interface ReactiveFx {
    /** Capa reactiva encendida (la base se ve siempre). */
    enabled: boolean;
    update(dt: number, cameraPos: Vector3): void;
    /** Partículas vivas (para medir). */
    particles(): number;
    dispose(): void;
}

function ring(scene: Scene, name: string, diameter: number, thickness: number, mat: StandardMaterial): Mesh {
    const m = MeshBuilder.CreateTorus(name, { diameter, thickness, tessellation: 48 }, scene);
    m.material = mat;
    m.isPickable = false;
    return m;
}

// ───────────────────────────── VFX-01 · portal ─────────────────────────────

const PORTAL_BARS = 64;

/**
 * Portal reactivo: contorno fijo (indicador), espectro circular de la música
 * en barras instanciadas (1 draw call) y ondas que salen en cada golpe.
 */
export class ReactivePortalFx implements ReactiveFx {
    enabled = true;
    private readonly root: Mesh;
    private readonly bars: Mesh;
    private readonly barMatrices = new Float32Array(PORTAL_BARS * 16);
    private readonly levels = new Float32Array(PORTAL_BARS);
    private readonly shown = new Float32Array(PORTAL_BARS);
    private readonly core: Mesh;
    private readonly coreMat: StandardMaterial;
    private readonly ringMeshes: Mesh[] = [];
    private readonly ringMats: StandardMaterial[] = [];
    private readonly pool = new RingPool(6, 1.1, 0.18);
    private time = 0;
    private sinceBars = 0;
    private readonly tmpS = new Vector3();
    private readonly tmpP = new Vector3();
    private readonly tmpQ = new Quaternion();
    private readonly tmpM = new Matrix();

    constructor(
        scene: Scene,
        private readonly audio: ReactiveAudio,
        at: Vector3,
        private readonly radius = 1.6,
        color: Rgb = [0.35, 0.85, 1],
    ) {
        this.root = new Mesh('vfxPortal', scene);
        this.root.position.copyFrom(at);
        // De pie: el aro en el plano XY.
        this.root.rotation.x = Math.PI / 2;

        const outline = ring(scene, 'vfxPortalOutline', radius * 2, 0.07, glowMaterial(scene, 'vfxPortalOutlineMat', color, 0.9));
        outline.parent = this.root;

        this.coreMat = glowMaterial(scene, 'vfxPortalCoreMat', [color[0] * 0.5, color[1] * 0.4, color[2] * 0.9], 0.3);
        this.core = MeshBuilder.CreateDisc('vfxPortalCore', { radius: radius * 0.92, tessellation: 48 }, scene);
        this.core.material = this.coreMat;
        this.core.rotation.x = Math.PI / 2;
        this.core.parent = this.root;
        this.core.isPickable = false;

        this.bars = MeshBuilder.CreateBox('vfxPortalBars', { width: 0.05, height: 1, depth: 0.05 }, scene);
        this.bars.material = glowMaterial(scene, 'vfxPortalBarsMat', color, 0.85);
        this.bars.parent = this.root;
        this.bars.isPickable = false;
        this.bars.thinInstanceSetBuffer('matrix', this.barMatrices, 16, false);
        this.bars.alwaysSelectAsActiveMesh = true;

        for (let i = 0; i < this.pool.rings.length; i++) {
            const mat = glowMaterial(scene, `vfxPortalWaveMat${i}`, color, 0);
            const m = ring(scene, `vfxPortalWave${i}`, radius * 2, 0.04, mat);
            m.parent = this.root;
            m.setEnabled(false);
            this.ringMeshes.push(m);
            this.ringMats.push(mat);
        }
        this.writeBars(0);
    }

    private writeBars(time: number): void {
        for (let i = 0; i < PORTAL_BARS; i++) {
            const a = (i / PORTAL_BARS) * Math.PI * 2;
            // Base sin audio: respiración lenta, siempre visible.
            const base = 0.12 + 0.04 * Math.sin(time * 1.3 + a * 3);
            const len = base + this.shown[i]! * 0.9;
            const r = this.radius + 0.06 + len / 2;
            this.tmpP.set(Math.cos(a) * r, 0, Math.sin(a) * r);
            this.tmpS.set(1, len, 1);
            // La barra (eje Y) apunta hacia fuera del aro, en el plano XZ local.
            Quaternion.FromEulerAnglesToRef(0, -a, -Math.PI / 2, this.tmpQ);
            Matrix.ComposeToRef(this.tmpS, this.tmpQ, this.tmpP, this.tmpM);
            this.tmpM.copyToArray(this.barMatrices, i * 16);
        }
        this.bars.thinInstanceBufferUpdated('matrix');
    }

    update(dt: number, cameraPos: Vector3): void {
        this.time += dt;
        const lod: ReactiveLod = this.enabled ? lodFor(Vector3.Distance(cameraPos, this.root.position)) : 'off';
        const w = lodWeight(lod);
        const sig = this.audio.signals('ambiente');

        // Espectro: a 30 Hz de cerca, a 15 Hz en LOD reducido, nada lejos.
        this.sinceBars += dt;
        const barInterval = lod === 'reduced' ? 1 / 15 : 1 / 30;
        if (this.sinceBars >= barInterval) {
            this.sinceBars = 0;
            if (w > 0) sampleLogSpectrum(this.audio.spectrum('ambiente'), this.audio.sampleRate('ambiente'), 40, 10000, this.levels);
            else this.levels.fill(0);
            // Caída suave de las barras (subida inmediata).
            for (let i = 0; i < PORTAL_BARS; i++) {
                const target = this.levels[i]! * w;
                const cur = this.shown[i]!;
                this.shown[i] = target > cur ? target : cur + (target - cur) * 0.35;
            }
            this.writeBars(this.time);
        }

        this.coreMat.alpha = modulate(0.3, sig.envelope * w, 0.35, this.enabled);
        this.core.rotation.y += dt * modulate(0.3, sig.low * w, 1.2, this.enabled);

        this.pool.update(dt, sig.pulses, 0.4 + 0.6 * sig.envelope, this.enabled && lod === 'full');
        for (let i = 0; i < this.pool.rings.length; i++) {
            const r = this.pool.rings[i]!;
            const m = this.ringMeshes[i]!;
            if (r.age < 0) {
                m.setEnabled(false);
                continue;
            }
            const { t, alpha } = ringShape(r.age, this.pool.lifeSec);
            m.setEnabled(true);
            const s = 1 + t * 0.8;
            m.scaling.set(s, 1, s);
            this.ringMats[i]!.alpha = alpha * (0.35 + 0.5 * r.power);
        }
    }

    particles(): number {
        return 0;
    }

    dispose(): void {
        this.root.dispose(false, true);
    }
}

// ─────────────────────── VFX-02 · Remolino de brasas ───────────────────────

export interface SpellWaveDef {
    /** Radio del área del hechizo (de `data/rpg/spells.json`, solo lectura). */
    areaRadius: number;
    /** Anillo de lanzamiento del perfil visual (`data/spell-fx.json`, solo lectura). */
    ringColor: Rgb;
    ringAlpha: number;
    ringSeconds: number;
    emberColor: Rgb;
    emberCore: Rgb;
}

/**
 * Remolino de brasas con onda reactiva a su propio sonido (bus de efectos):
 * - base: anillo del área con el radio real y la duración del perfil (el
 *   indicador; no cambia con el audio);
 * - reactivo: aura de brasas cuyo ritmo sigue la envolvente del sonido y ondas
 *   internas en cada golpe. Las ondas nunca pasan del radio del área: el
 *   efecto no puede mentir sobre el alcance.
 */
export class ReactiveSpellWaveFx implements ReactiveFx {
    enabled = true;
    private readonly root: Mesh;
    private readonly area: Mesh;
    private readonly areaMat: StandardMaterial;
    private readonly glow: Mesh;
    private readonly glowMat: StandardMaterial;
    private readonly aura: ParticleSystem;
    private readonly waves: Mesh[] = [];
    private readonly waveMats: StandardMaterial[] = [];
    private readonly pool = new RingPool(5, 0.45, 0.08);
    private age = Infinity;
    private readonly auraBase = 24;

    constructor(
        scene: Scene,
        private readonly audio: ReactiveAudio,
        at: Vector3,
        private readonly def: SpellWaveDef,
    ) {
        this.root = new Mesh('vfxSpell', scene);
        this.root.position.copyFrom(at);
        const d = def.areaRadius * 2;
        this.areaMat = glowMaterial(scene, 'vfxSpellAreaMat', def.ringColor, 0);
        this.area = ring(scene, 'vfxSpellArea', d, 0.08, this.areaMat);
        this.area.parent = this.root;
        this.area.position.y = 0.04;
        this.glowMat = glowMaterial(scene, 'vfxSpellGlowMat', def.ringColor, 0, true);
        this.glow = MeshBuilder.CreateDisc('vfxSpellGlow', { radius: def.areaRadius, tessellation: 48 }, scene);
        this.glow.material = this.glowMat;
        this.glow.rotation.x = Math.PI / 2;
        this.glow.position.y = 0.03;
        this.glow.parent = this.root;
        for (let i = 0; i < this.pool.rings.length; i++) {
            const mat = glowMaterial(scene, `vfxSpellWaveMat${i}`, def.emberCore, 0);
            const m = ring(scene, `vfxSpellWave${i}`, d, 0.05, mat);
            m.parent = this.root;
            m.position.y = 0.05;
            m.setEnabled(false);
            this.waves.push(m);
            this.waveMats.push(mat);
        }
        this.aura = trail(scene, 'vfxSpellAura', this.root, {
            rate: 30,
            count: 0,
            color: def.emberColor,
            core: def.emberCore,
            radius: def.areaRadius * 0.5,
            upward: true,
            speed: [0.6, 1.8],
            gravity: 1.5,
            life: [0.5, 0.9],
            size: [0.08, 0.2],
        });
        // El cupo no crece con el audio: tope fijo.
        this.aura.emitRate = 0;
        for (const m of [this.area, this.glow]) m.isPickable = false;
    }

    /** Dispara la parte visual (la simulación decide el golpe, aquí solo se ve). */
    cast(): void {
        this.age = 0;
        this.pool.clear();
    }

    get active(): boolean {
        return this.age < this.def.ringSeconds + 0.6;
    }

    update(dt: number, cameraPos: Vector3): void {
        this.age += dt;
        const lod: ReactiveLod = this.enabled ? lodFor(Vector3.Distance(cameraPos, this.root.position)) : 'off';
        const w = lodWeight(lod);
        const sig = this.audio.signals('efectos');
        const live = this.age < this.def.ringSeconds;
        const tail = this.active;

        // Base: anillo del área con la duración del perfil, idéntico con o sin audio.
        const k = Math.min(1, this.age / this.def.ringSeconds);
        this.areaMat.alpha = live ? this.def.ringAlpha * (1 - k * k) : 0;
        this.area.setEnabled(live);

        // Reactivo: brillo del área, aura y ondas internas.
        const env = sig.envelope * w;
        this.glowMat.alpha = tail ? modulate(0, env, 0.22, this.enabled) : 0;
        this.glow.setEnabled(this.glowMat.alpha > 0.001);
        this.aura.emitRate = tail ? modulate(this.auraBase * 0.25, env, this.auraBase, this.enabled) * (live ? 1 : 0.3) : 0;

        this.pool.update(dt, sig.pulses, 0.5 + 0.5 * sig.envelope, this.enabled && tail && lod !== 'off');
        for (let i = 0; i < this.pool.rings.length; i++) {
            const r = this.pool.rings[i]!;
            const m = this.waves[i]!;
            if (r.age < 0) {
                m.setEnabled(false);
                continue;
            }
            const { t, alpha } = ringShape(r.age, this.pool.lifeSec);
            m.setEnabled(true);
            // Del 15 % al 100 % del radio del área: nunca más allá.
            const s = 0.15 + 0.85 * t;
            m.scaling.set(s, 1, s);
            this.waveMats[i]!.alpha = alpha * 0.8 * r.power;
        }
    }

    particles(): number {
        return this.aura.getActiveCount();
    }

    dispose(): void {
        this.aura.dispose();
        this.root.dispose(false, true);
    }
}

// ─────────────────── VFX-03 · motas de Villa Raspadura ───────────────────

/**
 * Ambiente sutil de Villa Raspadura: motas cálidas del color de los faroles
 * (`data/lighting.json` → `lamps.color`) y un farol que respira con la música
 * del pueblo. Variación máxima ±20 %: se nota, no distrae.
 */
export class ReactiveTownMotesFx implements ReactiveFx {
    enabled = true;
    private readonly motes: ParticleSystem;
    private readonly lamp: PointLight;
    private readonly baseRate = 40;
    private readonly baseSize: [number, number] = [0.05, 0.11];

    constructor(
        scene: Scene,
        private readonly audio: ReactiveAudio,
        private readonly center: Vector3,
        halfSize: number,
        lampColor: Rgb,
    ) {
        const ps = new ParticleSystem('vfxMotes', 220, scene);
        ps.particleTexture = softDot(scene);
        ps.blendMode = ParticleSystem.BLENDMODE_ADD;
        ps.emitter = center.clone();
        ps.minEmitBox = new Vector3(-halfSize, 0.3, -halfSize);
        ps.maxEmitBox = new Vector3(halfSize, 2.2, halfSize);
        ps.direction1 = new Vector3(-0.1, 0.25, -0.1);
        ps.direction2 = new Vector3(0.1, 0.5, 0.1);
        ps.minEmitPower = 0.1;
        ps.maxEmitPower = 0.3;
        ps.minLifeTime = 3;
        ps.maxLifeTime = 5;
        ps.gravity.set(0, 0.02, 0);
        ps.color1 = new Color4(lampColor[0], lampColor[1], lampColor[2], 0.7);
        ps.color2 = new Color4(1, 0.9, 0.7, 0.5);
        ps.colorDead = new Color4(lampColor[0], lampColor[1], lampColor[2], 0);
        ps.minSize = this.baseSize[0];
        ps.maxSize = this.baseSize[1];
        ps.emitRate = this.baseRate;
        ps.updateSpeed = 1 / 60;
        ps.start();
        this.motes = ps;
        this.lamp = new PointLight('vfxLamp', center.add(new Vector3(0, 2.6, 0)), scene);
        this.lamp.diffuse = new Color3(...lampColor);
        this.lamp.specular = Color3.Black();
        this.lamp.range = 14;
        this.lamp.intensity = 0.9;
    }

    update(_dt: number, cameraPos: Vector3): void {
        const w = this.enabled ? lodWeight(lodFor(Vector3.Distance(cameraPos, this.center))) : 0;
        const sig = this.audio.signals('ambiente');
        const env = sig.envelope * w;
        this.motes.emitRate = modulate(this.baseRate, env, this.baseRate * 0.2, this.enabled);
        this.motes.maxSize = modulate(this.baseSize[1], env, this.baseSize[1] * 0.2, this.enabled);
        this.lamp.intensity = modulate(0.9, (sig.low * 0.6 + sig.pulse * 0.4) * w, 0.18, this.enabled);
    }

    particles(): number {
        return this.motes.getActiveCount();
    }

    dispose(): void {
        this.motes.dispose();
        this.lamp.dispose();
    }
}

// ───────────────────── auras de criaturas (para medir) ─────────────────────

/**
 * Auras reactivas de muchas criaturas con una sola malla instanciada: el coste
 * no crece en draw calls. LOD: lejos se congelan en su base y no leen audio.
 */
export class ReactiveAuras implements ReactiveFx {
    enabled = true;
    private readonly mesh: Mesh;
    private matrices = new Float32Array(0);
    private positions: Vector3[] = [];
    private readonly tmpM = new Matrix();
    private time = 0;
    /** Criaturas que leyeron audio en el último fotograma (para medir el LOD). */
    reactiveCount = 0;

    constructor(
        scene: Scene,
        private readonly audio: ReactiveAudio,
        color: Rgb = [1, 0.45, 0.2],
    ) {
        this.mesh = MeshBuilder.CreateTorus('vfxAuras', { diameter: 1.4, thickness: 0.05, tessellation: 32 }, scene);
        this.mesh.material = glowMaterial(scene, 'vfxAurasMat', color, 0.6);
        this.mesh.isPickable = false;
        this.mesh.alwaysSelectAsActiveMesh = true;
        this.setPositions([]);
    }

    setPositions(ps: Vector3[]): void {
        this.positions = ps.map((p) => p.clone());
        this.matrices = new Float32Array(Math.max(1, ps.length) * 16);
        this.mesh.thinInstanceSetBuffer('matrix', this.matrices, 16, false);
        this.mesh.thinInstanceCount = ps.length;
        this.mesh.setEnabled(ps.length > 0);
    }

    update(dt: number, cameraPos: Vector3): void {
        this.time += dt;
        const sig = this.audio.signals('efectos');
        let reactive = 0;
        for (let i = 0; i < this.positions.length; i++) {
            const p = this.positions[i]!;
            const w = this.enabled ? lodWeight(lodFor(Vector3.Distance(cameraPos, p))) : 0;
            if (w > 0) reactive++;
            const s = modulate(1 + 0.03 * Math.sin(this.time * 2 + i), sig.envelope * w, 0.35, this.enabled);
            Matrix.ScalingToRef(s, 1, s, this.tmpM);
            this.tmpM.setTranslationFromFloats(p.x, 0.05, p.z);
            this.tmpM.copyToArray(this.matrices, i * 16);
        }
        this.reactiveCount = reactive;
        if (this.positions.length) this.mesh.thinInstanceBufferUpdated('matrix');
    }

    particles(): number {
        return 0;
    }

    dispose(): void {
        this.mesh.dispose(false, true);
    }
}
