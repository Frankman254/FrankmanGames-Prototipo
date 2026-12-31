// Efectos de hechizos por elemento: destello en la mano al lanzar, proyectiles
// con estela que vuelan a la velocidad de la simulación, impactos, áreas con la
// forma real del hechizo (círculo en el punto apuntado si toca, cono, línea) y
// zonas persistentes. Sólo lee sucesos y estado de la simulación.
import {
    Color3,
    MeshBuilder,
    Quaternion,
    Vector3,
    type LinesMesh,
    type Mesh,
    type ParticleSystem,
    type Scene,
    StandardMaterial,
    type TransformNode,
} from '@babylonjs/core';
import { TransformNode as Node } from '@babylonjs/core';
import type { ShapeDef } from '../../data/schema';
import type { FxDef } from '../../data/fxSchema';
import type { SpellSignature } from '../../data/spellFxTypes';
import type { Element } from '../../rpg/contracts';
import { isQuietHeal, type GameEvent } from '../../sim/events';
import type { Vec2 } from '../../core/vec2';
import type { World } from '../../sim/world';
import type { HeightField } from '../../world/terrain';
import { shapeMesh } from '../enemyView';
import { devVisual } from '../devVisual';
import { arcApex, arcPoint, arcSeconds, arcTangent, groundDistance } from './arcShot';
import { getAimSkin } from './aimSkins';
import { BurstPool, glowMaterial, retire, trail } from './particles';
import { loadEnemyStyles } from '../../data/enemyStyles';
import { EnemySpellFx } from './enemySpellFx';
import { SignatureFx, type CasterPose } from './spellSignature';
import { ProfileFxManager, StaticSpellProfileRegistry } from './spellProfile';
import type { SpellProfileRegistry } from './spellProfile';

interface Flash {
    node: TransformNode;
    mesh: Mesh;
    mat: StandardMaterial;
    ttl: number;
    total: number;
    grow: number;
    alpha: number;
}

interface Projectile {
    mesh: Mesh;
    trail: ParticleSystem;
    targetId: number;
    speed: number;
    element: Element;
    jitter: number;
    /** Línea: va de `from` a `to` en `total` segundos sin buscar objetivo. */
    line?: { from: Vector3; to: Vector3; t: number; total: number };
    /** VFX-04: arco hasta un punto del suelo; al caer llama a `land`. */
    arc?: { from: Vector3; to: Vector3; apex: number; t: number; total: number; land: () => void };
}

/** Combate v2: lo que se está apuntando (modos con indicador), lo da `main.ts`. */
/** RD-06: alto del muro de hielo (solo vista; la sim lo trata como pared). */
const WALL_HEIGHT = 1.6;

export interface AimPreview {
    spellId: string;
    /** Punto del suelo bajo el cursor y enemigo bajo el cursor. */
    point: Vec2;
    targetId: number | null;
}

interface AimFx {
    spellId: string;
    node: TransformNode;
    mesh: Mesh | null;
    ok: StandardMaterial;
    bad: StandardMaterial;
    /** Anillo bajo el enemigo apuntado (hechizos de un objetivo). */
    marker: Mesh;
}

interface ZoneFx {
    disc: Mesh;
    ring: Mesh;
    mat: StandardMaterial;
    sparks: ParticleSystem;
    emitter: Vector3;
}

/** Áreas con forma dibujable en el suelo; «self» y «single» no la tienen (VFX-02). */
export function hasAreaShape(type: string): boolean {
    return type !== 'self' && type !== 'single';
}

/** Elemento de un suceso de daño o de un lanzamiento, a partir de su etiqueta. */
export function elementOf(world: World, tag: string | null): Element {
    if (!tag) return 'earth';
    const c = world.content;
    if (tag === 'basic') return world.character.weapon()?.weapon?.element ?? 'earth';
    const spell = c.spells[tag];
    if (spell) return spell.element;
    const [kind, id] = tag.split(':');
    if (kind === 'status' && id) {
        const t = c.statuses[id]?.tick?.effect;
        return t && t.type === 'damage' ? t.element : 'earth';
    }
    if (kind === 'pet' && id) return c.pets[id]?.attack?.element ?? 'earth';
    if (kind === 'enemy' && id) {
        const a = world.data.enemies.archetypes[id];
        const slot = tag.split(':')[2];
        const at = slot === 'basic' ? a?.attack : a?.spells[Number(slot)];
        return at?.element ?? c.enemies[id]?.element ?? 'earth';
    }
    return 'earth';
}

export class SpellFx {
    readonly bursts: BurstPool;
    private flashes: Flash[] = [];
    private projectiles: Projectile[] = [];
    private readonly zones = new Map<number, ZoneFx>();
    /** Combate táctico: trampas que ve el jugador (las suyas tenues; las rivales sólo reveladas). */
    private readonly traps = new Map<number, { ring: Mesh; mat: StandardMaterial; own: boolean }>();
    private readonly mats = new Map<string, StandardMaterial>();
    /** RD-06: muros de hielo (Retroceso helado), uno por muro vivo, con un material compartido. */
    private readonly walls = new Map<number, Mesh>();
    private wallMat: StandardMaterial | null = null;
    private readonly tmp = new Vector3();
    private readonly arcDir = new Vector3();
    /** Punto apuntado del último lanzamiento con tiempo de carga (la sim lo guarda en `casting`). */
    private castingAim: Vec2 | null = null;
    private nextCharge = 0;
    private time = 0;
    /** Anillo del alcance mientras se carga un hechizo (Opciones → Juego). */
    showRange = true;
    private rangeRing: LinesMesh | null = null;
    /** Combate v2: hechizo que se está apuntando ahora (null = ninguno). */
    aiming: () => AimPreview | null = () => null;
    private aimFx: AimFx | null = null;
    private readonly ringPoints = Array.from({ length: RING_SEGMENTS + 1 }, () => new Vector3());
    /** Perfiles visuales por hechizo (null = sin perfiles). */
    private readonly profileRegistry: SpellProfileRegistry | null;
    /** Gestor de efectos activos de perfil (null = sin perfiles). */
    private readonly profileManager: ProfileFxManager | null;
    /** Piezas compartidas (null = sin firmas: todo por el camino genérico). */
    readonly signature: SignatureFx | null;
    private world: World | null = null;
    /** Zonas y trampas pintadas con piezas: hueco de su marca y hora a la que acaba. */
    private readonly marks = new Map<number, { slot: number; end: number; next: number }>();
    private readonly trapMarks = new Map<number, { slot: number; end: number }>();
    /**
     * Dónde estaba cada lanzador en el fotograma anterior. Las cargas y los saltos ya lo han movido
     * cuando llega el suceso, y el área real sale del sitio desde el que lanzó.
     */
    private readonly stood = new Map<number, Vec2>();
    private readonly enemySpells: EnemySpellFx | null;

    constructor(
        private readonly scene: Scene,
        private readonly fx: FxDef,
        private readonly ground: HeightField,
        /** Punto del suelo bajo el cursor ahora (para lanzamientos instantáneos). */
        private readonly cursor: () => Vec2 | null,
        /** Posición de la mano del jugador en el mundo. */
        private readonly hand: (out: Vector3) => Vector3,
        /** Perfiles por spell ID (opcional). */
        profiles?: Record<string, any>,
        /** HZ-PUL-FX: firma por spell ID; el hechizo que la tiene se pinta con las piezas compartidas. */
        signatures?: Record<string, SpellSignature>,
        /** Firmas por elemento de los hechizos de los enemigos. */
        enemySignatures?: Record<string, SpellSignature>,
    ) {
        this.signature = signatures
            ? new SignatureFx(
                  scene,
                  signatures,
                  (x, z) => this.ground.sample(x, z),
                  (id, out) => (this.world ? this.entityPos(this.world, id, out, 1) : null),
              )
            : null;
        this.enemySpells =
            this.signature && enemySignatures
                ? new EnemySpellFx(
                      this.signature,
                      enemySignatures,
                      (x, z) => this.ground.sample(x, z),
                      loadEnemyStyles(),
                  )
                : null;
        this.bursts = new BurstPool(scene, 24, 160);
        if (profiles && Object.keys(profiles).length > 0) {
            this.profileRegistry = new StaticSpellProfileRegistry(profiles);
            this.profileManager = new ProfileFxManager(scene, this.bursts, (x: number, y: number) =>
                this.ground.sample(x, y),
            );
        } else {
            this.profileRegistry = null;
            this.profileManager = null;
        }
    }

    private mat(key: string, rgb: [number, number, number], alpha: number): StandardMaterial {
        let m = this.mats.get(key);
        if (!m) {
            // Lo que se pinta sobre el suelo (áreas, zonas, anillos) va con mezcla normal.
            const ground = key.startsWith('area:') || key.startsWith('zone:') || key.startsWith('ring:');
            m = glowMaterial(this.scene, `fx:${key}`, rgb, alpha, !ground);
            this.mats.set(key, m);
        }
        return m;
    }

    /** Posición (con altura del suelo) de una entidad por id, o null. */
    /** Dónde se dibuja un cuerpo que se está deslizando (empujón), o null si está en su sitio. */
    shownAt: ((id: number) => Vec2 | null) | null = null;

    entityPos(world: World, id: number, out: Vector3, lift: number): Vector3 | null {
        const p = world.player;
        let pos: Vec2 | undefined;
        if (id === p.id) pos = p.pos;
        else
            pos =
                world.participant?.(id)?.player.pos ??
                world.enemies.get(id)?.pos ??
                world.pets.find((x) => x.id === id)?.pos;
        if (!pos) return null;
        pos = this.shownAt?.(id) ?? pos;
        return out.set(pos.x, this.ground.sample(pos.x, pos.y) + lift, pos.y);
    }

    private flash(mesh: Mesh, mat: StandardMaterial, seconds: number, grow: number, alpha: number): void {
        const node = new Node('fxFlash', this.scene);
        mesh.parent = node;
        mesh.material = mat.clone(`${mat.name}:i`)!;
        mesh.isPickable = false;
        this.flashes.push({
            node,
            mesh,
            mat: mesh.material as StandardMaterial,
            ttl: seconds,
            total: seconds,
            grow,
            alpha,
        });
    }

    handleEvents(world: World, events: readonly GameEvent[]): void {
        this.world = world;
        for (const e of events) {
            if (e.type === 'cast') {
                const sig = this.signature?.get(e.ability) ?? null;
                if (sig) this.onSignatureCast(world, sig, e);
                else this.onCast(world, e.ability, e.targetId, e.aim);
            } else if (e.type === 'homing') {
                // Proyectiles teledirigidos que no salen de un lanzamiento del jugador: reenvíos y flechas rastreadoras.
                if (this.entityPos(world, e.sourceId, this.tmp, 1.2))
                    this.launch(this.tmp.clone(), e.targetId, e.speed, elementOf(world, e.ability));
            } else if (e.type === 'reflect' || e.type === 'immune') {
                // Destello de la cúpula: reenvío (tormenta) o inmunidad (tierra).
                const col = this.fx.elements[e.type === 'reflect' ? 'lightning' : 'earth'];
                const id = e.type === 'reflect' ? e.fromId : e.targetId;
                if (this.entityPos(world, id, this.tmp, 1)) {
                    const dome = MeshBuilder.CreateSphere('fxDome', { diameter: 1.8, segments: 12 }, this.scene);
                    dome.position.copyFrom(this.tmp);
                    this.flash(dome, this.mat(`dome:${e.type}`, col.color, 0.35), 0.35, 0.4, 0.35);
                }
            } else if (e.type === 'rewind') {
                const col = this.fx.elements.frost;
                for (const at of [e.from, e.to]) {
                    this.bursts.burst(this.tmp.set(at.x, this.ground.sample(at.x, at.y) + 0.8, at.y), {
                        count: 22,
                        color: col.color,
                        core: col.core,
                        radius: 0.5,
                        speed: [0.5, 2],
                        gravity: 0,
                        life: [0.3, 0.7],
                    });
                }
            } else if (e.type === 'damage') this.onDamage(world, e);
            else if (e.type === 'heal' && !isQuietHeal(e)) {
                if (this.entityPos(world, e.targetId, this.tmp, 0.2)) {
                    this.signature?.heal(this.tmp.x, this.tmp.z, e.targetId === world.player.id);
                    this.bursts.burst(this.tmp, {
                        count: 14,
                        color: [0.4, 1, 0.5],
                        core: [0.9, 1, 0.9],
                        radius: 0.5,
                        upward: true,
                        gravity: 2,
                        speed: [0.5, 1.5],
                        life: [0.5, 0.9],
                    });
                }
            }
        }
    }

    /** Quién lanzó: `actor` si el suceso lo trae (varios jugadores); si no, el de esta pantalla. */
    private poseOf(world: World, e: { actor?: number }): CasterPose {
        const own = e.actor === undefined || e.actor === world.player.id;
        const p = own ? world.player : (world.participant?.(e.actor!)?.player ?? world.player);
        const at = this.stood.get(p.id) ?? p.pos;
        const hand = own
            ? this.hand(new Vector3())
            : new Vector3(
                  p.pos.x + Math.cos(p.facing) * 0.4,
                  this.ground.sample(p.pos.x, p.pos.y) + 1.1,
                  p.pos.y + Math.sin(p.facing) * 0.4,
              );
        return { x: at.x, z: at.y, dir: p.facing, hand, own };
    }

    /** HZ-PUL-FX: lanzamiento con firma. El área sale del hechizo y del sitio desde el que se lanzó. */
    private onSignatureCast(
        world: World,
        sig: SpellSignature,
        e: Extract<GameEvent, { type: 'cast' }> & { actor?: number },
    ): void {
        const s = world.spell(e.ability);
        const who = this.poseOf(world, e);
        const a = s.area;
        const p = world.player;
        const from = { x: who.x, y: who.z };
        const aim = e.aim ??
            (s.castTime > 0 && who.own ? this.castingAim : null) ??
            (who.own ? this.cursor() : null) ?? { x: who.x + Math.cos(who.dir), y: who.z + Math.sin(who.dir) };
        const col = this.fx.elements[elementOf(world, e.ability)];
        this.bursts.burst(who.hand, {
            count: Math.round(col.particles * (who.own ? 0.5 : 0.25)),
            color: sig.color,
            core: col.core,
            radius: 0.08,
            speed: [0.5, 2],
            size: [0.05, 0.14],
            life: [0.15, 0.32],
            gravity: 0,
        });
        const shape: ShapeDef | null = hasAreaShape(a.type) ? (a as ShapeDef) : null;
        const at = shape ? this.areaOrigin(a, aim, { pos: from }) : from;
        const swept = a.type === 'line' || a.type === 'cone';
        const dist = Math.hypot(at.x - who.x, at.y - who.z);
        const travel =
            !shape || swept
                ? 0
                : this.fx.arcShot.spells.includes(e.ability)
                  ? arcSeconds(dist, this.fx.arcShot)
                  : s.projectileSpeed
                    ? dist / s.projectileSpeed
                    : 0;
        let targetId =
            a.type !== 'single' ? null : e.targetId === undefined ? (p.lastTarget ?? p.attackTarget) : e.targetId;
        // Un apoyo con un enemigo seleccionado recae en el lanzador: se pinta donde actúa.
        if (targetId !== null && s.def?.allyTargetable && world.enemies.get(targetId)) targetId = null;
        const now = who.own ? p.pos : null;
        const arrived = now && !shape && Math.hypot(now.x - who.x, now.y - who.z) > 0.5 ? { x: now.x, z: now.y } : null;
        const kinds = s.effects.map((x) => (x as { def?: { type?: string } }).def?.type);
        // Una trampa tampoco golpea al lanzarse: su golpe llega cuando alguien la pisa.
        const harmless = !kinds.includes('damage') && !kinds.includes('trap');
        // Si sólo deja una zona, manda la zona: se pinta donde actúa de verdad (`syncZones`).
        const zoneOnly = kinds.length > 0 && kinds.every((k) => k === 'zone');
        this.signature!.cast(
            e.ability,
            sig,
            who,
            zoneOnly ? null : shape,
            { x: at.x, z: at.y },
            travel,
            targetId === null ? null : { id: targetId, speed: s.projectileSpeed },
            harmless,
            swept ? s.projectileSpeed : null,
            arrived,
        );
    }

    /** Daño: con firma, sus piezas y unas chispas de su color; sin ella, el camino genérico. */
    private onDamage(world: World, e: Extract<GameEvent, { type: 'damage' }>): void {
        const foe = e.toPlayer ? (this.enemySpells?.hitOf(e.sourceId) ?? null) : null;
        if (foe) {
            const src = world.enemies.get(e.sourceId)?.pos;
            const me = this.entityPos(world, e.targetId, this.tmp, 1);
            const dir = src && me ? Math.atan2(me.z - src.y, me.x - src.x) : 0;
            this.signature!.hit(foe.key, foe.sig, e.targetId, dir, false, true);
        }
        const sig = e.toPlayer ? null : (this.signature?.get(e.ability) ?? null);
        if (!sig || e.ability === null) {
            this.onImpact(world, e.targetId, e.ability, e.toPlayer);
            return;
        }
        if (!this.entityPos(world, e.targetId, this.tmp, 1)) return;
        const own = e.sourceId === world.player.id;
        const src = this.stood.get(e.sourceId);
        const dir = src ? Math.atan2(this.tmp.z - src.y, this.tmp.x - src.x) : world.player.facing;
        const { x, y, z } = this.tmp;
        // El crítico se celebra sobre quien lanza (`CritMarks`): aquí el golpe es el de siempre.
        this.signature!.hit(e.ability, sig, e.targetId, dir, false, own);
        const col = this.fx.elements[elementOf(world, e.ability)];
        this.bursts.burst(this.tmp.set(x, y, z), {
            count: Math.round(col.particles * 0.6 * (own ? 1 : 0.5)),
            color: sig.color,
            core: col.core,
            radius: 0.15,
            speed: [1.5, 3.5],
            size: [0.06, 0.16],
            gravity: -4,
            life: [0.18, 0.4],
        });
    }

    private onCast(world: World, ability: string, targetId?: number | null, castAim?: Vec2): void {
        const s = world.spell(ability);
        const p = world.player;
        const el = elementOf(world, ability);
        const col = this.fx.elements[el];
        const hand = this.hand(new Vector3());

        // VFX-04: el suceso trae el punto ya recortado al alcance; el cursor queda de respaldo.
        const aim = castAim ??
            (s.castTime > 0 ? this.castingAim : null) ??
            this.cursor() ?? { x: p.pos.x + Math.cos(p.facing), y: p.pos.y + Math.sin(p.facing) };
        const a = s.area;

        // ¿Hay perfil para este hechizo?
        const profile = this.profileRegistry?.get(ability) ?? null;
        if (profile && this.profileManager) {
            // Perfil: anticipación + fase de cast personalizada (solo cambia el aspecto).
            this.profileManager.playAnticipation(profile, hand, new Vector3(p.pos.x, 0, p.pos.y));
            const at = this.tmp.set(p.pos.x, this.ground.sample(p.pos.x, p.pos.y) + 0.1, p.pos.y);
            const castResult = this.profileManager.playCast(profile, at, p.facing);
            // VFX-02: un hechizo sobre uno mismo no produce suceso de daño, así que su impacto y su
            // disipación nunca se veían. Se pintan sobre el pecho del lanzador.
            if (a.type === 'self') {
                const chest = new Vector3(p.pos.x, this.ground.sample(p.pos.x, p.pos.y) + 1, p.pos.y);
                this.profileManager.playImpact(profile, chest);
                this.profileManager.playDissipation(profile, chest.clone());
            }

            // Si el perfil creó un proyectil, registrarlo para que viaje hasta el objetivo.
            if (castResult.mesh && a.type === 'single') {
                const target = targetId === undefined ? (p.lastTarget ?? p.attackTarget) : targetId;
                if (target !== null) {
                    const speed = s.projectileSpeed ?? 18;
                    const colP = this.fx.elements[el];
                    const t =
                        castResult.trail ??
                        trail(this.scene, 'fxProfileTrail', castResult.mesh, {
                            rate: 90,
                            count: 0,
                            color: colP.color,
                            core: colP.core,
                            radius: 0.05,
                            speed: [0.05, 0.3],
                            size: [0.08, 0.2],
                            life: [0.15, 0.35],
                            gravity: 0,
                        });
                    const from = hand.clone();
                    castResult.mesh.position.copyFrom(from);
                    this.projectiles.push({
                        mesh: castResult.mesh,
                        trail: t,
                        targetId: target,
                        speed,
                        element: el,
                        jitter: el === 'lightning' ? 0.12 : 0,
                    });
                } else {
                    // Sin objetivo: liberar el mesh del perfil.
                    castResult.mesh.dispose();
                    if (castResult.trail) retire(castResult.trail);
                }
            }
            // Si el perfil creó un proyectil para área line, usar launchLine con el mesh del perfil.
            if (castResult.mesh && a.type === 'line') {
                const dir = p.facing;
                const from = hand.clone();
                const to = new Vector3(p.pos.x + Math.cos(dir) * a.length, 0, p.pos.y + Math.sin(dir) * a.length);
                to.y = this.ground.sample(to.x, to.z) + 1;
                castResult.mesh.position.copyFrom(from);
                // Orientar el mesh hacia la dirección de vuelo.
                const d = to.subtract(from);
                castResult.mesh.rotation.set(Math.PI / 2, Math.atan2(d.x, d.z), 0);
                const t =
                    castResult.trail ??
                    trail(this.scene, 'fxProfileTrail', castResult.mesh, {
                        rate: 140,
                        count: 0,
                        color: this.fx.elements[el].color,
                        core: this.fx.elements[el].core,
                        radius: 0.1,
                        speed: [0.1, 0.6],
                        size: [0.1, 0.25],
                        life: [0.2, 0.5],
                        gravity: -0.5,
                    });
                this.projectiles.push({
                    mesh: castResult.mesh,
                    trail: t,
                    targetId: -1,
                    speed: 0,
                    element: el,
                    jitter: 0,
                    line: { from, to, t: 0, total: this.fx.lineSweepSeconds },
                });
            }
            // VFX-04: hechizos de área a distancia que caen en arco; la explosión espera a la caída.
            if (this.fx.arcShot.spells.includes(ability) && hasAreaShape(a.type) && a.type !== 'line') {
                const mesh = castResult.mesh ?? this.projectileMesh(el, false);
                const tr = castResult.trail ?? this.projectileTrail(mesh, el);
                const land = this.areaOrigin(a, aim, p);
                const landAt = new Vector3(land.x, this.ground.sample(land.x, land.y) + 0.1, land.y);
                this.launchArc(mesh, tr, hand.clone(), landAt, el, () => {
                    this.profileManager?.playImpact(profile, landAt.clone());
                    this.profileManager?.playDissipation(profile, landAt.clone());
                    this.buildAreaShape(s, ability, el, col, aim, p);
                });
                return;
            }
            // Un proyectil de perfil sólo viaja en áreas single y line. En las demás (self, circle,
            // cone) nadie lo movería ni lo borraría: se quedaba quieto en el suelo con su estela
            // (las «manchas» que veía el creador en la mazmorra). Se libera aquí.
            if (castResult.mesh && a.type !== 'single' && a.type !== 'line') {
                castResult.mesh.dispose();
                if (castResult.trail) retire(castResult.trail);
                castResult.mesh = undefined;
            }
            // Para áreas sin proyectil (self, circle, cone), el perfil ya pintó los efectos visuales.
            // Pero la forma real del área sigue siendo útil como referencia visual.
            // VFX-02: «self» y «single» no tienen forma de área; buildAreaShape los tomaba por una
            // línea sin longitud (malla 1×1 en NaN y ráfagas perdidas).
            if (!castResult.mesh && hasAreaShape(a.type)) {
                this.buildAreaShape(s, ability, el, col, aim, p);
            }
            return;
        }

        // Fallback genérico.
        this.bursts.burst(hand, {
            count: Math.round(col.particles * 0.7),
            color: col.color,
            core: col.core,
            radius: 0.08,
            speed: [0.5, 2.2],
            size: [0.06, 0.18],
            life: [0.15, 0.35],
            gravity: 0,
        });
        const orb = MeshBuilder.CreateSphere('fxCastOrb', { diameter: 0.25, segments: 8 }, this.scene);
        orb.position.copyFrom(hand);
        this.flash(orb, this.mat(`orb:${el}`, col.core, 0.9), this.fx.castFlashSeconds, 2.4, 0.9);

        if (a.type === 'single') {
            if (s.projectileSpeed) {
                // La selección puede haber cambiado desde que se emitió el suceso.
                // Solo los sucesos antiguos, sin objetivo, consultan el estado actual.
                const target = targetId === undefined ? (p.lastTarget ?? p.attackTarget) : targetId;
                if (target !== null) this.launch(hand, target, s.projectileSpeed, el);
            }
            return;
        }
        if (a.type === 'self') {
            // Sobre el lanzador: anillo de partículas que sube.
            const at = this.tmp.set(p.pos.x, this.ground.sample(p.pos.x, p.pos.y) + 0.1, p.pos.y);
            this.bursts.burst(at, {
                count: col.particles,
                color: col.color,
                core: col.core,
                radius: 0.7,
                upward: true,
                speed: [0.6, 1.8],
                gravity: 1.5,
                life: [0.5, 0.9],
                size: [0.08, 0.2],
            });
            const ring = MeshBuilder.CreateTorus(
                'fxSelfRing',
                { diameter: 1.4, thickness: 0.06, tessellation: 32 },
                this.scene,
            );
            ring.position.copyFrom(at);
            this.flash(ring, this.mat(`ring:${el}`, col.color, 0.8), this.fx.areaFlashSeconds, 0.6, 0.8);
            return;
        }
        // VFX-04: sin perfil, el arco usa la bola genérica y la forma real al caer.
        if (this.fx.arcShot.spells.includes(ability) && a.type !== 'line') {
            const mesh = this.projectileMesh(el, false);
            const land = this.areaOrigin(a, aim, p);
            const landAt = new Vector3(land.x, this.ground.sample(land.x, land.y) + 0.1, land.y);
            this.launchArc(mesh, this.projectileTrail(mesh, el), hand.clone(), landAt, el, () =>
                this.buildAreaShape(s, ability, el, col, aim, p),
            );
            return;
        }
        // Áreas con su forma real y su origen real.
        this.buildAreaShape(s, ability, el, col, aim, p);
    }

    /** Centro del área: el punto apuntado en las áreas «en el objetivo», el lanzador en las demás. */
    private areaOrigin(
        a: any,
        aim: { x: number; y: number },
        p: { pos: { x: number; y: number } },
    ): { x: number; y: number } {
        return (a.type === 'circle' && a.atTarget) ||
            a.type === 'cross' ||
            a.type === 'star' ||
            (a.type === 'square' && a.atTarget)
            ? aim
            : p.pos;
    }

    private projectileTrail(mesh: Mesh, el: Element): ParticleSystem {
        const col = this.fx.elements[el];
        return trail(this.scene, 'fxTrail', mesh, {
            rate: 90,
            count: 0,
            color: col.color,
            core: col.core,
            radius: 0.05,
            speed: [0.05, 0.3],
            size: [0.08, 0.2],
            life: [0.15, 0.35],
            gravity: 0,
        });
    }

    /** VFX-04: proyectil en parábola de `from` a `to`, altura y duración según la distancia. */
    private launchArc(mesh: Mesh, tr: ParticleSystem, from: Vector3, to: Vector3, el: Element, land: () => void): void {
        const dist = groundDistance(from, to);
        mesh.position.copyFrom(from);
        this.projectiles.push({
            mesh,
            trail: tr,
            targetId: -1,
            speed: 0,
            element: el,
            jitter: 0,
            arc: {
                from,
                to,
                apex: arcApex(dist, this.fx.arcShot),
                t: 0,
                total: arcSeconds(dist, this.fx.arcShot),
                land,
            },
        });
        this.orientArc(mesh, from, to, arcApex(dist, this.fx.arcShot), 0);
    }

    /** Apunta el eje Y de la malla (el de los conos y cilindros) a lo largo del vuelo. */
    private orientArc(mesh: Mesh, from: Vector3, to: Vector3, apex: number, k: number): void {
        const d = arcTangent(from, to, apex, k, this.arcDir);
        this.arcDir.normalize();
        if (!Number.isFinite(d.x + d.y + d.z) || this.arcDir.lengthSquared() < 1e-6) return;
        mesh.rotationQuaternion ??= new Quaternion();
        Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly, this.arcDir, mesh.rotationQuaternion);
    }

    /** Construye la forma visual del área (genérico o perfil sin proyectil). */
    private buildAreaShape(
        s: { area: any },
        ability: string,
        el: Element,
        col: { color: [number, number, number]; core: [number, number, number]; particles: number },
        aim: { x: number; y: number },
        p: { pos: { x: number; y: number }; facing: number },
    ): void {
        const a = s.area;
        const shape: ShapeDef =
            a.type === 'circle'
                ? { type: 'circle', radius: a.radius }
                : a.type === 'cone'
                  ? { type: 'cone', length: a.length, angleDeg: a.angleDeg }
                  : a.type === 'cross'
                    ? { type: 'cross', arm: a.arm, width: a.width }
                    : a.type === 'square'
                      ? { type: 'square', size: a.size }
                      : a.type === 'star'
                        ? { type: 'star', arm: a.arm, width: a.width }
                        : { type: 'line', length: a.length, width: a.width };
        const origin = this.areaOrigin(a, aim, p);
        const dir = p.facing;
        const m = shapeMesh(this.scene, 'fxArea', shape);
        const node = new Node('fxAreaNode', this.scene);
        node.position.set(origin.x, this.ground.sample(origin.x, origin.y) + 0.08, origin.y);
        node.rotation.y = shape.type === 'cone' ? -(dir - (shape.angleDeg * Math.PI) / 360) : -dir;
        m.parent = node;
        m.material = this.mat(`area:${el}`, col.color, 0.55).clone('fxArea:i')!;
        this.flashes.push({
            node,
            mesh: m,
            mat: m.material as StandardMaterial,
            ttl: this.fx.areaFlashSeconds,
            total: this.fx.areaFlashSeconds,
            grow: 0.12,
            alpha: 0.55,
        });
        // Partículas repartidas por la forma.
        for (const pt of samplesOf(shape, origin, dir)) {
            this.bursts.burst(this.tmp.set(pt.x, this.ground.sample(pt.x, pt.y) + 0.15, pt.y), {
                count: Math.max(3, Math.round(col.particles / 4)),
                color: col.color,
                core: col.core,
                radius: 0.35,
                speed: [0.5, 2],
                gravity: el === 'fire' || el === 'lightning' ? 1.5 : -1.5,
                life: [0.3, 0.6],
            });
        }
        if (a.type === 'line' && this.fx.lineProjectiles && this.fx.lineProjectiles.includes(ability)) {
            const from = this.hand(new Vector3());
            const to = new Vector3(p.pos.x + Math.cos(dir) * a.length, 0, p.pos.y + Math.sin(dir) * a.length);
            to.y = this.ground.sample(to.x, to.z) + 1;
            this.launchLine(from, to, el);
        }
    }

    private projectileMesh(el: Element, elongated: boolean): Mesh {
        const col = this.fx.elements[el];
        const size = this.fx.projectileSize;
        const m = elongated
            ? MeshBuilder.CreateCylinder(
                  'fxLance',
                  { height: size * 7, diameterTop: 0, diameterBottom: size * 1.2, tessellation: 6 },
                  this.scene,
              )
            : el === 'lightning'
              ? MeshBuilder.CreateIcoSphere('fxBolt', { radius: size * 0.7, subdivisions: 1 }, this.scene)
              : MeshBuilder.CreateSphere('fxBolt', { diameter: size, segments: 8 }, this.scene);
        m.material = this.mat(`core:${el}`, col.core, 1);
        m.isPickable = false;
        return m;
    }

    private launch(from: Vector3, targetId: number, speed: number, el: Element): void {
        const col = this.fx.elements[el];
        const mesh = this.projectileMesh(el, false);
        mesh.position.copyFrom(from);
        const t = trail(this.scene, 'fxTrail', mesh, {
            rate: 90,
            count: 0,
            color: col.color,
            core: col.core,
            radius: 0.05,
            speed: [0.05, 0.3],
            size: [0.08, 0.2],
            life: [0.15, 0.35],
            gravity: 0,
        });
        this.projectiles.push({ mesh, trail: t, targetId, speed, element: el, jitter: el === 'lightning' ? 0.12 : 0 });
    }

    private launchLine(from: Vector3, to: Vector3, el: Element): void {
        const col = this.fx.elements[el];
        const mesh = this.projectileMesh(el, true);
        mesh.position.copyFrom(from);
        // El cono nace a lo largo de Y: se tumba hacia la dirección de vuelo.
        const d = to.subtract(from);
        mesh.rotation.set(Math.PI / 2, Math.atan2(d.x, d.z), 0);
        const t = trail(this.scene, 'fxTrail', mesh, {
            rate: 140,
            count: 0,
            color: col.color,
            core: col.core,
            radius: 0.1,
            speed: [0.1, 0.6],
            size: [0.1, 0.25],
            life: [0.2, 0.5],
            gravity: -0.5,
        });
        this.projectiles.push({
            mesh,
            trail: t,
            targetId: -1,
            speed: 0,
            element: el,
            jitter: 0,
            line: { from, to, t: 0, total: this.fx.lineSweepSeconds },
        });
    }

    private onImpact(world: World, targetId: number, ability: string | null, toPlayer: boolean): void {
        if (!this.entityPos(world, targetId, this.tmp, 1)) return;
        // VFX-04: el daño entra al lanzar, pero la explosión se pinta al caer el proyectil en arco.
        if (ability && this.fx.arcShot.spells.includes(ability)) return;

        // ¿Hay perfil para este hechizo?
        if (ability && this.profileRegistry?.has(ability) && this.profileManager) {
            const profile = this.profileRegistry.get(ability)!;
            this.profileManager.playImpact(profile, this.tmp.clone());
            this.profileManager.playDissipation(profile, this.tmp.clone());
            return;
        }

        // Fallback genérico.
        const el = toPlayer && ability === null ? 'earth' : elementOf(world, ability);
        const col = this.fx.elements[el];
        const n = Math.round(col.particles * (ability?.startsWith('status:') ? 0.35 : 1));
        this.bursts.burst(this.tmp, {
            count: n,
            color: toPlayer && ability === null ? [1, 0.3, 0.25] : col.color,
            core: col.core,
            radius: 0.2,
            speed: [1.5, 3.5],
            gravity: -4,
            life: [0.2, 0.45],
        });
    }

    /** Luz que se junta en la mano mientras se prepara un hechizo: crece hasta soltarlo. */
    private chargeGlow(world: World, ability: string, part: number): void {
        this.nextCharge = this.time + 0.07;
        const col = this.fx.elements[elementOf(world, ability)];
        const color = this.signature?.get(ability)?.color ?? col.color;
        const hand = this.hand(new Vector3());
        this.bursts.burst(hand, {
            count: 2 + Math.round(5 * part),
            color,
            core: col.core,
            radius: 0.12 + 0.2 * part,
            speed: [0.1, 0.5 + part],
            size: [0.06 + 0.06 * part, 0.14 + 0.2 * part],
            life: [0.15, 0.32],
            gravity: 0,
        });
    }

    sync(world: World, frameSeconds: number): void {
        this.time += frameSeconds;
        this.world = world;
        this.signature?.sync(frameSeconds);
        this.enemySpells?.sync(world.enemies.list, (e) => world.enemyActor(e).info.element, frameSeconds);
        this.stood.clear();
        const ids = world.participantIds?.() ?? [world.player.id];
        for (const id of ids) {
            const at = id === world.player.id ? world.player.pos : world.participant(id)?.player.pos;
            if (at) this.stood.set(id, { x: at.x, y: at.y });
        }
        const casting = world.player.casting;
        if (casting) this.castingAim = casting.aim;
        if (casting && this.time >= this.nextCharge) this.chargeGlow(world, casting.ability, 1 - casting.remaining / casting.total);
        this.syncRangeRing(world);
        this.syncAim(world);
        // Efectos activos de perfil.
        this.profileManager?.sync(frameSeconds);

        this.flashes = this.flashes.filter((f) => {
            f.ttl -= frameSeconds;
            const k = 1 - Math.max(0, f.ttl) / f.total;
            f.node.scaling.setAll(1 + f.grow * k);
            f.mat.alpha = f.alpha * (1 - k);
            if (f.ttl > 0) return true;
            f.mat.dispose();
            f.node.dispose(false, false);
            return false;
        });

        this.projectiles = this.projectiles.filter((pr) => {
            let done = false;
            if (pr.arc) {
                const arc = pr.arc;
                arc.t += frameSeconds;
                const k = Math.min(1, arc.t / arc.total);
                arcPoint(arc.from, arc.to, arc.apex, k, pr.mesh.position);
                this.orientArc(pr.mesh, arc.from, arc.to, arc.apex, k);
                done = k >= 1;
                if (done) arc.land();
            } else if (pr.line) {
                pr.line.t += frameSeconds;
                const k = Math.min(1, pr.line.t / pr.line.total);
                Vector3.LerpToRef(pr.line.from, pr.line.to, k, pr.mesh.position);
                done = k >= 1;
            } else if (!this.entityPos(world, pr.targetId, this.tmp, 1)) {
                done = true; // el objetivo ya no existe
            } else {
                const d = this.tmp.subtract(pr.mesh.position);
                const len = d.length();
                const step = pr.speed * frameSeconds;
                if (len <= step + 0.3) done = true;
                else pr.mesh.position.addInPlace(d.scaleInPlace(step / len));
                if (pr.jitter > 0)
                    pr.mesh.position.addInPlaceFromFloats(
                        (Math.random() - 0.5) * pr.jitter,
                        (Math.random() - 0.5) * pr.jitter,
                        (Math.random() - 0.5) * pr.jitter,
                    );
                pr.mesh.rotation.y += frameSeconds * 12;
            }
            if (!done) return true;
            retire(pr.trail);
            pr.trail.emitter = pr.mesh.position.clone();
            pr.mesh.dispose();
            return false;
        });

        this.syncZones(world);
        this.syncTraps(world);
        this.syncWalls(world);
    }

    /**
     * RD-06: bloque de hielo del tamaño exacto del muro de la sim (largo × grosor), girado hacia
     * donde mira. Sube del suelo en 0,2 s y se hunde en los últimos 0,4 s.
     */
    private syncWalls(world: World): void {
        const seen = new Set<number>();
        for (const w of world.walls.list) {
            seen.add(w.id);
            let m = this.walls.get(w.id);
            if (!m) {
                m = MeshBuilder.CreateBox(
                    `fxWall${w.id}`,
                    { width: w.thickness, depth: w.length, height: WALL_HEIGHT },
                    this.scene,
                );
                m.material = this.iceMaterial();
                m.isPickable = false;
                m.rotation.y = -w.dir;
                this.walls.set(w.id, m);
            }
            const rise = Math.min(1, w.age / 0.2);
            const sink = Math.min(1, Math.max(0, (w.duration - w.age) / 0.4));
            const k = Math.max(0.02, Math.min(rise, sink));
            m.scaling.y = k;
            m.position.set(
                w.center.x,
                this.ground.sample(w.center.x, w.center.y) + (WALL_HEIGHT * k) / 2 - 0.05,
                w.center.y,
            );
        }
        for (const [id, m] of this.walls) {
            if (seen.has(id)) continue;
            m.dispose();
            this.walls.delete(id);
        }
    }

    private iceMaterial(): StandardMaterial {
        if (this.wallMat) return this.wallMat;
        const rgb = this.fx.elements.frost.color;
        const m = new StandardMaterial('fx:wall:ice', this.scene);
        m.diffuseColor = new Color3(0.35 + rgb[0] * 0.25, 0.62 + rgb[1] * 0.2, 0.9);
        m.emissiveColor = new Color3(rgb[0] * 0.18, rgb[1] * 0.28, rgb[2] * 0.42);
        m.specularColor = new Color3(0.9, 0.95, 1);
        m.specularPower = 64;
        m.alpha = 0.72;
        this.wallMat = m;
        return m;
    }

    /** Anillo en el suelo por trampa visible: tenue y del color del elemento si es propia, rojizo y latiendo si es rival revelada. */
    private syncTraps(world: World): void {
        const seen = new Set<number>();
        for (const t of world.visibleTraps('player')) {
            seen.add(t.id);
            let v = this.traps.get(t.id);
            if (v && v.own !== t.own) {
                v.ring.dispose();
                v.mat.dispose();
                v = undefined;
            }
            if (!v) {
                const rgb: [number, number, number] = t.own
                    ? this.fx.elements[elementOf(world, t.tag)].color
                    : [1, 0.25, 0.2];
                const ring = MeshBuilder.CreateTorus(
                    `fxTrap${t.id}`,
                    { diameter: t.radius * 2, thickness: 0.05, tessellation: 40 },
                    this.scene,
                );
                const mat = this.mat(`ring:trap`, rgb, 1).clone(`fxTrap${t.id}:mat`)!;
                mat.diffuseColor = new Color3(...rgb);
                mat.emissiveColor = new Color3(...rgb);
                ring.material = mat;
                ring.isPickable = false;
                v = { ring, mat, own: t.own };
                this.traps.set(t.id, v);
                const sig = t.own ? this.signature?.get(t.tag) : null;
                if (sig && !this.trapMarks.has(t.id)) {
                    const slot = this.signature!.trap(sig, t.x, t.y, t.radius);
                    this.trapMarks.set(t.id, { slot, end: this.signature!.pieces.endOf(slot) });
                }
            }
            v.ring.position.set(t.x, this.ground.sample(t.x, t.y) + 0.07, t.y);
            v.mat.alpha = t.own ? 0.22 : 0.45 + 0.25 * Math.sin(this.time * 6 + t.id);
        }
        for (const [id, v] of this.traps) {
            if (seen.has(id)) continue;
            v.ring.dispose();
            v.mat.dispose();
            this.traps.delete(id);
            const m = this.trapMarks.get(id);
            if (m) this.signature?.pieces.endArea(m.slot, m.end);
            this.trapMarks.delete(id);
        }
    }

    /** Zona con firma: una marca que dura lo que la zona y, de cuando en cuando, sus piezas. */
    private syncMark(sig: SpellSignature, world: World, z: World['zones'][number]): void {
        const fx = this.signature!;
        const own = z.caster.id === world.player.id;
        const m = this.marks.get(z.id);
        if (!m) {
            // Dos zonas del mismo hechizo en el mismo sitio (daño y estado) son una sola a la vista.
            const twin = world.zones.some(
                (o) => o.id < z.id && o.tag === z.tag && Math.hypot(o.pos.x - z.pos.x, o.pos.y - z.pos.y) < 0.1,
            );
            const slot = twin ? -1 : fx.zone(sig, z.pos.x, z.pos.y, z.radius, z.remaining, own);
            this.marks.set(z.id, { slot, end: slot < 0 ? 0 : fx.pieces.endOf(slot), next: this.time + 0.7 });
        } else if (m.slot >= 0 && this.time >= m.next && z.remaining > 0.7) {
            m.next = this.time + 0.55;
            fx.linger(sig, z.pos.x, z.pos.y, z.radius, own);
        }
    }

    private syncZones(world: World): void {
        const seen = new Set<number>();
        for (const z of world.zones) {
            seen.add(z.id);
            // Las zonas de las reacciones las dibuja `ReactionFx`.
            if (z.tag.startsWith('reaction:')) continue;
            let v = this.zones.get(z.id);
            const y = this.ground.sample(z.pos.x, z.pos.y);
            const sig = this.signature?.get(z.tag);
            if (sig) {
                this.syncMark(sig, world, z);
                continue;
            }
            if (!v) {
                const el = elementOf(world, z.tag);
                const col = this.fx.elements[el];
                const disc = MeshBuilder.CreateDisc(
                    `fxZone${z.id}`,
                    { radius: z.radius, tessellation: 40 },
                    this.scene,
                );
                disc.rotation.x = Math.PI / 2;
                const mat = this.mat(`zone:${el}`, col.color, 0.25).clone(`fxZone${z.id}:mat`)!;
                disc.material = mat;
                disc.isPickable = false;
                const ring = MeshBuilder.CreateTorus(
                    `fxZoneRing${z.id}`,
                    { diameter: z.radius * 2, thickness: 0.07, tessellation: 48 },
                    this.scene,
                );
                ring.material = this.mat(`ring:${el}`, col.color, 0.8);
                ring.isPickable = false;
                const emitter = new Vector3(z.pos.x, y + 0.1, z.pos.y);
                const sparks = trail(this.scene, `fxZoneSparks${z.id}`, emitter, {
                    rate: 40,
                    count: 0,
                    color: col.color,
                    core: col.core,
                    radius: z.radius * 0.9,
                    upward: true,
                    speed: [0.3, 1.5],
                    size: [0.06, 0.16],
                    life: [0.2, 0.5],
                    gravity: 1,
                });
                v = { disc, ring, mat, sparks, emitter };
                this.zones.set(z.id, v);
            }
            v.disc.position.set(z.pos.x, y + 0.06, z.pos.y);
            v.ring.position.set(z.pos.x, y + 0.08, z.pos.y);
            v.mat.alpha = 0.18 + 0.1 * Math.sin(this.time * 9 + z.id);
        }
        if (this.signature)
            for (const [id, m] of this.marks) {
                if (seen.has(id)) continue;
                this.signature.pieces.endArea(m.slot, m.end);
                this.marks.delete(id);
            }
        for (const [id, v] of this.zones) {
            if (seen.has(id)) continue;
            retire(v.sparks);
            v.disc.dispose();
            v.ring.dispose();
            v.mat.dispose();
            this.zones.delete(id);
        }
    }

    /**
     * Mientras el jugador carga un hechizo con objetivo o con círculo apuntado,
     * una línea pegada al suelo marca hasta dónde llega.
     */
    private syncRangeRing(world: World): void {
        const p = world.player;
        const c = p.casting;
        // Combate v2: también mientras se apunta con indicador.
        const aimed = this.aiming();
        const id = aimed?.spellId ?? c?.ability ?? null;
        const s = id !== null && this.showRange ? world.spell(id) : null;
        const r =
            s &&
            s.range > 0 &&
            (s.area.type === 'single' ||
                (s.area.type === 'circle' && s.area.atTarget) ||
                s.area.type === 'cross' ||
                (s.area as any).atTarget)
                ? s.range
                : 0;
        if (r <= 0) {
            this.rangeRing?.setEnabled(false);
            return;
        }
        this.ringPoints.forEach((pt, i) => {
            const a = (i / RING_SEGMENTS) * Math.PI * 2;
            const x = p.pos.x + Math.cos(a) * r;
            const z = p.pos.y + Math.sin(a) * r;
            pt.set(x, this.ground.sample(x, z) + 0.12, z);
        });
        if (!this.rangeRing) {
            this.rangeRing = MeshBuilder.CreateLines(
                'fxRangeRing',
                { points: this.ringPoints, updatable: true },
                this.scene,
            );
            this.rangeRing.color = new Color3(0.95, 0.85, 0.45);
            this.rangeRing.alpha = 0.7;
            this.rangeRing.isPickable = false;
        } else {
            MeshBuilder.CreateLines('fxRangeRing', { points: this.ringPoints, instance: this.rangeRing });
        }
        this.rangeRing.setEnabled(true);
    }

    /**
     * Indicador al apuntar (combate v2): la forma real del hechizo en el suelo,
     * en el cursor (círculo apuntado) o desde el jugador hacia el cursor (cono,
     * línea, círculo propio); los de un objetivo marcan al enemigo bajo el
     * cursor. Más apagado si el punto o el objetivo quedan fuera de alcance.
     */
    private syncAim(world: World): void {
        const a = this.aiming();
        if (!a || !world.player.alive) {
            this.aimFx?.node.setEnabled(false);
            this.aimFx?.marker.setEnabled(false);
            return;
        }
        const s = world.spell(a.spellId);
        if (!this.aimFx || this.aimFx.spellId !== a.spellId) this.buildAim(world, a.spellId);
        const fx = this.aimFx!;
        const p = world.player.pos;
        const ar = s.area;
        const dir = Math.atan2(a.point.y - p.y, a.point.x - p.x);
        if (fx.mesh) {
            const origin =
                (ar.type === 'circle' && ar.atTarget) ||
                ar.type === 'cross' ||
                ar.type === 'star' ||
                (ar.type === 'square' && ar.atTarget)
                    ? a.point
                    : p;
            fx.node.position.set(origin.x, this.ground.sample(origin.x, origin.y) + 0.1, origin.y);
            fx.node.rotation.y = ar.type === 'cone' ? -(dir - (ar.angleDeg * Math.PI) / 360) : -dir;
            fx.mesh.material =
                world.inRange(s, a.targetId, a.point) && world.hasLineOfSight(s, a.targetId, a.point) ? fx.ok : fx.bad;
            fx.node.setEnabled(true);
        } else {
            fx.node.setEnabled(false);
        }
        const target = ar.type === 'single' && a.targetId !== null ? world.enemies.get(a.targetId) : undefined;
        if (target && target.state !== 'dead') {
            fx.marker.position.set(target.pos.x, this.ground.sample(target.pos.x, target.pos.y) + 0.1, target.pos.y);
            fx.marker.scaling.setAll(target.radius * 2 + 0.4);
            fx.marker.material =
                world.inRange(s, a.targetId, a.point) && world.hasLineOfSight(s, a.targetId, a.point) ? fx.ok : fx.bad;
            fx.marker.setEnabled(true);
        } else {
            fx.marker.setEnabled(false);
        }
    }

    private buildAim(world: World, spellId: string): void {
        if (this.aimFx) {
            this.aimFx.node.dispose(false, false);
            this.aimFx.marker.dispose();
        }
        const s = world.spell(spellId);
        const col = this.fx.elements[elementOf(world, spellId)];
        const ok = this.mat(`area:aim:${col.color.join(',')}`, col.color, 0.38);
        const bad = this.mat('area:aim:out', [0.55, 0.55, 0.55], 0.22);
        const node = new Node('fxAimNode', this.scene);
        const a = s.area;
        let mesh: Mesh | null = null;
        if (
            a.type === 'circle' ||
            a.type === 'cone' ||
            a.type === 'line' ||
            a.type === 'cross' ||
            a.type === 'square' ||
            a.type === 'star'
        ) {
            const shape: ShapeDef =
                a.type === 'circle'
                    ? { type: 'circle', radius: a.radius }
                    : a.type === 'cone'
                      ? { type: 'cone', length: a.length, angleDeg: a.angleDeg }
                      : a.type === 'cross'
                        ? { type: 'cross', arm: a.arm, width: a.width }
                        : a.type === 'square'
                          ? { type: 'square', size: a.size }
                          : a.type === 'star'
                            ? { type: 'star', arm: a.arm, width: a.width }
                            : { type: 'line', length: a.length, width: a.width };
            mesh = shapeMesh(this.scene, 'fxAim', shape);
            mesh.parent = node;
            mesh.renderingGroupId = 1;
        }
        const skin = getAimSkin(devVisual().aimSkin);
        const marker = skin.makeTargetMarker(this.scene, ok, bad);
        marker.isPickable = false;
        this.aimFx = { spellId, node, mesh, ok, bad, marker };
    }

    reset(): void {
        this.enemySpells?.reset();
        this.rangeRing?.setEnabled(false);
        this.aimFx?.node.setEnabled(false);
        this.aimFx?.marker.setEnabled(false);
        for (const f of this.flashes) {
            f.mat.dispose();
            f.node.dispose(false, false);
        }
        for (const p of this.projectiles) {
            p.trail.dispose();
            p.mesh.dispose();
        }
        this.flashes = [];
        this.projectiles = [];
        for (const v of this.zones.values()) {
            v.sparks.dispose();
            v.disc.dispose();
            v.ring.dispose();
            v.mat.dispose();
        }
        this.marks.clear();
        this.trapMarks.clear();
        this.stood.clear();
        this.signature?.reset();
        this.zones.clear();
        for (const v of this.traps.values()) {
            v.ring.dispose();
            v.mat.dispose();
        }
        this.traps.clear();
        for (const m of this.walls.values()) m.dispose();
        this.walls.clear();
        // Efectos de perfil.
        this.profileManager?.reset();
    }
}

const RING_SEGMENTS = 64;

/** Puntos de muestra dentro de una forma (para repartir partículas). */
function samplesOf(shape: ShapeDef, origin: Vec2, dir: number): Vec2[] {
    const out: Vec2[] = [];
    const c = Math.cos(dir);
    const s = Math.sin(dir);
    const at = (fwd: number, side: number): Vec2 => ({
        x: origin.x + c * fwd - s * side,
        y: origin.y + s * fwd + c * side,
    });
    if (shape.type === 'circle') {
        out.push(origin);
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            out.push({
                x: origin.x + Math.cos(a) * shape.radius * 0.65,
                y: origin.y + Math.sin(a) * shape.radius * 0.65,
            });
        }
    } else if (shape.type === 'cone') {
        const half = (shape.angleDeg * Math.PI) / 360;
        for (const f of [0.35, 0.7, 0.95])
            for (const k of [-0.7, 0, 0.7])
                out.push(at(shape.length * f * Math.cos(half * k), shape.length * f * Math.sin(half * k)));
    } else if (shape.type === 'cross') {
        out.push(at(0, 0));
        for (const f of [0.45, 0.9])
            for (const [x, y] of [
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1],
            ] as const)
                out.push(at(shape.arm * f * x, shape.arm * f * y));
    } else if (shape.type === 'square') {
        out.push(at(0, 0));
        const h = shape.size / 2;
        for (const f of [-0.7, 0, 0.7]) for (const k of [-0.7, 0, 0.7]) out.push(at(h * f, h * k));
    } else if (shape.type === 'star') {
        out.push(at(0, 0));
        for (const f of [0.45, 0.9]) {
            for (const [x, y] of [
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1],
                [0.7, 0.7],
                [-0.7, 0.7],
                [0.7, -0.7],
                [-0.7, -0.7],
            ] as const) {
                out.push(at(shape.arm * f * x, shape.arm * f * y));
            }
        }
    } else {
        for (const f of [0.15, 0.35, 0.55, 0.75, 0.95]) out.push(at(shape.length * f, 0));
    }
    return out;
}
