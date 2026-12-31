// Hechizos andando (creador, 2026-12-30: los fuertes se preparan). Mientras los brazos hacen el gesto, las piernas
// siguen el clip de correr en vez de resbalar quietas. Se aplica encima de la animación, solo a los huesos de la pierna.
import { Quaternion, TransformNode, type Animation, type AnimationGroup, type Node } from '@babylonjs/core';

const LEG_BONES = ['thighL', 'shinL', 'footL', 'ballL', 'thighR', 'shinR', 'footR', 'ballR'];
/** Segundos que tarda en entrar o salir. */
const FADE_SECONDS = 0.12;

/** Peso siguiente de las piernas: sube si anda lanzando, baja si no. */
export function legWeight(w: number, running: boolean, dt: number): number {
    const step = dt / FADE_SECONDS;
    return running ? Math.min(1, w + step) : Math.max(0, w - step);
}

/** Vuelta siguiente del paso, de 0 a 1. */
export function nextPhase(phase: number, dt: number, rate: number, seconds: number): number {
    return seconds > 0 ? (phase + (dt * rate) / seconds) % 1 : 0;
}

export class RunningLegs {
    private weight = 0;
    private phase = 0;
    private clip: AnimationGroup | null = null;
    private tracks: { joint: TransformNode; anim: Animation }[] = [];
    private readonly bones: Set<TransformNode>;

    constructor(joints: ReadonlyMap<string, Node>) {
        this.bones = new Set(LEG_BONES.map((b) => joints.get(b)).filter((n): n is TransformNode => n instanceof TransformNode));
    }

    get ok(): boolean {
        return this.bones.size >= 6;
    }

    /** `clip` es el de correr y `rate` su ritmo a la velocidad de ahora. */
    update(dt: number, running: boolean, clip: AnimationGroup | null, rate: number): void {
        const fresh = this.weight === 0;
        this.weight = legWeight(this.weight, running && clip !== null, dt);
        if (this.weight === 0 || !clip) return;
        if (clip !== this.clip) {
            this.clip = clip;
            this.tracks = clip.targetedAnimations
                .filter((t) => this.bones.has(t.target as TransformNode) && t.animation.targetProperty === 'rotationQuaternion')
                .map((t) => ({ joint: t.target as TransformNode, anim: t.animation }));
        }
        if (fresh) this.phase = 0;
        const fps = this.tracks[0]?.anim.framePerSecond ?? 60;
        this.phase = nextPhase(this.phase, dt, rate, (clip.to - clip.from) / fps);
    }

    apply(): void {
        if (this.weight === 0 || !this.clip) return;
        const frame = this.clip.from + this.phase * (this.clip.to - this.clip.from);
        for (const { joint, anim } of this.tracks) {
            const q = joint.rotationQuaternion;
            if (q) Quaternion.SlerpToRef(q, anim.evaluate(frame) as Quaternion, this.weight, q);
        }
    }
}
