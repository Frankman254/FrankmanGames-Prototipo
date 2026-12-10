// Marca del destino al hacer clic en el suelo (UI-HALO-01). Sustituye al toro amarillo fijo:
// al fijar un destino nuevo brota una onda dorada que se abre y se apaga, y mientras se camina
// queda un punto de luz suave que late. Ninguna malla se puede elegir con el ratón.
import {
    Color3,
    Constants,
    DynamicTexture,
    MeshBuilder,
    StandardMaterial,
    type Mesh,
    type Scene,
} from '@babylonjs/core';

const WAVE_SECONDS = 0.6;
const WAVE_FROM = 0.35;
const WAVE_TO = 1.6;
const DOT_SIZE = 0.7;

/** Textura de un aro difuminado (onda) o de una mancha de luz (punto), blanca con alfa. */
function glowTexture(scene: Scene, name: string, ring: boolean): DynamicTexture {
    const size = 128;
    const tex = new DynamicTexture(name, { width: size, height: size }, scene, true);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    if (ring) {
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.62, 'rgba(255,255,255,0)');
        g.addColorStop(0.8, 'rgba(255,255,255,1)');
        g.addColorStop(0.9, 'rgba(255,255,255,0.35)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
    } else {
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.25, 'rgba(255,255,255,0.75)');
        g.addColorStop(0.6, 'rgba(255,255,255,0.18)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
    }
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    tex.hasAlpha = true;
    tex.update();
    return tex;
}

function glowPlane(scene: Scene, name: string, ring: boolean, color: Color3): Mesh {
    const m = MeshBuilder.CreateGround(name, { width: 1, height: 1 }, scene);
    const mat = new StandardMaterial(`${name}Mat`, scene);
    mat.disableLighting = true;
    mat.diffuseColor = Color3.Black();
    mat.specularColor = Color3.Black();
    mat.emissiveColor = color;
    const tex = glowTexture(scene, `${name}Tex`, ring);
    mat.emissiveTexture = tex;
    mat.opacityTexture = tex;
    mat.alphaMode = Constants.ALPHA_COMBINE;
    mat.backFaceCulling = false;
    mat.disableDepthWrite = true;
    m.material = mat;
    m.isPickable = false;
    m.isVisible = false;
    return m;
}

export class MoveMarker {
    private readonly wave: Mesh;
    private readonly dot: Mesh;
    private waveT = Infinity;
    private t = 0;
    private lastX = NaN;
    private lastZ = NaN;

    constructor(scene: Scene) {
        this.wave = glowPlane(scene, 'moveMarker', true, new Color3(1, 0.72, 0.18));
        this.dot = glowPlane(scene, 'moveMarkerDot', false, new Color3(1, 0.8, 0.3));
    }

    /** Llamar cada fotograma con el destino actual (o `null` si no hay) y su altura. */
    update(target: { x: number; y: number } | null, groundY: number, seconds: number): void {
        this.t += seconds;
        if (!target) {
            this.dot.isVisible = false;
            this.lastX = this.lastZ = NaN;
        } else {
            if (target.x !== this.lastX || target.y !== this.lastZ) {
                this.lastX = target.x;
                this.lastZ = target.y;
                this.waveT = 0;
            }
            this.dot.isVisible = true;
            this.dot.position.set(target.x, groundY + 0.04, target.y);
            const s = DOT_SIZE * (0.9 + 0.12 * Math.sin(this.t * 5));
            this.dot.scaling.set(s, 1, s);
            this.wave.position.set(target.x, groundY + 0.05, target.y);
        }
        if (this.waveT < WAVE_SECONDS) {
            const k = this.waveT / WAVE_SECONDS;
            const ease = 1 - (1 - k) * (1 - k);
            const s = WAVE_FROM + (WAVE_TO - WAVE_FROM) * ease;
            this.wave.isVisible = true;
            this.wave.scaling.set(s, 1, s);
            this.wave.visibility = 1 - k;
            this.waveT += seconds;
        } else this.wave.isVisible = false;
    }
}
