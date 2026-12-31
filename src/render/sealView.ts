// Protección de los jefes (`src/sim/bossSeal.ts`) en el mundo: la burbuja del jefe que no recibe daño y
// los objetos que la abren (`sealProps.ts`). El que toca usar ahora
// lleva halo dorado; al servir, se enciende (o se apaga, el bombillo) y suelta chispas.
import {
    Color3,
    FresnelParameters,
    MeshBuilder,
    Vector3,
    type Mesh,
    type Scene,
    type StandardMaterial,
} from '@babylonjs/core';
import type { SealObject } from '../sim/bossSeal';
import type { World } from '../sim/world';
import type { HeightField } from '../world/terrain';
import { BurstPool, glowMaterial } from './fx/particles';
import { disposeWithHalo, setHalo } from './interactOutline';
import { buildSealProp, propLight, SEAL_PROP_STYLE, type Rgb3, type Prop } from './sealProps';

interface Shell {
    mesh: Mesh;
    mat: StandardMaterial;
    /** 1 = protegido del todo; baja al abrirse. */
    strength: number;
    sealed: boolean;
}

const SHELL: Rgb3 = [0.55, 0.85, 1];

export class SealView {
    private readonly props = new Map<string, Prop>();
    private readonly shells = new Map<number, Shell>();
    private readonly sparks: BurstPool;
    private time = 0;
    private made = 0;

    constructor(
        private readonly scene: Scene,
        private readonly ground: HeightField,
    ) {
        this.sparks = new BurstPool(scene, 4, 60);
    }

    sync(world: World, alpha: number, frameSeconds: number): void {
        this.time += frameSeconds;
        const props = new Set<string>();
        const shells = new Set<number>();
        for (const v of world.sealViews()) {
            const boss = world.enemies.get(v.enemyId);
            if (!boss) continue;
            shells.add(boss.id);
            const x = boss.prevPos.x + (boss.pos.x - boss.prevPos.x) * alpha;
            const y = boss.prevPos.y + (boss.pos.y - boss.prevPos.y) * alpha;
            this.shell(boss.id, boss.radius, x, y, v.sealed, frameSeconds);
            v.objects.forEach((o, k) => {
                // El sitio va en la clave: al volver a cerrarse salen otros nuevos.
                const key = `${boss.id}:${o.kind}:${o.pos.x.toFixed(2)}:${o.pos.y.toFixed(2)}`;
                props.add(key);
                this.prop(key, o, k, frameSeconds);
            });
        }
        for (const [key, p] of this.props)
            if (!props.has(key)) {
                disposeWithHalo(p.root);
                this.props.delete(key);
            }
        for (const [id, s] of this.shells)
            if (!shells.has(id)) {
                s.mesh.dispose(false, true);
                this.shells.delete(id);
            }
    }

    reset(): void {
        for (const p of this.props.values()) disposeWithHalo(p.root);
        for (const s of this.shells.values()) s.mesh.dispose(false, true);
        this.props.clear();
        this.shells.clear();
    }

    private shell(id: number, radius: number, x: number, y: number, sealed: boolean, dt: number): void {
        let s = this.shells.get(id);
        const size = Math.max(1.5, radius * 2);
        if (!s) {
            const mat = glowMaterial(this.scene, `sello${id}`, SHELL, 1);
            // Solo se ve el borde: al jefe hay que poder leerle los golpes.
            const rim = new FresnelParameters();
            rim.leftColor = new Color3(...SHELL);
            rim.rightColor = new Color3(0.02, 0.05, 0.08);
            rim.bias = 0.05;
            rim.power = 3.5;
            mat.emissiveFresnelParameters = rim;
            mat.backFaceCulling = true;
            const mesh = MeshBuilder.CreateSphere(`selloBurbuja${id}`, { diameter: 2, segments: 24 }, this.scene);
            mesh.material = mat;
            mesh.isPickable = false;
            s = { mesh, mat, strength: 0, sealed };
            this.shells.set(id, s);
        }
        const at = new Vector3(x, this.ground.sample(x, y) + size * 0.75, y);
        if (s.sealed !== sealed) {
            s.sealed = sealed;
            this.sparks.burst(at, {
                count: sealed ? 24 : 60,
                color: SHELL,
                core: [1, 1, 1],
                radius: size * 0.8,
                speed: sealed ? [0.3, 1] : [2, 5],
                size: [0.08, 0.2],
                life: [0.4, 0.9],
                gravity: sealed ? 0.5 : -3,
            });
        }
        s.strength += ((sealed ? 1 : 0) - s.strength) * Math.min(1, dt * 6);
        s.mesh.position.copyFrom(at);
        const breath = 1 + Math.sin(this.time * 2.4) * 0.02 + (sealed ? 0 : (1 - s.strength) * 0.5);
        s.mesh.scaling.set(size * breath, size * 1.15 * breath, size * breath);
        s.mat.alpha = s.strength * (0.6 + Math.sin(this.time * 2.4) * 0.1);
        s.mesh.setEnabled(s.strength > 0.02);
    }

    private prop(key: string, o: SealObject, k: number, dt: number): void {
        let p = this.props.get(key);
        if (!p) {
            p = buildSealProp(this.scene, o.kind, k, `sello${o.kind}${this.made++}`);
            p.lit = o.lit;
            p.root.position.set(o.pos.x, this.ground.sample(o.pos.x, o.pos.y), o.pos.y);
            this.props.set(key, p);
        }
        if (p.next !== o.next) {
            p.next = o.next;
            for (const m of p.halo) setHalo(m, o.next);
        }
        if (o.lit && !p.lit) {
            p.lit = true;
            p.since = 0;
            this.sparks.burst(p.root.position.add(new Vector3(0, 1.2, 0)), {
                count: 40,
                color: p.rgb,
                core: [1, 1, 0.9],
                radius: 0.3,
                speed: [1, 3],
                size: [0.06, 0.16],
                life: [0.4, 0.9],
                gravity: -1,
            });
        }
        p.since += dt;
        const style = SEAL_PROP_STYLE[o.kind];
        const on = propLight(style.light, o, p.since);
        const flicker = 0.85 + Math.sin(this.time * 9 + k * 2) * 0.1 + Math.sin(this.time * 23 + k) * 0.05;
        const glow = 0.12 + on * 0.85 * (style.light === 'golpe' ? 1 : flicker);
        p.light.emissiveColor.set(p.rgb[0] * glow, p.rgb[1] * glow, p.rgb[2] * glow);
        if (style.used === 'suena')
            p.moving.rotation.z = p.lit
                ? Math.sin(p.since * 9) * 0.7 * Math.exp(-p.since * 0.8)
                : Math.sin(this.time * 1.3 + k) * 0.03;
        else if (style.used === 'tiembla' && p.lit)
            p.moving.rotation.z = Math.sin(p.since * 22) * 0.16 * Math.exp(-p.since * 2.5);
        else if (style.used === 'gira' && p.lit) p.moving.rotation.y = Math.min(1, p.since * 1.6) * Math.PI * 1.5;
        else if (style.used === 'rompe' && p.lit) {
            const s = Math.max(0, 1 - p.since * 5);
            p.moving.scaling.setAll(s);
            p.moving.setEnabled(s > 0);
        }
        p.flames.forEach((f, i) => {
            f.setEnabled(on > 0.05);
            const s = 1 + Math.sin(this.time * (8 + i * 3) + k + i) * 0.14;
            f.scaling.set(1, s * (style.light === 'siempre' && p.lit ? 1.5 : 1), 1);
        });
    }
}
