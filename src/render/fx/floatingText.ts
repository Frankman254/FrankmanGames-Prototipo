// Números flotantes en 3D (daño, críticos más grandes, curación) y destello de
// subida de nivel. Cada elemento tiene su tinta (degradado y contorno); un golpe de varios
// elementos sale en morado con sus sumandos debajo. El crítico da un salto sobre una estrella y
// lleva encima su letrero «¡CRÍTICO!» (nunca «12!»). Cada número es un plano que mira a la cámara con su propia
// textura dibujada por código; se reutilizan desde un pool.
import { Color3, DynamicTexture, Mesh, MeshBuilder, StandardMaterial, Vector3, type Scene } from '@babylonjs/core';
import type { DamageInk, FxDef } from '../../data/fxSchema';
import { tr } from '../../i18n';
import type { DamageGroup } from '../../sim/damageGroups';
import { DAMAGE_FONTS, devVisual, type DamageStyle } from '../devVisual';
import type { Rgb } from '../../world/dayNight';
import { BurstPool, glowMaterial } from './particles';

interface Floater {
    mesh: Mesh;
    tex: DynamicTexture;
    mat: StandardMaterial;
    ttl: number;
    total: number;
    start: Vector3;
    drift: number;
    rise: number;
    /** Escala base y salto al salir (0 = ninguno). */
    scale: number;
    pop: number;
}

export const TEX_W = 256;
export const TEX_H = 96;

const css = (c: Rgb, k = 1): string =>
    `rgb(${Math.round(Math.min(1, c[0] * k) * 255)},${Math.round(Math.min(1, c[1] * k) * 255)},${Math.round(Math.min(1, c[2] * k) * 255)})`;

/**
 * Dibuja el número con la letra y el acabado elegidos en Opciones › Desarrollo (UI-05):
 *  - plano: relleno y contorno negro (el de siempre);
 *  - relieve: degradado de arriba (claro) a abajo (oscuro) y filo de luz, como biselado;
 *  - bloque: el número extruido hacia abajo y a la derecha, con cara en degradado (3D).
 * Si el texto no cabe en la textura, la letra se reduce.
 */
export function paintText(
    ctx: CanvasRenderingContext2D,
    text: string,
    color: Rgb | DamageInk,
    px: number,
    style: DamageStyle,
    family: { css: string; weight: string },
    /** Centro del texto (por defecto, el de la textura). */
    cx = TEX_W / 2,
): void {
    const ink: DamageInk = 'top' in color ? color : { top: lighten(color, 0.55), bottom: scaled(color, 0.62), edge: [0, 0, 0] };
    const mid: Rgb = 'top' in color ? blend(color.top, color.bottom, 0.5) : color;
    const depth = style === 'bloque' ? Math.round(px * 0.1) : 0;
    let size = px;
    ctx.font = `${family.weight} ${size}px ${family.css}`;
    const room = TEX_W - 20 - depth;
    const w = ctx.measureText(text).width;
    if (w > room) {
        size = Math.floor((size * room) / w);
        ctx.font = `${family.weight} ${size}px ${family.css}`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const x = cx - depth / 2;
    const y = TEX_H / 2 - depth / 2;
    const top = y - size * 0.45;
    const bottom = y + size * 0.45;
    if (style === 'plano') {
        ctx.lineWidth = 8;
        ctx.strokeStyle = css(ink.edge);
        ctx.strokeText(text, x, y);
        ctx.fillStyle = css(mid);
        ctx.fillText(text, x, y);
        return;
    }
    // Contorno exterior de toda la pieza (la cara y, en bloque, su fondo).
    ctx.lineWidth = 9;
    ctx.strokeStyle = css(ink.edge);
    ctx.strokeText(text, x + depth, y + depth);
    ctx.strokeText(text, x, y);
    if (depth > 0) {
        // Capas de la extrusión: más oscuras hacia el fondo.
        for (let i = depth; i >= 1; i--) {
            ctx.fillStyle = css(ink.bottom, 0.45 + 0.3 * (1 - i / depth));
            ctx.fillText(text, x + i, y + i);
        }
    }
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, css(ink.top));
    g.addColorStop(0.45, css(mid));
    g.addColorStop(1, css(ink.bottom));
    ctx.fillStyle = g;
    ctx.fillText(text, x, y);
    // Filo de luz arriba: el mismo texto, recortado a su mitad alta, con un trazo fino claro.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, TEX_W, y - size * 0.05);
    ctx.clip();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.strokeText(text, x, y + 1);
    ctx.restore();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText(text, x, y);
}

const scaled = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];
const blend = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const lighten = (c: Rgb, k: number): Rgb => blend(c, [1, 1, 1], k);

/** Trozo de una cifra compuesta; sin tinta = signo claro. */
export interface TextRun {
    text: string;
    ink: DamageInk | null;
}
const SIGN_INK: DamageInk = { top: [1, 1, 1], bottom: [0.86, 0.8, 0.94], edge: [0.1, 0.04, 0.16] };

/** «(120 + 80)»: cada sumando con su tinta, centrado en la textura. */
export function paintRuns(
    ctx: CanvasRenderingContext2D,
    runs: readonly TextRun[],
    px: number,
    style: DamageStyle,
    family: { css: string; weight: string },
): void {
    let size = px;
    const widths = (): number[] => {
        ctx.font = `${family.weight} ${size}px ${family.css}`;
        return runs.map((r) => ctx.measureText(r.text).width);
    };
    let w = widths();
    const total = w.reduce((a, b) => a + b, 0);
    const room = TEX_W - 24;
    if (total > room) {
        size = Math.floor((size * room) / total);
        w = widths();
    }
    let x = (TEX_W - w.reduce((a, b) => a + b, 0)) / 2;
    runs.forEach((r, i) => {
        paintText(ctx, r.text, r.ink ?? SIGN_INK, size, style, family, x + w[i]! / 2);
        x += w[i]!;
    });
}

/** Estrella del crítico, detrás de la cifra: puntas largas y cortas alternadas. */
function paintStar(ctx: CanvasRenderingContext2D, color: Rgb): void {
    const spikes = 14;
    const cx = TEX_W / 2;
    const cy = TEX_H / 2;
    const path = (k: number): void => {
        ctx.beginPath();
        for (let i = 0; i < spikes * 2; i++) {
            const a = (i * Math.PI) / spikes - Math.PI / 2;
            const r = (i % 2 ? 0.66 : i % 4 ? 0.88 : 1) * k;
            ctx.lineTo(cx + Math.cos(a) * r * (TEX_W / 2 - 4), cy + Math.sin(a) * r * (TEX_H / 2 - 2));
        }
        ctx.closePath();
    };
    path(1);
    ctx.fillStyle = 'rgba(48,6,4,0.92)';
    ctx.fill();
    path(0.93);
    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, TEX_W / 2);
    g.addColorStop(0, css(lighten(color, 0.75)));
    g.addColorStop(0.55, css(color));
    g.addColorStop(1, css(scaled(color, 0.75)));
    ctx.fillStyle = g;
    ctx.fill();
}

export class FloatingText {
    private readonly pool: Floater[] = [];
    private next = 0;
    private rings: Array<{ mesh: Mesh; mat: StandardMaterial; ttl: number; total: number }> = [];

    constructor(
        private readonly scene: Scene,
        private readonly fx: FxDef,
        private readonly bursts: BurstPool,
        size = 32,
    ) {
        for (let i = 0; i < size; i++) {
            const tex = new DynamicTexture(`floatTex${i}`, { width: TEX_W, height: TEX_H }, scene, true);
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
        opts: { pop?: number; px?: number; star?: Rgb; runs?: TextRun[] } = {},
    ): Floater {
        const f = this.pool[this.next]!;
        this.next = (this.next + 1) % this.pool.length;
        const ctx = f.tex.getContext() as unknown as CanvasRenderingContext2D;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, TEX_W, TEX_H);
        // La textura del plano llega invertida en vertical: se dibuja volteada.
        ctx.setTransform(1, 0, 0, -1, 0, TEX_H);
        const v = devVisual();
        const font = DAMAGE_FONTS[v.damageFont];
        if (opts.star) paintStar(ctx, opts.star);
        if (opts.runs) paintRuns(ctx, opts.runs, opts.px ?? 64, v.damageStyle, font);
        else paintText(ctx, text, color, opts.px ?? 64, v.damageStyle, font);
        f.tex.update(false);
        f.mat.emissiveColor = new Color3(1, 1, 1);
        f.mat.alpha = 1;
        f.start.copyFrom(at);
        f.mesh.position.copyFrom(at);
        f.scale = this.fx.damageNumbers.size * scale;
        f.pop = opts.pop ?? 0;
        f.mesh.scaling.setAll(f.scale);
        f.ttl = f.total = seconds;
        f.drift = (Math.random() - 0.5) * 0.6;
        f.rise = this.fx.damageNumbers.rise * (scale > 1 ? 1.2 : 1);
        f.mesh.setEnabled(true);
        return f;
    }

    damage(g: DamageGroup, at: Vector3): void {
        const d = this.fx.damageNumbers;
        const { crit } = g;
        const taken = g.first.toPlayer;
        const multi = g.parts.length > 1;
        const own = g.parts[0] ? d.elements[g.parts[0].element] : null;
        const base: DamageInk = multi ? d.multi : (own ?? { top: d.toEnemy, bottom: d.toEnemy, edge: [0, 0, 0] });
        const ink = taken ? { ...base, edge: d.takenEdge } : base;
        const seconds = d.seconds * (crit ? 1.5 : multi ? 1.35 : 1);
        // Con estrella la cifra ocupa menos textura: la escala lo compensa.
        const scale = crit ? d.critScale * 1.45 : multi ? 1.25 : 1;
        const text = `${taken ? '−' : ''}${Math.round(g.total)}`;
        const n = this.show(text, at, ink, scale, seconds, {
            pop: crit ? d.critPop : 0,
            ...(crit ? { px: 46, star: taken ? d.critMark : d.crit } : {}),
        });
        const h = d.size * scale;
        // «Arriba» en pantalla: la cámara mira muy desde lo alto y la vertical del mundo se ve corta.
        const up = this.scene.activeCamera?.getDirection(Vector3.Up()) ?? Vector3.Up();
        if (multi) {
            // Los sumandos, cada uno de su color, viajan con el total.
            const below = this.show('', at.add(up.scale(-h * 0.64)), ink, 1.1, seconds, {
                px: 58,
                runs: g.parts.flatMap((p, i) => [
                    { text: i ? ' + ' : '(', ink: null },
                    { text: `${Math.round(p.amount)}`, ink: d.elements[p.element] },
                    ...(i === g.parts.length - 1 ? [{ text: ')', ink: null }] : []),
                ]),
            });
            below.drift = n.drift;
            below.rise = n.rise;
        }
        if (!crit) return;
        const mark = at.add(up.scale(h * 0.56));
        const sign = this.show(tr('¡CRÍTICO!'), mark, { top: [1, 1, 0.9], bottom: d.crit, edge: [0.3, 0.03, 0.02] }, 1.05, seconds, {
            pop: d.critPop,
            px: 54,
        });
        sign.drift = n.drift;
        sign.rise = n.rise;
        this.bursts.burst(at, {
            count: 34,
            color: taken ? d.critMark : ink.bottom,
            core: [1, 1, 0.85],
            radius: 0.15,
            speed: [3, 7],
            gravity: -3,
            life: [0.2, 0.5],
            size: [0.06, 0.18],
        });
    }

    heal(amount: number, at: Vector3): void {
        this.show(`+${Math.round(amount)}`, at, this.fx.damageNumbers.heal, 0.9);
    }

    /** Subida de nivel: texto grande, anillo que se abre y columna de chispas. */
    levelUp(level: number, feet: Vector3, height: number): void {
        const c = this.fx.levelUp.color;
        const s = this.fx.levelUp.seconds;
        this.show(`¡Nivel ${level}!`, feet.add(new Vector3(0, height + 0.8, 0)), c, 2.2, s);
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
        for (const f of this.pool) {
            if (f.ttl <= 0) continue;
            f.ttl -= dt;
            const k = 1 - Math.max(0, f.ttl) / f.total;
            // Sube rápido al principio y se frena; se desvanece en el último tercio.
            const up = f.rise * (1 - (1 - k) * (1 - k));
            f.mesh.position.set(f.start.x + f.drift * k, f.start.y + up, f.start.z);
            // Salto del crítico: crece al salir y vuelve a su tamaño.
            if (f.pop > 0)
                f.mesh.scaling.setAll(
                    f.scale * (1 + f.pop * (k < 0.12 ? k / 0.12 : Math.max(0, 1 - (k - 0.12) / 0.2))),
                );
            f.mat.alpha = k < 0.66 ? 1 : 1 - (k - 0.66) / 0.34;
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
