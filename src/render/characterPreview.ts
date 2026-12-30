// UI-06: el personaje en 3D dentro de la mochila, con lo que lleva puesto, respirando y con
// gestos de reposo tranquilos (`restGestures.ts`); se gira arrastrando. Lienzo y motor propios (pequeños) para no
// tocar la escena del mundo: sólo dibuja mientras la mochila está abierta y a 30 FPS como mucho.
// El aspecto sale de `playerLookSpec`, el mismo que usa la vista del mundo. La creación de
// personaje usa la misma vista con `creationLookSpec` (clase, sexo y aspecto elegidos).
import {
    ArcRotateCamera,
    Color3,
    Color4,
    DirectionalLight,
    Engine,
    HemisphericLight,
    MeshBuilder,
    StandardMaterial,
    Texture,
    Mesh,
    VertexData,
    Scene,
    Vector3,
} from '@babylonjs/core';
import { tr } from '../i18n';
import stoneAlbedo from '/assets/textures/surfaces/piedra_clara.png?url';
import stoneNormal from '/assets/textures/surfaces/piedra_clara_normal.png?url';
import { disposeWhenSettled } from './disposeWhenSettled';
import { AssetCache } from './assetCache';
import { giveTurn, loadsFirst } from './modelContainer';
import type { PreviewMotion } from '../world/previewMotion';
import { WAVE } from './characters/restGestures';
import { createCharacter, type CharacterModel } from './characters/characterModel';
import type { PlayerChars, PlayerLookSpec } from './characters/playerLook';
import { deferProgramDelete } from './deferProgramDelete';
import { useSharedGpuPath } from './gpuPath';

const FRAME_MS = 1000 / 30;
/** Cada cuánto saluda en el vestíbulo (segundos, con algo de azar). */
const WAVE_EVERY = 18;
/** Fundido entre movimientos: más largo que en combate, que aquí se mira de cerca. */
const BLEND_SECONDS = 0.35;
/** El golpe y el hechizo van al ritmo del combate (medio segundo): aquí se enseñan despacio. */
const SHOW_SPEED: Readonly<Record<'attack' | 'cast', number>> = { attack: 0.3, cast: 0.45 };
/** De frente, algo girado para que se vea el volumen. */
const FRONT_ALPHA = 0.35;
/** Segundos sin tocarlo tras los que vuelve poco a poco al frente. */
const RETURN_AFTER = 4;
/** Lo que se queda enseñando el peinado por detrás, algo de lado. */
const BACK_SECONDS = 2.6;
const BACK_ALPHA = FRONT_ALPHA + Math.PI * 0.86;
/** Inclinación de la cámara: de cerca baja a la altura de los ojos. */
const BETA = { body: 1.42, hair: 1.46, face: 1.54 } as const;

let activePreview: CharacterPreview | null = null;

export class CharacterPreview {
    readonly canvas: HTMLCanvasElement;
    get element(): HTMLElement {
        return this.canvas;
    }
    private readonly engine: Engine;
    private readonly scene: Scene;
    private readonly camera: ArcRotateCamera;
    private readonly cache: AssetCache;
    private model: CharacterModel | null = null;
    /** Modelo nuevo que carga oculto; sustituye a `model` cuando está listo. */
    private pending: CharacterModel | null = null;
    /** El último modelo pedido: uno más viejo que termine de cargar ya no se enseña. */
    private latest: CharacterModel | null = null;
    private key = '';
    private meshKey = '';
    private shownMeshKey = '';
    /** Medidas para QA (REB-12): modelos rehechos, recoloreados y lo que tardó el último. */
    readonly stats = { builds: 0, recolors: 0, lastBuildMs: 0, lastRecolorMs: 0 };
    private running = false;
    private last = 0;
    private acc = 0;
    private nextWave = WAVE_EVERY;
    /** Movimiento elegido (creación): caminar y correr siguen hasta que se pida otro. */
    private motionNow: PreviewMotion = 'idle';
    private dragging = false;
    private sinceDrag = RETURN_AFTER;
    /** Segundos que le quedan de espaldas (`showBack`). */
    private backFor = 0;
    /** Encuadre: el cuerpo entero o la cabeza (creación: pestañas de cara y pelo). */
    private focusPart: 'body' | 'face' | 'hair' = 'body';
    private hasShowcase = false;
    private modelHeight = 1.9;
    /** Cuadros dibujados desde que se abrió (para medir). */
    frames = 0;
    /** La que está dibujando ahora (para las pruebas en Electron, también en `window.__charPreview`). */
    static get active(): CharacterPreview | null {
        return activePreview;
    }
    static set active(p: CharacterPreview | null) {
        activePreview = p;
        (globalThis as { __charPreview?: CharacterPreview | null }).__charPreview = p;
    }

    constructor(
        private readonly chars: PlayerChars,
        /** Qué personaje enseñar (null: ninguno todavía). */
        private readonly spec: () => PlayerLookSpec | null,
    ) {
        this.canvas = document.createElement('canvas');
        this.canvas.className = 'doll-3d';
        this.canvas.setAttribute('aria-label', tr('Tu personaje (arrastra para girarlo)'));
        this.canvas.setAttribute('aria-busy', 'true');
        this.engine = new Engine(this.canvas, true, { alpha: true, premultipliedAlpha: false, stencil: false }, true);
        useSharedGpuPath(this.engine);
        deferProgramDelete(this.engine._gl);
        this.scene = new Scene(this.engine);
        this.scene.clearColor = new Color4(0, 0, 0, 0);
        // Sin picking: el giro lo lleva `bindDrag`. Además así el lienzo no se vuelve enfocable
        // (Babylon le pone `tabIndex` y salía un marco de foco dorado al pincharlo).
        this.scene.detachControl();
        this.canvas.removeAttribute('tabindex');
        this.cache = new AssetCache(this.scene, chars.assets);
        loadsFirst(this.scene);
        // +X local del modelo = hacia delante; alfa 0 pone la cámara delante de él.
        this.camera = new ArcRotateCamera('preview', FRONT_ALPHA, 1.42, 4.6, new Vector3(0, 0.95, 0), this.scene);
        this.camera.lowerBetaLimit = 1.0;
        this.camera.upperBetaLimit = 1.7;
        this.camera.fov = 0.6;
        // De cerca (pestaña Cara) la cabeza queda a menos de un metro.
        this.camera.minZ = 0.1;
        const sky = new HemisphericLight('previewSky', new Vector3(0.1, 1, 0.2), this.scene);
        sky.intensity = 0.85;
        sky.groundColor = new Color3(0.32, 0.28, 0.26);
        const key = new DirectionalLight('previewKey', new Vector3(-0.6, -0.7, -0.35), this.scene);
        key.intensity = 1.05;
        key.diffuse = new Color3(1, 0.94, 0.86);
        const rim = new DirectionalLight('previewRim', new Vector3(0.5, -0.2, 0.8), this.scene);
        rim.intensity = 0.45;
        rim.diffuse = new Color3(0.75, 0.82, 1);
        this.bindDrag();
    }

    /** Arrastrar gira el personaje (sólo en horizontal); doble clic vuelve al frente. */
    private bindDrag(): void {
        let lastX = 0;
        this.canvas.addEventListener('pointerdown', (e) => {
            this.dragging = true;
            this.backFor = 0;
            lastX = e.clientX;
            this.canvas.setPointerCapture(e.pointerId);
        });
        this.canvas.addEventListener('pointermove', (e) => {
            if (!this.dragging) return;
            this.camera.alpha -= (e.clientX - lastX) * 0.012;
            lastX = e.clientX;
        });
        const end = (e: PointerEvent): void => {
            this.dragging = false;
            if (this.canvas.hasPointerCapture(e.pointerId)) this.canvas.releasePointerCapture(e.pointerId);
        };
        this.canvas.addEventListener('pointerup', end);
        this.canvas.addEventListener('pointercancel', end);
        this.canvas.addEventListener('dblclick', () => (this.camera.alpha = FRONT_ALPHA));
    }

    /** Enseña la espalda un momento (peinados) y vuelve solo al frente. */
    showBack(): void {
        this.backFor = BACK_SECONDS;
    }

    /** Gira el personaje (radianes; positivo, hacia la derecha) como si se arrastrara. */
    turn(rad: number): void {
        this.camera.alpha -= rad;
        this.backFor = 0;
        this.sinceDrag = 0;
    }

    /**
     * Pone al día el personaje (REB-12). Si sólo cambiaron los colores, lo vuelve a teñir sin
     * rehacer la malla. Si hay que rehacerla, el modelo nuevo carga oculto y sustituye al viejo
     * cuando está listo: no hay cuadros vacíos entre uno y otro.
     */
    refresh(): void {
        const spec = this.spec();
        if (!spec || spec.key === this.key) return;
        const t0 = performance.now();
        this.key = spec.key;
        const target = this.pending ?? this.model;
        if (target?.setColors && spec.meshKey === this.meshKey) {
            target.setColors(spec.colors);
            this.stats.recolors++;
            this.stats.lastRecolorMs = performance.now() - t0;
            return;
        }
        this.pending?.dispose();
        this.pending = null;
        // Vuelve a lo que ya se ve antes de que cargara el otro: basta con teñirlo.
        if (this.model?.setColors && spec.meshKey === this.shownMeshKey) {
            this.meshKey = spec.meshKey;
            this.latest = this.model;
            this.canvas.setAttribute('aria-busy', 'false');
            this.model.setColors(spec.colors);
            this.stats.recolors++;
            this.stats.lastRecolorMs = performance.now() - t0;
            return;
        }
        this.meshKey = spec.meshKey;
        this.canvas.setAttribute('aria-busy', 'true');
        const m = createCharacter(
            this.scene,
            spec.assetId,
            'player',
            spec.entry,
            { ...this.chars.animation, blendSeconds: BLEND_SECONDS },
            this.cache,
            spec.palette,
            spec.look,
            spec.colors,
        );
        m.play(this.motionNow === 'walk' || this.motionNow === 'run' ? this.motionNow : 'idle');
        this.latest = m;
        const frame = (): void => {
            if (this.model !== m) return;
            // Encuadre según la altura de referencia (sin la altura elegida): así un personaje
            // alto llena más el marco y uno bajo menos. Con la altura ya escalada el encuadre la
            // anulaba y no se notaba (CLA-CR1).
            const sy = spec.look?.bodyScale?.[0] ?? 1;
            this.modelHeight = Math.max(1.2, (m.height || 1.9) / sy);
            const [y, r] = this.framing();
            this.camera.target.set(0, y, 0);
            this.camera.radius = r;
        };
        const show = (): void => {
            if (this.latest !== m || this.model === m) return;
            const old = this.model;
            this.pending = null;
            this.model = m;
            this.shownMeshKey = spec.meshKey;
            m.root.setEnabled(true);
            if (old !== m) old?.dispose();
            frame();
            this.stats.builds++;
            this.stats.lastBuildMs = performance.now() - t0;
        };
        // Babylon no mueve las animaciones mientras quedan texturas por cargar: hasta el cuadro
        // siguiente el modelo está con los brazos en cruz, y no se enseña.
        const whenPosed = (then: () => void): void => {
            let loaded = false;
            const wait = this.scene.onAfterRenderObservable.add(() => {
                if (loaded) {
                    this.scene.onAfterRenderObservable.remove(wait);
                    then();
                } else loaded = this.scene.getWaitingItemsCount() === 0;
            });
        };
        const markReady = (): void => {
            if (this.latest === m) this.canvas.setAttribute('aria-busy', 'false');
            giveTurn();
        };
        if (this.model && m.ready) {
            // El viejo sigue a la vista mientras el nuevo carga.
            m.root.setEnabled(false);
            this.pending = m;
            const swap = (): void =>
                whenPosed(() => {
                    show();
                    markReady();
                });
            void m.ready.then(swap, swap);
        } else {
            show();
            if (m.ready) {
                m.root.setEnabled(false);
                const reveal = (): void =>
                    whenPosed(() => {
                        if (this.model === m) m.root.setEnabled(true);
                        frame();
                        markReady();
                    });
                void m.ready.then(reveal, reveal);
            } else markReady();
        }
    }

    /** Disco de piedra y latón, con la rosa de los vientos del Istmo. Sólo en el vestíbulo. */
    showcase(): void {
        if (this.hasShowcase) return;
        this.hasShowcase = true;
        const soft = new DirectionalLight('showcaseSoft', new Vector3(-1, -0.35, 0.25), this.scene);
        soft.intensity = 0.52;
        soft.diffuse = new Color3(1, 0.96, 0.88);
        const material = (name: string, color: string, shine: number): StandardMaterial => {
            const mat = new StandardMaterial(name, this.scene);
            mat.diffuseColor = Color3.FromHexString(color);
            mat.specularColor = new Color3(shine, shine * 0.8, shine * 0.6);
            mat.specularPower = 40;
            return mat;
        };
        const stone = material('showcaseStone', '#b6a58a', 0.09);
        stone.diffuseTexture = new Texture(stoneAlbedo, this.scene);
        const normal = new Texture(stoneNormal, this.scene);
        normal.level = 0.25;
        stone.bumpTexture = normal;
        const side = material('showcaseSide', '#39352d', 0.12);
        const brass = material('showcaseBrass', '#ba8d4e', 0.48);
        const pale = material('showcaseInlay', '#d7b879', 0.24);
        const dark = material('showcaseInlayDark', '#795a36', 0.22);
        pale.backFaceCulling = dark.backFaceCulling = false;
        const layer = (
            name: string,
            top: number,
            bottom: number,
            height: number,
            y: number,
            mat: StandardMaterial,
        ): void => {
            const m = MeshBuilder.CreateCylinder(
                name,
                { diameterTop: top, diameterBottom: bottom, height, tessellation: 48 },
                this.scene,
            );
            m.position.y = y;
            m.material = mat;
            m.isPickable = false;
        };
        layer('showcaseBase', 1.76, 1.61, 0.13, -0.3, side);
        layer('showcaseRim', 1.8, 1.76, 0.035, -0.22, brass);
        layer('showcaseBody', 1.68, 1.8, 0.15, -0.13, stone);
        layer('showcaseTop', 1.72, 1.67, 0.05, -0.03, stone);
        for (const radius of [0.59, 0.78]) {
            const ring = MeshBuilder.CreateTorus(
                'showcaseRing',
                { diameter: radius * 2, thickness: 0.012, tessellation: 64 },
                this.scene,
            );
            ring.position.y = -0.002;
            ring.material = brass;
            ring.isPickable = false;
        }
        // Ocho puntas, partida cada una en dos facetas. El calado queda enrasado con la piedra.
        for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4;
            const radius = i % 2 ? 0.37 : 0.53;
            const tip = [Math.cos(a) * radius, Math.sin(a) * radius];
            const center = [Math.cos(a) * 0.14, Math.sin(a) * 0.14];
            for (const sign of [-1, 1]) {
                const flank = [Math.cos(a + sign * 0.43) * 0.25, Math.sin(a + sign * 0.43) * 0.25];
                const mesh = new Mesh('showcaseCompass', this.scene);
                const geometry = new VertexData();
                geometry.positions = [
                    center[0]!,
                    0.006,
                    center[1]!,
                    tip[0]!,
                    0.006,
                    tip[1]!,
                    flank[0]!,
                    0.006,
                    flank[1]!,
                ];
                geometry.indices = sign > 0 ? [0, 2, 1] : [0, 1, 2];
                geometry.normals = [0, 1, 0, 0, 1, 0, 0, 1, 0];
                geometry.applyToMesh(mesh);
                mesh.material = sign > 0 ? pale : dark;
                mesh.isPickable = false;
            }
        }
    }

    /** Altura del objetivo y distancia de la cámara para el encuadre actual. */
    private framing(): [number, number] {
        const hgt = this.modelHeight;
        return this.focusPart === 'face'
            ? [hgt * 0.87, hgt * 0.62]
            : this.focusPart === 'hair'
              ? [hgt * 0.8, hgt * 0.95]
              : this.hasShowcase
                ? [hgt * 0.37, hgt * 2.25]
                : [hgt * 0.5, hgt * 2.2];
    }

    /** Acerca la cámara a la cabeza o la vuelve al cuerpo entero (con transición). */
    focus(part: 'body' | 'face' | 'hair'): void {
        this.focusPart = part;
    }

    /** Enseña un movimiento. Caminar y correr no paran; los demás vuelven solos al reposo. */
    motion(kind: PreviewMotion): void {
        const m = this.model;
        this.motionNow = kind;
        this.nextWave = WAVE_EVERY;
        if (!m) return;
        m.stopGesture?.();
        if (kind === 'wave') {
            m.play('idle');
            m.restGesture?.(WAVE.id);
            this.motionNow = 'idle';
        } else if (kind === 'attack' || kind === 'cast') m.play(kind, { restart: true, speed: SHOW_SPEED[kind] });
        else m.play(kind);
    }

    /** Velocidad (m/s) a la que el clip en curso va a su ritmo natural. */
    private stride(m: CharacterModel): number {
        const run = m.runSpeed ?? 0;
        if (m.state === 'run') return run;
        if (m.state === 'walk') return m.walkSpeed ?? run * (m.clipSeconds('run') / m.clipSeconds('walk'));
        return 0;
    }

    start(): void {
        if (this.running) return;
        this.running = true;
        CharacterPreview.active = this;
        this.frames = 0;
        this.last = performance.now();
        this.acc = 0;
        this.refresh();
        this.engine.runRenderLoop(() => this.tick());
    }

    stop(): void {
        if (!this.running) return;
        this.running = false;
        if (CharacterPreview.active === this) CharacterPreview.active = null;
        this.engine.stopRenderLoop();
    }

    /** Un paso de giro hacia `alpha`, por el lado más corto. */
    private turnTowards(alpha: number, step: number): void {
        const d = Math.atan2(Math.sin(alpha - this.camera.alpha), Math.cos(alpha - this.camera.alpha));
        this.camera.alpha += d * Math.min(1, step);
    }

    private tick(): void {
        const now = performance.now();
        this.acc += now - this.last;
        this.last = now;
        if (this.acc < FRAME_MS) return;
        // El rectángulo incluye el zoom de la interfaz: en 4K automático (200 %) el
        // canvas necesita dibujar el doble de píxeles, no escalar un render de 1080p.
        const { width: w, height: h } = this.canvas.getBoundingClientRect();
        if (w === 0 || h === 0) return;
        const dt = Math.min(this.acc, 100) / 1000;
        this.acc = 0;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cw = Math.round(w * dpr);
        const chh = Math.round(h * dpr);
        if (this.canvas.width !== cw || this.canvas.height !== chh) {
            this.engine.setSize(cw, chh);
        }
        // Tras girarlo a mano, vuelve solo al frente (por el lado más corto).
        if (this.dragging) this.sinceDrag = 0;
        else if (this.backFor > 0) {
            // Mientras carga el peinado nuevo no corre el tiempo.
            if (!this.pending) this.backFor -= dt;
            this.turnTowards(BACK_ALPHA, dt * 5);
            if (this.backFor <= 0) this.sinceDrag = RETURN_AFTER;
        } else if ((this.sinceDrag += dt) > RETURN_AFTER) this.turnTowards(FRONT_ALPHA, dt * 2.5);
        // Transición suave hacia el encuadre pedido.
        const [ty, tr] = this.framing();
        const k = Math.min(1, dt * 6);
        this.camera.target.y += (ty - this.camera.target.y) * k;
        this.camera.radius += (tr - this.camera.radius) * k;
        this.camera.beta += (BETA[this.focusPart] - this.camera.beta) * k;
        const m = this.model;
        if (m) {
            if (m.state === 'attack' || m.state === 'cast') {
                if (m.finished) m.play((this.motionNow = 'idle'));
            }
            if (this.hasShowcase && this.motionNow === 'idle' && (this.nextWave -= dt) <= 0) {
                this.motion('wave');
                this.nextWave = WAVE_EVERY + Math.random() * 8;
            }
            m.update(dt, this.stride(m));
        }
        this.scene.render();
        this.frames++;
    }

    dispose(): void {
        this.stop();
        giveTurn();
        this.pending?.dispose();
        this.pending = null;
        this.model?.dispose();
        this.model = null;
        this.canvas.remove();
        disposeWhenSettled(this.scene, this.engine);
    }
}
