// HADA-01: hada guía (modelo de CDX-HADA-01). Vuela junto al hombro del personaje, le da luz y,
// al fijar objetivo, cambia de color y se posa sobre el enemigo. Sólo render.
import {
    DynamicTexture,
    Mesh,
    MeshBuilder,
    StandardMaterial,
    TransformNode,
    type AnimationGroup,
    type InstantiatedEntries,
    type Material,
    type Scene,
} from '@babylonjs/core';
import { FAIRY } from './fairyData';
import {
    blendToward,
    fairyColor,
    carryWithPlayer,
    fairyGoal,
    needsSnap,
    springStep,
    type FairyDef,
    type FairyMotion,
    type FairyTarget,
    type Rgb,
    type Vec3,
} from './fairyFollow';
import { hexToRgb, resolveFairySkin } from './fairyLook';
import { hasModelFile, modelFile } from './modelFiles';

type Emissive = Material & { emissiveColor?: { set(r: number, g: number, b: number): unknown } };
type Color3Like = { r: number; g: number; b: number; set(r: number, g: number, b: number): unknown };
type Tintable = Material & { albedoColor?: Color3Like; diffuseColor?: Color3Like };
const baseColorOf = (m: Tintable): Color3Like | null => m.albedoColor ?? m.diffuseColor ?? null;

export class FairyView {
    private readonly root: TransformNode;
    private readonly halo: Mesh;
    private readonly haloMat: StandardMaterial;
    private inst: InstantiatedEntries | null = null;
    private core: Emissive | null = null;
    private flutter: AnimationGroup | null = null;
    private lockClip: AnimationGroup | null = null;
    private readonly motion: FairyMotion = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 } };
    private placed = false;
    /** PN1-03: pies del personaje en el fotograma anterior, para arrastrar el hada con él. */
    private lastPlayer: Vec3 | null = null;
    private blend = 0;
    /** Arranca en un punto al azar del ruido: cada partida deambula distinto. */
    private time = Math.random() * 1000;
    private hadTarget = false;
    private inner: TransformNode | null = null;
    private model = '';
    /** Materiales del cuerpo que toman el color elegido (skins con `tintBody`) y su color de base. */
    private bodyTint: { color: Color3Like; base: Rgb }[] = [];
    /** Color del brillo elegido en la mochila (HADA-02). */
    private follow: Rgb;
    private enabled = true;
    /** Punto y color de la luz del hada (null = apagada). */
    lightAt: (Vec3 & { color: readonly [number, number, number] }) | null = null;

    constructor(private readonly scene: Scene, private readonly def: FairyDef = FAIRY) {
        this.follow = def.colors.follow;
        this.root = new TransformNode('fairy', scene);
        this.halo = MeshBuilder.CreatePlane('fairyHalo', { size: def.halo }, scene);
        this.halo.parent = this.root;
        this.halo.billboardMode = Mesh.BILLBOARDMODE_ALL;
        this.halo.isPickable = false;
        const tex = new DynamicTexture('fairyHaloTex', { width: 64, height: 64 }, scene, false);
        const ctx = tex.getContext() as CanvasRenderingContext2D;
        const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 64, 64);
        tex.update();
        tex.hasAlpha = true;
        this.haloMat = new StandardMaterial('fairyHaloMat', scene);
        this.haloMat.diffuseTexture = tex;
        this.haloMat.opacityTexture = tex;
        this.haloMat.useAlphaFromDiffuseTexture = true;
        this.haloMat.disableLighting = true;
        this.haloMat.alphaMode = 1; // ALPHA_ADD
        this.haloMat.disableDepthWrite = true;
        this.haloMat.fogEnabled = false;
        this.halo.material = this.haloMat;
        this.halo.renderingGroupId = 1;
        this.root.setEnabled(false);

        this.loadModel(def.model);
    }

    /** HADA-02: skin (id de `data/fairy.json`) y color del brillo (`#rrggbb`). La luz sigue blanca. */
    setLook(skinId: string, color: string): void {
        this.follow = hexToRgb(color) ?? this.def.colors.follow;
        const skin = resolveFairySkin(this.def.skins, skinId, hasModelFile);
        if (skin && skin.model !== this.model) this.loadModel(skin.model, skin.tintBody === true);
        this.applyBodyTint();
    }

    /** Color de base × color elegido: con blanco el cuerpo queda como lo modeló Codex. */
    private applyBodyTint(): void {
        const [r, g, b] = this.follow;
        for (const t of this.bodyTint) t.color.set(t.base[0] * r, t.base[1] * g, t.base[2] * b);
    }

    private loadModel(name: string, tintBody = false): void {
        this.model = name;
        void modelFile(this.scene, name)
            .then((model) => {
                if (this.model !== name) return; // llegó tarde: ya se eligió otra skin
                this.inner?.dispose();
                for (const a of this.inst?.animationGroups ?? []) a.dispose();
                this.core = null;
                this.bodyTint = [];
                const inner = new TransformNode('fairyInner', this.scene);
                inner.parent = this.root;
                // El modelo mira a +Z; el juego orienta por +X.
                inner.rotation.y = Math.PI / 2;
                inner.scaling.setAll(this.def.scale);
                const inst = model.instantiateModelsToScene((n) => `fairy:${n}`, true, { doNotInstantiate: true });
                for (const n of inst.rootNodes) n.parent = inner;
                for (const m of inner.getChildMeshes(false)) {
                    m.isPickable = false;
                    if (m.name.endsWith('hada_nucleo')) this.core = m.material as Emissive | null;
                    else if (tintBody) {
                        // El cargador glTF da una malla por primitiva: un material por malla.
                        const color = m.material ? baseColorOf(m.material as Tintable) : null;
                        if (color && !this.bodyTint.some((t) => t.color === color))
                            this.bodyTint.push({ color, base: [color.r, color.g, color.b] });
                    }
                }
                this.applyBodyTint();
                const clip = (n: string): AnimationGroup | null =>
                    inst.animationGroups.find((a) => a.name.endsWith(n)) ?? null;
                for (const a of inst.animationGroups) a.stop();
                this.flutter = clip('Revolotear');
                this.lockClip = clip('Fijar');
                this.flutter?.start(true);
                this.inst = inst;
                this.inner = inner;
            })
            .catch((err: unknown) => console.error(`[modelos] no se pudo cargar assets/models/${name}.glb`, err));
    }

    setEnabled(on: boolean): void {
        this.enabled = on;
        if (!on) {
            this.root.setEnabled(false);
            this.lightAt = null;
            this.placed = false;
            this.lastPlayer = null;
        }
    }

    /**
     * `player`: pies del personaje; `facing`: su `rotation.y`. `target`: el enemigo fijado o null.
     */
    sync(player: Vec3, playerHeight: number, target: FairyTarget | null, dt: number): void {
        if (!this.enabled) return;
        this.time += dt;
        const goal = fairyGoal(this.def, player, playerHeight, target, this.time);
        const m = this.motion;
        const prev = this.lastPlayer;
        this.lastPlayer = { x: player.x, y: player.y, z: player.z };
        // PN1-03: siguiendo, el hada se mueve con el personaje y el resorte sólo la hace revolotear.
        // Un salto grande (teletransporte, cambio de piso) lo resuelve el reposicionado de abajo.
        const carried =
            this.placed && prev && !target && !needsSnap(prev, player, 12)
                ? carryWithPlayer(m, prev, player)
                : { x: 0, y: 0, z: 0 };
        if (!this.placed || (!target && needsSnap(m.pos, player, 12))) {
            m.pos.x = goal.x;
            m.pos.y = goal.y;
            m.pos.z = goal.z;
            m.vel.x = m.vel.y = m.vel.z = 0;
            this.placed = true;
            this.root.setEnabled(true);
        }
        const sp = this.def.spring;
        springStep(m, goal, sp.stiffness, sp.damping, target ? this.def.target.maxSpeed : sp.maxSpeed, dt);
        this.root.position.set(m.pos.x, m.pos.y, m.pos.z);
        // Mira hacia donde vuela, girando con suavidad.
        const step = Math.max(dt, 1e-3);
        const vx = m.vel.x + carried.x / step;
        const vz = m.vel.z + carried.z / step;
        if (Math.hypot(vx, vz) > 0.15) {
            const want = Math.atan2(-vz, vx);
            let d = want - this.root.rotation.y;
            d = Math.atan2(Math.sin(d), Math.cos(d));
            this.root.rotation.y += d * (1 - Math.exp(-6 * dt));
        }

        if (target && !this.hadTarget) {
            this.lockClip?.start(false);
            this.lockClip?.onAnimationGroupEndObservable.addOnce(() => this.flutter?.start(true));
        }
        this.hadTarget = target !== null;
        this.blend = blendToward(this.blend, target !== null, this.def.colorRate, dt);
        const [r, g, b] = fairyColor(this.def, this.blend, this.follow);
        if (this.core?.emissiveColor) this.core.emissiveColor.set(r, g, b);
        this.haloMat.emissiveColor.set(r, g, b);
        this.haloMat.diffuseColor.set(r, g, b);
        // La luz es siempre blanca (creador, 2026-12-10); sólo el cuerpo cambia de color.
        this.lightAt = { x: m.pos.x, y: m.pos.y, z: m.pos.z, color: this.def.light.color };
    }

    dispose(): void {
        this.model = '';
        this.inner?.dispose();
        for (const a of this.inst?.animationGroups ?? []) a.dispose();
        this.halo.dispose();
        this.haloMat.dispose();
        this.root.dispose();
    }
}

