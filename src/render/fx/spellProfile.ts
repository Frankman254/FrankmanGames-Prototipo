// Perfiles visuales por spell ID: cada hechizo con perfil tiene sus propias
// fases de anticipación, impacto y disipación. Los sin perfil usan el
// flujo genérico de SpellFx. No modifica daño, alcance ni balance.
import {
    Color3,
    MeshBuilder,
    StandardMaterial,
    TransformNode,
    Vector3,
    type LinesMesh,
    type Mesh,
    type ParticleSystem,
    type Scene,
} from '@babylonjs/core';
import type { FxDef } from '../../data/fxSchema';
import { BurstPool, glowMaterial, retire, trail } from './particles';
import type {
    ConeMeshDef,
    DecalDef,
    ProjectileDef,
    RingDef,
    SlashLinesDef,
    SpellFxProfile,
} from '../../data/spellFxTypes';

export type { SpellFxProfile } from '../../data/spellFxTypes';

/** Registro de perfiles por spell ID. */
export interface SpellProfileRegistry {
    get(spellId: string): SpellFxProfile | null;
    has(spellId: string): boolean;
}

/** Efecto activo con tiempo de vida. */
interface ActiveFx {
    node?: TransformNode;
    mesh?: Mesh;
    mat?: StandardMaterial;
    trail?: ParticleSystem;
    ttl: number;
    total: number;
    grow?: number;
    alpha?: number;
    rotateSpeed?: number;
}

/**
 * Crea un anillo que crece y se desvanece.
 */
export function ringBurst(scene: Scene, at: Vector3, def: RingDef, _bursts: BurstPool): ActiveFx {
    const ring = MeshBuilder.CreateTorus(
        'fxProfileRing',
        {
            diameter: def.diameter,
            thickness: def.thickness,
            tessellation: 32,
        },
        scene,
    );
    const mat = glowMaterial(scene, `fxRing:${def.color.join(',')}`, def.color, def.alpha, true);
    ring.material = mat;
    ring.isPickable = false;

    const node = new TransformNode('fxRingNode', scene);
    ring.parent = node;
    node.position.copyFrom(at);

    return {
        node,
        mesh: ring,
        mat,
        ttl: def.duration,
        total: def.duration,
        grow: def.growTo / def.diameter - 1,
        alpha: def.alpha,
        rotateSpeed: def.rotateSpeed,
    };
}

/**
 * Crea un decal en el suelo que se desvanece.
 */
export function decalDisc(scene: Scene, at: Vector3, def: DecalDef): ActiveFx {
    const radius = def.radius ?? 1;
    const disc = MeshBuilder.CreateDisc('fxDecal', { radius, tessellation: 32 }, scene);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(at.x, at.y + 0.04, at.z);
    const mat = glowMaterial(scene, `fxDecal:${def.color.join(',')}`, def.color, def.alpha, false);
    disc.material = mat;
    disc.isPickable = false;

    return {
        mesh: disc,
        mat,
        ttl: def.fadeSeconds,
        total: def.fadeSeconds,
        alpha: def.alpha,
    };
}

/**
 * Crea un cono mesh que se desvanece.
 */
export function coneMesh(scene: Scene, at: Vector3, def: ConeMeshDef, direction: number): ActiveFx {
    const cone = MeshBuilder.CreateCylinder(
        'fxCone',
        {
            height: def.height,
            diameterTop: 0,
            diameterBottom: def.diameter,
            tessellation: 24,
        },
        scene,
    );
    // El cono nace a lo largo de Y: se tumba hacia la dirección
    // Punta en el lanzador y base hacia delante, tumbado sobre el suelo.
    cone.position.set(
        at.x + (Math.cos(direction) * def.height) / 2,
        at.y,
        at.z + (Math.sin(direction) * def.height) / 2,
    );
    cone.rotation.set(-Math.PI / 2, Math.PI / 2 - direction, 0);
    const mat = glowMaterial(scene, `fxCone:${def.color.join(',')}`, def.color, def.alpha, true);
    cone.material = mat;
    cone.isPickable = false;

    return {
        mesh: cone,
        mat,
        ttl: def.fadeSeconds,
        total: def.fadeSeconds,
        alpha: def.alpha,
    };
}

/**
 * Crea líneas de slash que se desvanecen.
 */
export function slashLinesFx(scene: Scene, at: Vector3, def: SlashLinesDef): ActiveFx[] {
    const fxs: ActiveFx[] = [];
    for (let i = 0; i < def.count; i++) {
        const angle = (i / def.count) * Math.PI * 2 + Math.random() * 0.3;
        const points = [
            new Vector3(at.x, at.y, at.z),
            new Vector3(
                at.x + Math.cos(angle) * def.length,
                at.y + (Math.random() - 0.5) * 0.2,
                at.z + Math.sin(angle) * def.length,
            ),
        ];
        const lines = MeshBuilder.CreateLines(`fxSlash${i}`, { points }, scene);
        lines.color = new Color3(...def.color);
        lines.alpha = def.alpha;
        lines.isPickable = false;
        fxs.push({
            mesh: lines as unknown as Mesh,
            ttl: def.fadeSeconds,
            total: def.fadeSeconds,
            alpha: def.alpha,
        });
    }
    return fxs;
}

/**
 * Crea un proyectil personalizado.
 */
export function profileProjectile(
    scene: Scene,
    at: Vector3,
    def: ProjectileDef,
    _fx: FxDef,
): { mesh: Mesh; trail?: ParticleSystem } {
    let mesh: Mesh;
    const core = def.core;

    if (def.type === 'sphere') {
        const d = def.diameter ?? 0.2;
        mesh = MeshBuilder.CreateSphere('fxProfileProj', { diameter: d, segments: 8 }, scene);
    } else {
        const h = def.height ?? 0.35;
        const dt = def.diameterTop ?? 0;
        const db = def.diameterBottom ?? 0.08;
        mesh = MeshBuilder.CreateCylinder(
            'fxProfileProj',
            {
                height: h,
                diameterTop: dt,
                diameterBottom: db,
                tessellation: 6,
            },
            scene,
        );
    }
    mesh.position.copyFrom(at);
    const mat = glowMaterial(scene, `fxProj:${core.join(',')}`, core, 1, true);
    mesh.material = mat;
    mesh.isPickable = false;

    return { mesh };
}

/**
 * Registry simple que carga los perfiles desde un objeto JSON.
 */
export class StaticSpellProfileRegistry implements SpellProfileRegistry {
    private readonly profiles = new Map<string, SpellFxProfile>();

    constructor(raw: Record<string, SpellFxProfile>) {
        for (const [id, profile] of Object.entries(raw)) {
            this.profiles.set(id, profile);
        }
    }

    get(spellId: string): SpellFxProfile | null {
        return this.profiles.get(spellId) ?? null;
    }

    has(spellId: string): boolean {
        return this.profiles.has(spellId);
    }
}

/**
 * Gestor de efectos activos de perfil.
 */
export class ProfileFxManager {
    private _activeFx: ActiveFx[] = [];

    constructor(
        private readonly scene: Scene,
        private readonly bursts: BurstPool,
        private readonly ground: (x: number, y: number) => number,
    ) {}

    /** Ejecuta la fase de anticipación de un perfil. */
    playAnticipation(profile: SpellFxProfile, handPos: Vector3, playerPos: Vector3): void {
        const at = new Vector3(playerPos.x, this.ground(playerPos.x, playerPos.z) + 0.1, playerPos.z);

        // Destello en la mano
        this.bursts.burst(handPos, profile.anticipation.handBurst);

        // Anillo en el suelo
        const ring = ringBurst(this.scene, at, profile.anticipation.groundRing, this.bursts);
        this._activeFx.push(ring);
    }

    /** Ejecuta la fase de lanzamiento de un perfil. */
    playCast(profile: SpellFxProfile, at: Vector3, direction: number): { mesh?: Mesh; trail?: ParticleSystem } {
        const cast = profile.cast;
        const results: { mesh?: Mesh; trail?: ParticleSystem } = {};

        // Proyectil
        if (cast.projectile) {
            const proj = profileProjectile(this.scene, at, cast.projectile, {} as FxDef);
            results.mesh = proj.mesh;
            if (cast.trail) {
                results.trail = trail(this.scene, 'fxProfileTrail', proj.mesh, cast.trail);
            }
        }

        // Anillo (para áreas self)
        if (cast.ring) {
            const ring = ringBurst(this.scene, at, cast.ring, this.bursts);
            this._activeFx.push(ring);
        }

        // Onda expansiva
        if (cast.waveRing) {
            const ring = ringBurst(this.scene, at, cast.waveRing, this.bursts);
            this._activeFx.push(ring);
        }

        // Cono mesh
        if (cast.cone) {
            const cone = coneMesh(this.scene, at, cast.cone, direction);
            this._activeFx.push(cone);
        }

        // Partículas hacia arriba
        if (cast.upwardParticles) {
            this.bursts.burst(at, cast.upwardParticles);
        }

        // Partículas de escarcha
        if (cast.frostParticles) {
            this.bursts.burst(at, cast.frostParticles);
        }

        // Partículas de remolino
        if (cast.swirlParticles) {
            this.bursts.burst(at, cast.swirlParticles);
        }

        // Partículas de brasa
        if (cast.emberParticles) {
            this.bursts.burst(at, cast.emberParticles);
        }

        // Partículas de cristal
        if (cast.crystalParticles) {
            this.bursts.burst(at, cast.crystalParticles);
        }

        // Partículas de viento
        if (cast.windParticles) {
            this.bursts.burst(at, cast.windParticles);
        }

        // Partículas de agua
        if (cast.waterParticles) {
            this.bursts.burst(at, cast.waterParticles);
        }

        // Decal
        if (cast.decal) {
            const decal = decalDisc(this.scene, at, cast.decal);
            this._activeFx.push(decal);
        }

        return results;
    }

    /** Ejecuta la fase de impacto de un perfil. */
    playImpact(profile: SpellFxProfile, at: Vector3): void {
        const impact = profile.impact;

        // Explosión principal
        this.bursts.burst(at, impact.burst);

        // Anillo de impacto
        if (impact.ring) {
            const ring = ringBurst(this.scene, at, impact.ring, this.bursts);
            this._activeFx.push(ring);
        }

        // Decal de impacto
        if (impact.decal) {
            const decal = decalDisc(this.scene, at, impact.decal);
            this._activeFx.push(decal);
        }

        // Splash (agua)
        if (impact.splash) {
            this.bursts.burst(at, impact.splash);
        }

        // Cristales (hielo)
        if (impact.crystals) {
            this.bursts.burst(at, impact.crystals);
        }

        // Fragmentos de hielo
        if (impact.iceShards) {
            this.bursts.burst(at, impact.iceShards);
        }

        // Brillo (curación)
        if (impact.glow) {
            this.bursts.burst(at, impact.glow);
        }

        // Líneas de slash (aire)
        if (impact.slashLines) {
            const slashes = slashLinesFx(this.scene, at, impact.slashLines);
            this._activeFx.push(...slashes);
        }
    }

    /** Ejecuta la fase de disipación de un perfil. */
    playDissipation(profile: SpellFxProfile, at: Vector3): void {
        const diss = profile.dissipation;

        if (diss.embers) this.bursts.burst(at, diss.embers);
        if (diss.frostMist) this.bursts.burst(at, diss.frostMist);
        if (diss.windMist) this.bursts.burst(at, diss.windMist);
        if (diss.mist) this.bursts.burst(at, diss.mist);
        if (diss.fadeParticles) this.bursts.burst(at, diss.fadeParticles);
    }

    /** Actualiza los efectos activos. */
    sync(frameSeconds: number): void {
        this._activeFx = this._activeFx.filter((fx) => {
            fx.ttl -= frameSeconds;
            const k = 1 - Math.max(0, fx.ttl) / fx.total;

            if (fx.mesh && fx.mat) {
                if (fx.grow !== undefined && fx.node) {
                    fx.node.scaling.setAll(1 + fx.grow * k);
                }
                if (fx.rotateSpeed) {
                    if (fx.node) fx.node.rotation.y += fx.rotateSpeed * frameSeconds;
                }
                if (fx.alpha !== undefined) {
                    fx.mat.alpha = fx.alpha * (1 - k);
                }
            }

            // Las líneas no tienen material propio que apagar: se apagan por su propio alfa.
            if (fx.mesh && !fx.mat && fx.alpha !== undefined)
                (fx.mesh as unknown as LinesMesh).alpha = fx.alpha * (1 - k);

            if (fx.ttl > 0) return true;

            // Limpiar
            if (fx.trail) retire(fx.trail);
            fx.mat?.dispose();
            fx.mesh?.dispose();
            fx.node?.dispose(false, false);
            return false;
        });
    }

    /** Limpia todos los efectos activos. */
    reset(): void {
        for (const fx of this._activeFx) {
            if (fx.trail) retire(fx.trail);
            fx.mat?.dispose();
            fx.mesh?.dispose();
            fx.node?.dispose(false, false);
        }
        this._activeFx = [];
    }
}
