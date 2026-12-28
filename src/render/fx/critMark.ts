// Aviso de golpe crítico (creador, 2026-12-24: «que solo se vea una animacion de critico arriba del
// personaje como con el simbolo de ! con ondas y todo dorado … solo debe salir encima del personaje
// que lanza el hechizo no en el que lo recibe»). El dibujo se elige en Opciones › Desarrollo (`critArt.ts`).
import { Color3, DynamicTexture, Mesh, MeshBuilder, StandardMaterial, Vector3, type Scene } from '@babylonjs/core';
import { DAMAGE_FONTS, devVisual } from '../devVisual';
import { CRIT_ART, critPose, critSparkPose, critWide, drawCritSign, drawCritSparks, drawCritWave } from './critArt';
import { loadGameFonts } from './gameFonts';

const SECONDS = 0.95;
const WAVES = 2;
/** Un hechizo que alcanza a varios es un solo aviso. */
const SAME_CAST = 0.25;
const SIGN_HEIGHT = 1.5;

interface Mark {
    sign: Mesh;
    waves: Mesh[];
    signMat: StandardMaterial;
    waveMats: StandardMaterial[];
    sparks: Mesh;
    sparkMat: StandardMaterial;
    owner: number;
    t: number;
    /** Lo que dura y mide este aviso, según los ajustes de cuando salió. */
    total: number;
    size: number;
}

function paint(scene: Scene, name: string, draw: (c: CanvasRenderingContext2D) => void): DynamicTexture {
    const tex = new DynamicTexture(name, { width: CRIT_ART, height: CRIT_ART }, scene, true);
    const c = tex.getContext() as unknown as CanvasRenderingContext2D;
    c.clearRect(0, 0, CRIT_ART, CRIT_ART);
    // La textura del plano llega invertida en vertical.
    c.setTransform(1, 0, 0, -1, 0, CRIT_ART);
    draw(c);
    tex.hasAlpha = true;
    tex.update(false);
    return tex;
}

export class CritMarks {
    private readonly marks: Mark[] = [];
    private readonly at = new Vector3();
    private readonly signTex = new Map<string, DynamicTexture>();
    private fontsReady = false;
    private waveTex: DynamicTexture | null = null;
    private sparkTex: DynamicTexture | null = null;

    constructor(
        private readonly scene: Scene,
        /** Punto sobre la cabeza de una entidad, o null si ya no está. */
        private readonly over: (id: number, out: Vector3) => Vector3 | null,
    ) {
        void loadGameFonts().then(() => (this.fontsReady = true));
    }

    /** Un dibujo por diseño (y por letra, en el letrero); se guardan para no repintar en plena pelea. */
    private sign(): DynamicTexture {
        const v = devVisual();
        const key = critWide(v.critMark) > 1 ? `${v.critMark}:${v.damageFont}:${this.fontsReady}` : v.critMark;
        let tex = this.signTex.get(key);
        if (!tex) {
            tex = paint(this.scene, `critSignTex:${key}`, (c) =>
                drawCritSign(c, v.critMark, DAMAGE_FONTS[v.damageFont]),
            );
            this.signTex.set(key, tex);
        }
        return tex;
    }

    private material(name: string, tex: DynamicTexture): StandardMaterial {
        const m = new StandardMaterial(name, this.scene);
        m.diffuseTexture = tex;
        m.emissiveTexture = tex;
        m.emissiveColor = Color3.White();
        m.useAlphaFromDiffuseTexture = true;
        m.disableLighting = true;
        m.backFaceCulling = false;
        m.disableDepthWrite = true;
        return m;
    }

    private plane(name: string, mat: StandardMaterial): Mesh {
        const p = MeshBuilder.CreatePlane(name, { size: 1 }, this.scene);
        p.material = mat;
        p.billboardMode = Mesh.BILLBOARDMODE_ALL;
        p.isPickable = false;
        p.renderingGroupId = 1;
        p.setEnabled(false);
        return p;
    }

    private take(): Mark {
        const free = this.marks.find((m) => m.t >= m.total);
        if (free) return free;
        this.waveTex ??= paint(this.scene, 'critWaveTex', drawCritWave);
        this.sparkTex ??= paint(this.scene, 'critSparkTex', drawCritSparks);
        const n = this.marks.length;
        const sparkMat = this.material(`critSparkMat${n}`, this.sparkTex);
        const signMat = this.material(`critSignMat${n}`, this.sign());
        const waveMats = Array.from({ length: WAVES }, (_, i) => this.material(`critWaveMat${n}_${i}`, this.waveTex!));
        const mark: Mark = {
            sign: this.plane(`critSign${n}`, signMat),
            waves: waveMats.map((m, i) => this.plane(`critWave${n}_${i}`, m)),
            signMat,
            waveMats,
            sparks: this.plane(`critSparks${n}`, sparkMat),
            sparkMat,
            owner: -1,
            t: SECONDS,
            total: SECONDS,
            size: SIGN_HEIGHT,
        };
        this.marks.push(mark);
        return mark;
    }

    /** `owner` acaba de dar un crítico. */
    play(owner: number): void {
        const v = devVisual();
        if (v.critMark === 'ninguno') return;
        const running = this.marks.find((m) => m.owner === owner && m.t < m.total);
        if (running && running.t < SAME_CAST) return;
        const m = running ?? this.take();
        m.owner = owner;
        m.t = 0;
        m.total = SECONDS * v.critMarkTime;
        m.size = SIGN_HEIGHT * v.critMarkSize * critWide(v.critMark);
        const tex = this.sign();
        m.signMat.diffuseTexture = tex;
        m.signMat.emissiveTexture = tex;
    }

    private hide(m: Mark): void {
        m.sign.setEnabled(false);
        m.sparks.setEnabled(false);
        for (const w of m.waves) w.setEnabled(false);
    }

    /** Avisos a la vista (pruebas y depuración). */
    get active(): readonly number[] {
        return this.marks.filter((m) => m.t < m.total).map((m) => m.owner);
    }

    update(dt: number): void {
        const v = devVisual();
        const right = this.scene.activeCamera?.getDirection(Vector3.Right()) ?? Vector3.Right();
        for (const m of this.marks) {
            if (m.t >= m.total) continue;
            m.t += dt;
            const at = m.t < m.total ? this.over(m.owner, this.at) : null;
            if (!at) {
                m.t = m.total;
                this.hide(m);
                continue;
            }
            const p = critPose(m.t / m.total, v.critMotion);
            const y = at.y + SIGN_HEIGHT * v.critMarkSize * 0.45;
            const slide = p.side * SIGN_HEIGHT * v.critMarkSize;
            m.sign.setEnabled(true);
            m.sign.position.set(at.x + right.x * slide, y + p.lift, at.z + right.z * slide);
            m.sign.scaling.set(m.size * p.scale * p.squash, m.size * p.scale, 1);
            m.sign.rotation.z = p.turn;
            const s = v.critSparks ? critSparkPose(m.t / m.total) : null;
            m.sparks.setEnabled(!!s);
            if (s) {
                m.sparks.position.set(at.x, y, at.z);
                m.sparks.scaling.setAll(SIGN_HEIGHT * v.critMarkSize * s.scale);
                m.sparks.rotation.z = s.turn;
                m.sparkMat.alpha = s.alpha;
            }
            m.signMat.alpha = p.alpha;
            m.waves.forEach((w, i) => {
                // Las ondas salen cuando el sello toca, no antes.
                const k = (m.t / m.total - 0.12 - i * 0.12) / 0.5;
                const on = v.critWaves && k > 0 && k < 1;
                w.setEnabled(on);
                if (!on) return;
                w.position.set(at.x, y, at.z);
                w.scaling.setAll(SIGN_HEIGHT * v.critMarkSize * (0.5 + 1.25 * (1 - (1 - k) * (1 - k))));
                m.waveMats[i]!.alpha = (1 - k) * 0.75;
            });
        }
    }

    reset(): void {
        for (const m of this.marks) {
            m.t = m.total;
            this.hide(m);
        }
    }
}
