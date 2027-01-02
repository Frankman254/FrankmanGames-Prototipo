// Números flotantes en 3D (daño, crítico más grande, curación) y destello de subida de nivel. Cada
// elemento tiene su tinta; un golpe de varios sale en morado con sus sumandos debajo. El dibujo y el
// movimiento viven en `damageLook.ts` y se eligen en Opciones › Desarrollo; el aviso de crítico lo
// lleva quien lanza (`critMark.ts`). Cada número es un plano que mira a la cámara, de un pool.
import { Color3, DynamicTexture, Mesh, MeshBuilder, StandardMaterial, Vector3, type Scene } from '@babylonjs/core';
import type { DamageInk, FxDef } from '../../data/fxSchema';
import type { DamageGroup } from '../../sim/damageGroups';
import { damagePaint, damageTiltOf, devVisual, type DamageMotion } from '../devVisual';
import type { Rgb } from '../../world/dayNight';
import { floatPose, paintRuns, paintText, TEX_H, TEX_RES, TEX_W, type TextRun } from './damageLook';
import { loadGameFonts } from './gameFonts';
import { BurstPool, glowMaterial } from './particles';

interface Floater {
    mesh: Mesh;
    tex: DynamicTexture;
    mat: StandardMaterial;
    ttl: number;
    total: number;
    start: Vector3;
    motion: DamageMotion;
    drift: number;
    rise: number;
    /** Escala base y salto al salir (0 = ninguno). */
    scale: number;
    pop: number;
}

/** El golpe al que teme el monstruo sale algo mayor; el crítico sigue siendo el más grande. */
const WEAK_SCALE = 1.15;

export class FloatingText {
    private readonly pool: Floater[] = [];
    private next = 0;
    /** Los números seguidos se abren a un lado y al otro para no taparse. */
    private side = 1;
    private rings: Array<{ mesh: Mesh; mat: StandardMaterial; ttl: number; total: number }> = [];

    constructor(
        private readonly scene: Scene,
        private readonly fx: FxDef,
        private readonly bursts: BurstPool,
        size = 32,
    ) {
        void loadGameFonts();
        for (let i = 0; i < size; i++) {
            const tex = new DynamicTexture(
                `floatTex${i}`,
                { width: TEX_W * TEX_RES, height: TEX_H * TEX_RES },
                scene,
                true,
            );
            tex.hasAlpha = true;
            // WIN-01: sin subirla una vez, la textura nunca está «lista» y Babylon repasaba todas las
            // mallas de la escena cada 100 ms hasta el primer número flotante (y la carga agotaba su tope).
            tex.update();
            const mat = new StandardMaterial(`floatMat${i}`, scene);
            mat.diffuseTexture = tex;
            mat.emissiveTexture = tex;
            mat.useAlphaFromDiffuseTexture = true;
            mat.disableLighting = true;
            mat.backFaceCulling = false;
            mat.disableDepthWrite = true;
            const mesh = MeshBuilder.CreatePlane(`float${i}`, { width: TEX_W / TEX_H, height: 1 }, scene);
            mesh.material = mat;
            mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
            mesh.isPickable = false;
            mesh.renderingGroupId = 1; // por encima del mundo, sin que lo tapen
            mesh.setEnabled(false);
            this.pool.push({
                mesh,
                tex,
                mat,
                ttl: 0,
                total: 1,
                start: new Vector3(),
                motion: 'sube',
                drift: 0,
                rise: 0,
                scale: 1,
                pop: 0,
            });
        }
    }

    show(
        text: string,
        at: Vector3,
        color: Rgb | DamageInk,
        scale = 1,
        seconds = this.fx.damageNumbers.seconds,
        opts: { pop?: number; px?: number; runs?: TextRun[]; motion?: DamageMotion; tilt?: number } = {},
    ): Floater {
        const f = this.pool[this.next]!;
        this.next = (this.next + 1) % this.pool.length;
        const ctx = f.tex.getContext() as unknown as CanvasRenderingContext2D;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, TEX_W * TEX_RES, TEX_H * TEX_RES);
        // La textura del plano llega invertida en vertical: se dibuja volteada.
        ctx.setTransform(TEX_RES, 0, 0, -TEX_RES, 0, TEX_H * TEX_RES);
        const v = devVisual();
        const look = damagePaint(v);
        if (opts.runs) paintRuns(ctx, opts.runs, opts.px ?? 64, look);
        else paintText(ctx, text, color, opts.px ?? 64, look);
        f.tex.update(false);
        f.mat.emissiveColor = new Color3(1, 1, 1);
        f.mat.alpha = 1;
        f.motion = opts.motion ?? v.damageMotion;
        f.start.copyFrom(at);
        f.mesh.position.copyFrom(at);
        f.scale = this.fx.damageNumbers.size * scale * v.damageSize;
        f.pop = opts.pop ?? 0;
        f.mesh.scaling.setAll(f.scale * floatPose(f.motion, 0, f.pop).scale);
        f.ttl = f.total = seconds * v.damageTime;
        this.side = -this.side;
        f.drift = this.side * (0.55 + Math.random() * 0.4) * v.damageSize;
        f.rise = this.fx.damageNumbers.rise * (scale > 1 ? 1.2 : 1);
        f.mesh.rotation.z = opts.tilt ?? damageTiltOf(v, this.side);
        f.mesh.setEnabled(true);
        return f;
    }

    damage(g: DamageGroup, at: Vector3): void {
        const d = this.fx.damageNumbers;
        const v = devVisual();
        const { crit, weak } = g;
        const taken = g.first.toPlayer;
        const multi = g.parts.length > 1;
        const own = g.parts[0] ? d.elements[g.parts[0].element] : null;
        const base: DamageInk = multi ? d.multi : (own ?? { top: d.toEnemy, bottom: d.toEnemy, edge: [0, 0, 0] });
        const toned = taken ? { ...base, edge: d.takenEdge } : base;
        // El crítico conserva el color de su elemento abajo y se baña de dorado claro arriba.
        const ink: DamageInk = crit ? { ...toned, top: d.critTop } : toned;
        const seconds = d.seconds * (crit ? 1.5 : multi ? 1.35 : 1);
        const scale = (multi ? 1.25 : 1) * (crit ? d.critScale * v.critNumber : 1) * (weak ? WEAK_SCALE : 1);
        const amount = Math.round(g.total);
        // Le duele de verdad: entre exclamaciones, para que se lea sin mirar ningún panel.
        const text = weak ? `¡${amount}!` : `${taken ? '−' : ''}${amount}`;
        const n = this.show(text, at, ink, scale, seconds, { pop: crit ? d.critPop : weak ? d.critPop * 0.5 : 0 });
        const h = d.size * scale * v.damageSize;
        // «Arriba» en pantalla: la cámara mira muy desde lo alto y la vertical del mundo se ve corta.
        const up = this.scene.activeCamera?.getDirection(Vector3.Up()) ?? Vector3.Up();
        if (multi) {
            // Los sumandos, cada uno de su color, viajan con el total.
            const right = this.scene.activeCamera?.getDirection(Vector3.Right()) ?? Vector3.Right();
            const tilt = n.mesh.rotation.z;
            const under = up.scale(-h * 0.64 * Math.cos(tilt)).add(right.scale(h * 0.64 * Math.sin(tilt)));
            const below = this.show('', at.add(under), ink, 1.1, seconds, {
                px: 58,
                tilt,
                runs: g.parts.flatMap((p, i) => [
                    { text: i ? ' + ' : '(', ink: null },
                    { text: `${Math.round(p.amount)}`, ink: d.elements[p.element] },
                    ...(i === g.parts.length - 1 ? [{ text: ')', ink: null }] : []),
                ]),
            });
            below.drift = n.drift;
            below.rise = n.rise;
        }
    }

    heal(amount: number, at: Vector3): void {
        this.show(`+${Math.round(amount)}`, at, this.fx.damageNumbers.heal, 0.9);
    }

    /** Subida de nivel: texto grande, anillo que se abre y columna de chispas. */
    levelUp(level: number, feet: Vector3, height: number): void {
        const c = this.fx.levelUp.color;
        const s = this.fx.levelUp.seconds;
        this.show(`¡Nivel ${level}!`, feet.add(new Vector3(0, height + 0.8, 0)), c, 2.2, s, {
            motion: 'sube',
            tilt: 0,
        }).drift = 0;
        for (let i = 0; i < 2; i++) {
            const mesh = MeshBuilder.CreateTorus(
                'levelRing',
                { diameter: 1, thickness: 0.08, tessellation: 40 },
                this.scene,
            );
            mesh.position.copyFrom(feet).addInPlaceFromFloats(0, 0.1 + i * height * 0.5, 0);
            const mat = glowMaterial(this.scene, 'levelRingMat', c, 1);
            mesh.material = mat;
            mesh.isPickable = false;
            this.rings.push({ mesh, mat, ttl: s * (1 - i * 0.25), total: s * (1 - i * 0.25) });
        }
        for (let i = 0; i < 4; i++) {
            this.bursts.burst(feet.add(new Vector3(0, 0.2 + i * 0.45, 0)), {
                count: 26,
                color: c,
                core: [1, 1, 0.9],
                radius: 0.6,
                upward: true,
                speed: [1, 3],
                gravity: 2,
                life: [0.6, 1.1],
                size: [0.06, 0.18],
            });
        }
    }

    update(dt: number): void {
        const right = this.scene.activeCamera?.getDirection(Vector3.Right()) ?? Vector3.Right();
        for (const f of this.pool) {
            if (f.ttl <= 0) continue;
            f.ttl -= dt;
            const k = 1 - Math.max(0, f.ttl) / f.total;
            const p = floatPose(f.motion, k, f.pop);
            // El desvío es hacia los lados de la pantalla, gire como gire la cámara.
            f.mesh.position.set(
                f.start.x + right.x * f.drift * p.side,
                f.start.y + f.rise * p.up,
                f.start.z + right.z * f.drift * p.side,
            );
            f.mesh.scaling.setAll(f.scale * p.scale);
            f.mat.alpha = p.alpha;
            if (f.ttl <= 0) f.mesh.setEnabled(false);
        }
        this.rings = this.rings.filter((r) => {
            r.ttl -= dt;
            const k = 1 - Math.max(0, r.ttl) / r.total;
            r.mesh.scaling.setAll(1 + k * 4);
            r.mat.alpha = 1 - k;
            if (r.ttl > 0) return true;
            r.mat.dispose();
            r.mesh.dispose();
            return false;
        });
    }

    reset(): void {
        for (const f of this.pool) {
            f.ttl = 0;
            f.mesh.setEnabled(false);
        }
        for (const r of this.rings) {
            r.mat.dispose();
            r.mesh.dispose();
        }
        this.rings = [];
    }
}
