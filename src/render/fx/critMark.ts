// Aviso de golpe crítico (creador, 2026-12-24: «que solo se vea una animacion de critico arriba del
// personaje como con el simbolo de ! con ondas y todo dorado … solo debe salir encima del personaje
// que lanza el hechizo no en el que lo recibe»). Un «!» dorado y sus ondas, sobre quien golpea.
import { Color3, DynamicTexture, Mesh, MeshBuilder, StandardMaterial, Vector3, type Scene } from '@babylonjs/core';

const SIZE = 256;
const SECONDS = 0.95;
const WAVES = 3;
/** Un hechizo que alcanza a varios es un solo aviso. */
const SAME_CAST = 0.25;
const SIGN_HEIGHT = 1.15;

interface Mark {
    sign: Mesh;
    waves: Mesh[];
    signMat: StandardMaterial;
    waveMats: StandardMaterial[];
    owner: number;
    t: number;
}

function paint(scene: Scene, name: string, draw: (c: CanvasRenderingContext2D) => void): DynamicTexture {
    const tex = new DynamicTexture(name, { width: SIZE, height: SIZE }, scene, true);
    const c = tex.getContext() as unknown as CanvasRenderingContext2D;
    c.clearRect(0, 0, SIZE, SIZE);
    // La textura del plano llega invertida en vertical.
    c.setTransform(1, 0, 0, -1, 0, SIZE);
    draw(c);
    tex.hasAlpha = true;
    tex.update(false);
    return tex;
}

/** El trazo del «!»: una gota ancha arriba y un punto en rombo, dibujados a mano. */
function drawSign(c: CanvasRenderingContext2D): void {
    const cx = SIZE / 2;
    const shape = (): void => {
        c.beginPath();
        c.moveTo(cx - 34, 38);
        c.quadraticCurveTo(cx, 8, cx + 34, 38);
        c.lineTo(cx + 13, 158);
        c.quadraticCurveTo(cx, 172, cx - 13, 158);
        c.closePath();
        c.moveTo(cx, 184);
        c.lineTo(cx + 26, 211);
        c.lineTo(cx, 238);
        c.lineTo(cx - 26, 211);
        c.closePath();
    };
    c.lineJoin = 'round';
    shape();
    c.lineWidth = 20;
    c.strokeStyle = 'rgb(92,46,4)';
    c.stroke();
    c.lineWidth = 9;
    c.strokeStyle = 'rgb(255,248,205)';
    c.stroke();
    const g = c.createLinearGradient(0, 16, 0, 238);
    g.addColorStop(0, 'rgb(255,246,176)');
    g.addColorStop(0.45, 'rgb(255,205,64)');
    g.addColorStop(1, 'rgb(232,142,14)');
    c.fillStyle = g;
    c.fill();
}

function drawWave(c: CanvasRenderingContext2D): void {
    const g = c.createRadialGradient(SIZE / 2, SIZE / 2, SIZE * 0.34, SIZE / 2, SIZE / 2, SIZE * 0.49);
    g.addColorStop(0, 'rgba(255,190,40,0)');
    g.addColorStop(0.7, 'rgba(255,214,92,0.95)');
    g.addColorStop(0.85, 'rgba(255,246,190,1)');
    g.addColorStop(1, 'rgba(255,190,40,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, SIZE, SIZE);
}

export class CritMarks {
    private readonly marks: Mark[] = [];
    private readonly at = new Vector3();
    private signTex: DynamicTexture | null = null;
    private waveTex: DynamicTexture | null = null;

    constructor(
        private readonly scene: Scene,
        /** Punto sobre la cabeza de una entidad, o null si ya no está. */
        private readonly over: (id: number, out: Vector3) => Vector3 | null,
    ) {}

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
        const free = this.marks.find((m) => m.t >= SECONDS);
        if (free) return free;
        this.signTex ??= paint(this.scene, 'critSignTex', drawSign);
        this.waveTex ??= paint(this.scene, 'critWaveTex', drawWave);
        const n = this.marks.length;
        const signMat = this.material(`critSignMat${n}`, this.signTex);
        const waveMats = Array.from({ length: WAVES }, (_, i) => this.material(`critWaveMat${n}_${i}`, this.waveTex!));
        const mark: Mark = {
            sign: this.plane(`critSign${n}`, signMat),
            waves: waveMats.map((m, i) => this.plane(`critWave${n}_${i}`, m)),
            signMat,
            waveMats,
            owner: -1,
            t: SECONDS,
        };
        this.marks.push(mark);
        return mark;
    }

    /** `owner` acaba de dar un crítico. */
    play(owner: number): void {
        const running = this.marks.find((m) => m.owner === owner && m.t < SECONDS);
        if (running && running.t < SAME_CAST) return;
        const m = running ?? this.take();
        m.owner = owner;
        m.t = 0;
    }

    /** Avisos a la vista (pruebas y depuración). */
    get active(): readonly number[] {
        return this.marks.filter((m) => m.t < SECONDS).map((m) => m.owner);
    }

    update(dt: number): void {
        for (const m of this.marks) {
            if (m.t >= SECONDS) continue;
            m.t += dt;
            const at = m.t < SECONDS ? this.over(m.owner, this.at) : null;
            if (!at) {
                m.t = SECONDS;
                m.sign.setEnabled(false);
                for (const w of m.waves) w.setEnabled(false);
                continue;
            }
            // Sale de golpe, se pasa de tamaño, se asienta y se va.
            const grow = m.t < 0.1 ? (m.t / 0.1) * 1.35 : m.t < 0.22 ? 1.35 - ((m.t - 0.1) / 0.12) * 0.35 : 1;
            const fade = m.t < 0.65 ? 1 : 1 - (m.t - 0.65) / (SECONDS - 0.65);
            m.sign.setEnabled(true);
            m.sign.position.set(at.x, at.y + SIGN_HEIGHT * 0.5, at.z);
            m.sign.scaling.setAll(SIGN_HEIGHT * Math.max(0.01, grow));
            m.signMat.alpha = Math.max(0, fade);
            m.waves.forEach((w, i) => {
                const k = (m.t - 0.06 - i * 0.13) / 0.5;
                const on = k > 0 && k < 1;
                w.setEnabled(on);
                if (!on) return;
                w.position.copyFrom(m.sign.position);
                w.scaling.setAll(0.7 + 1.7 * (1 - (1 - k) * (1 - k)));
                m.waveMats[i]!.alpha = (1 - k) * 0.85;
            });
        }
    }

    reset(): void {
        for (const m of this.marks) {
            m.t = SECONDS;
            m.sign.setEnabled(false);
            for (const w of m.waves) w.setEnabled(false);
        }
    }
}
