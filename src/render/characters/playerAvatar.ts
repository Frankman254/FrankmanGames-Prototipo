// El jugador en pantalla: elige la animación a partir del estado de la
// simulación y de sus sucesos, y comprueba cada `footstep` (el pie de apoyo
// tiene que estar en el suelo en ese instante) dejando una nube de polvo.
import { Color3, Mesh, MeshBuilder, StandardMaterial, Vector3, type Scene } from '@babylonjs/core';
import { FrameStats } from '../../sim/frameStats';
import { dampRadians } from '../../camera';
import type { GameEvent } from '../../sim/events';
import type { Player } from '../../sim/world';
import type { AnimEvent } from '../../world/anim';
import { pickGait, type Gait } from '../../world/locomotion';
import type { AnimState } from '../../world/rigs';
import type { HeightField } from '../../world/terrain';
import type { CharacterModel } from './characterModel';
import { spellSpeed } from './castPace';
import { GhostBody } from './ghostBody';
import { workAnim, type WorkKind } from './workAnim';

/** Referencia de los umbrales de marcha (CDX-PJ-07, 2026-12-28): con `GAIT_BAND` vuelve a caminar
 *  por debajo de 2,0 m/s y corre desde 2,26. El clip «Caminar» avanza 1,70 m/s y como mucho se
 *  acelera ×1,4: a más velocidad los pies patinan. Antes era 6 y caminaba hasta 5,1 m/s. */
export const GAIT_SPEED = 2.66;

/** Emotes que se repiten en bucle corto (máximo 4 s). */
const LOOPING_EMOTES = new Set(['dance', 'sleep']);

/** Duración máxima de un emote en bucle, en segundos. */
const EMOTE_LOOP_MAX = 4;

/**
 * La ruta y la velocidad expresan la intención de movimiento; la animación
 * cambia en cuanto se asigna la ruta, sin esperar el primer tick de
 * desplazamiento físico. `simulationRunning` corta la animación durante
 * bloqueos que siguen renderizando sin avanzar el mundo.
 */
export function isPlayerMoving(
    p: Pick<Player, 'alive' | 'path' | 'pos' | 'prevPos' | 'speed'>,
    simulationRunning: boolean,
): boolean {
    return simulationRunning && p.alive && p.path.length > 0 && p.speed > 0;
}

/** Nubecillas de polvo en el suelo para ver dónde cae cada paso. */
class Puffs {
    private readonly pool: Array<{ mesh: Mesh; ttl: number }> = [];
    private next = 0;
    private readonly mat: StandardMaterial;

    constructor(scene: Scene, size = 8) {
        this.mat = new StandardMaterial('puffMat', scene);
        this.mat.diffuseColor = new Color3(0.75, 0.68, 0.55);
        this.mat.specularColor = Color3.Black();
        this.mat.alpha = 0.55;
        for (let i = 0; i < size; i++) {
            const mesh = MeshBuilder.CreateDisc(`puff${i}`, { radius: 0.18, tessellation: 12 }, scene);
            mesh.rotation.x = Math.PI / 2;
            mesh.material = this.mat;
            mesh.isPickable = false;
            mesh.setEnabled(false);
            this.pool.push({ mesh, ttl: 0 });
        }
    }

    spawn(p: Vector3): void {
        const s = this.pool[this.next]!;
        this.next = (this.next + 1) % this.pool.length;
        s.mesh.position.set(p.x, p.y + 0.03, p.z);
        s.mesh.scaling.setAll(1);
        s.ttl = 0.45;
        s.mesh.setEnabled(true);
    }

    update(dt: number): void {
        for (const s of this.pool) {
            if (s.ttl <= 0) continue;
            s.ttl -= dt;
            s.mesh.scaling.setAll(1 + (0.45 - s.ttl) * 2.5);
            if (s.ttl <= 0) s.mesh.setEnabled(false);
        }
    }
}

/** Cuánto se ve el héroe mientras una nube lo oculta. */
const VEILED_VISIBILITY = 0.4;

export class PlayerAvatar {
    /** Pasos vistos y distancia (cm) entre el pie de apoyo y el suelo en cada uno. */
    footsteps = 0;
    readonly footError = new FrameStats(64);
    /** Recuento de eventos de animación por tipo (los recoge `main`). */
    private oneShot: AnimState | null = null;
    /** Hechizo que se está preparando, y el último preparado que aún no ha salido. */
    private preparing: Player['casting'] = null;
    private prepared: string | null = null;
    /** DW-01: si el último ataque básico fue con la mano izquierda, espejar el modelo. */
    private offhandAttack = false;
    /** Emote en curso: id del emote y tiempo restante (para los de bucle). */
    private emoteActive: { id: string; remaining: number } | null = null;
    /** Última marcha elegida (caminar/correr): se conserva al pararse. */
    private gait: Gait = 'run';
    /** Id del jugador en la simulación (lo pone la vista con cada lote de sucesos). */
    entityId = -1;
    /** Velocidad del fotograma anterior (para calcular la aceleración). */
    private prevSpeed = 0;
    /** Yaw del fotograma anterior (para calcular la velocidad de giro). */
    private prevYaw: number | null = null;
    private readonly puffs: Puffs;
    private readonly ghost: GhostBody;
    private readonly foot = new Vector3();
    /** RD-05: modelo dibujado a medias por estar en una nube; null = ninguno. */
    private veiledModel: CharacterModel | null = null;
    private visualYaw: number | null = null;
    /** CLA-OFI-01: el clip propio del oficio está sonando (para cortarlo al dejar de trabajar). */
    private workGesture: string | null = null;
    /** Clips de oficio que el modelo actual no tiene (no se reintentan en cada fotograma). */
    private missingWorkClips = new Set<string>();

    constructor(
        scene: Scene,
        private current: CharacterModel,
        private readonly ground: HeightField,
        /** Velocidad del gesto de cada hechizo: los flojos salen más rápidos. */
        private readonly castPace: (ability: string) => number = () => 1,
    ) {
        this.puffs = new Puffs(scene);
        this.ghost = new GhostBody(scene);
    }

    get model(): CharacterModel {
        return this.current;
    }

    /**
     * Cambia de modelo (otra clase u otro equipo a la vista) en el mismo sitio y
     * con la misma animación. Devuelve el anterior para que la vista lo retire.
     */
    replaceModel(m: CharacterModel): CharacterModel {
        const old = this.current;
        m.root.position.copyFrom(old.root.position);
        m.root.rotation.y = old.root.rotation.y;
        this.visualYaw = old.root.rotation.y;
        m.play(old.state ?? 'idle');
        this.current = m;
        this.missingWorkClips = new Set();
        this.workGesture = null;
        return old;
    }

    private setVeiled(on: boolean): void {
        const was = this.veiledModel;
        if (was === (on ? this.current : null)) return;
        if (was) for (const mesh of was.root.getChildMeshes()) mesh.visibility = 1;
        this.veiledModel = on ? this.current : null;
        if (on) for (const mesh of this.current.root.getChildMeshes()) mesh.visibility = VEILED_VISIBILITY;
    }

    /** Sucesos de la simulación que disparan animaciones de una vez. */
    onGameEvent(e: GameEvent): void {
        // El emote se corta al recibir daño, lanzar o teletransportarse.
        if (e.type === 'damage' && e.toPlayer) {
            this.cancelEmote();
        }
        if (e.type === 'cast' || (e.type === 'teleport' && e.entityId === this.entityId)) {
            this.cancelEmote();
        }
        let s: AnimState | null = null;
        if (e.type === 'cast') {
            s = e.ability === 'basic' ? 'attack' : 'cast';
            // DW-01: ataque básico con la mano izquierda → espejar el modelo.
            if (e.ability === 'basic' && e.hand === 'offhand') {
                this.offhandAttack = true;
            }
        }
        // Combate v2: sin evasión genérica; el salto de los desplazamientos propios (blink, intercambio, retroceso) usa su animación.
        else if (e.type === 'teleport' && e.entityId === this.entityId) s = 'evade';
        else if (e.type === 'damage' && e.toPlayer && this.model.state !== 'evade') s = 'hit';
        if (s === null) return;
        this.oneShot = s;
        // La preparación ya llevó el gesto hasta el momento del golpe: solo queda soltarlo.
        if (e.type === 'cast' && this.prepared === e.ability && this.model.state === 'cast') {
            this.model.play('cast', { speed: 1 });
            this.prepared = null;
            return;
        }
        this.model.play(s, { restart: true, speed: e.type === 'cast' ? this.castPace(e.ability) : 1 });
    }

    /** Gesto de un hechizo que se prepara: el golpe del clip cae justo al acabar la preparación. */
    private playPreparing(c: NonNullable<Player['casting']>): void {
        const m = this.model;
        if (this.preparing === c) return;
        this.preparing = c;
        this.prepared = c.ability;
        this.oneShot = null;
        this.cancelEmote();
        m.play('cast', { restart: true, speed: spellSpeed(m.impactTime('cast'), m.clipSeconds('cast'), c.total) });
    }

    /**
     * Reproduce el clip de un emote del chat. Los emotes `dance` y `sleep`
     * se repiten en bucle corto (máximo 4 s); los demás, una sola vez.
     * Moverse, lanzar o recibir daño lo corta.
     */
    playEmote(emoteId: string): void {
        const clip = `Emote_${emoteId}`;
        const ok = this.model.playNamed?.(clip, () => {
            // Clip de una sola vez terminó.
            if (this.emoteActive?.id === emoteId) {
                this.emoteActive = null;
            }
        });
        if (!ok) return;
        // Cancela el emote anterior.
        this.emoteActive = LOOPING_EMOTES.has(emoteId)
            ? { id: emoteId, remaining: EMOTE_LOOP_MAX }
            : { id: emoteId, remaining: 0 };
    }

    /** Cancela el emote en curso y vuelve al estado base. */
    private cancelEmote(): void {
        if (this.emoteActive === null) return;
        this.emoteActive = null;
        this.model.stopGesture?.();
    }

    /** Devuelve true si hay un emote activo. */
    get isEmoting(): boolean {
        return this.emoteActive !== null;
    }

    /** Coloca, orienta y anima. Devuelve los eventos de animación del fotograma. */
    sync(
        p: Player,
        x: number,
        y: number,
        z: number,
        dt: number,
        simulationRunning = true,
        riding = false,
        work: WorkKind | null = null,
        mountModel?: string,
    ): AnimEvent[] {
        const m = this.model;
        m.root.position.set(x, y, z);
        const targetYaw = -p.facing;
        // CAM-PUL-01: giro más suave (antes 22/s, que en un clic cercano parecía un latigazo).
        this.visualYaw = this.visualYaw === null ? targetYaw : dampRadians(this.visualYaw, targetYaw, 12, dt);
        m.root.rotation.y = this.visualYaw;

        // Montado no camina: anda la montura; el jinete va sentado (reposo + postura de jinete).
        const moving = !riding && isPlayerMoving(p, simulationRunning);

        // Moverse corta el emote.
        if (moving && this.emoteActive) {
            this.cancelEmote();
        }

        // Cuenta atrás del emote en bucle (dance, sleep).
        if (this.emoteActive && this.emoteActive.remaining > 0) {
            this.emoteActive.remaining -= dt;
            if (this.emoteActive.remaining <= 0) {
                this.cancelEmote();
            }
        }

        m.setPose?.(riding && p.alive ? 'ride' : null, mountModel);
        // DW-01: espejar el modelo durante el ataque de la mano izquierda.
        if (this.offhandAttack && m.state === 'attack') {
            m.root.scaling.x = -1;
        } else {
            m.root.scaling.x = 1;
            // Cuando la animación deja de ser 'attack', limpiar la bandera.
            if (this.offhandAttack && m.state !== 'attack') {
                this.offhandAttack = false;
            }
        }
        // El gesto del oficio va en bucle: se corta en cuanto deja de trabajar por lo que sea.
        if (work === null || moving || riding || !p.alive || p.casting) this.stopWork();
        if (!p.alive) {
            if (m.state !== 'death') m.play('death');
            this.oneShot = null;
        } else if (p.casting) {
            this.playPreparing(p.casting);
        } else if (this.oneShot && !m.finished && m.state === this.oneShot) {
            // Deja terminar el golpe, el hechizo, la evasión o el impacto.
        } else if (this.emoteActive && m.gesturing) {
            // El emote está en curso: no tocar la animación.
        } else if (this.emoteActive && !m.gesturing) {
            // El clip del emote terminó (no era bucle y ya se soltó): limpiar.
            this.emoteActive = null;
            m.play('idle');
        } else if (work !== null && !moving) {
            this.oneShot = null;
            this.playWork(work);
        } else {
            this.oneShot = null;
            if (!moving) {
                m.play('idle');
            } else {
                // Marcha con histéresis: paso tranquilo si el modelo sabe caminar y
                // la velocidad cae de la banda; si no tiene clip «Caminar», correr
                // como siempre. `this.gait` no se pisa al pararse: al volver a andar
                // se retoma la marcha que correspondía.
                const canWalk = m.hasClip?.('walk') ?? false;
                this.gait = pickGait(this.gait, p.speed, GAIT_SPEED, canWalk);
                m.play(this.gait);
            }
        }
        const ghost = p.alive && p.spectral === true;
        m.root.setEnabled(!ghost);
        this.ghost.root.setEnabled(ghost);
        if (ghost) this.ghost.sync(x, y, z, p.facing, moving, dt);
        // RD-05: en una nube se ve a medias, para que el jugador sepa que está oculto.
        this.setVeiled(p.concealed === true);
        if (!p.alive) m.setEmissive(0, 0, 0);
        else if (p.invulnerable > 0) m.setEmissive(0.25, 0.35, 0.45);
        else m.setEmissive(0, 0, 0);

        // Físicas secundarias: calcular aceleración y velocidad de giro.
        const currentSpeed = moving ? p.speed : 0;
        const accel = dt > 0 ? (currentSpeed - this.prevSpeed) / dt : 0;
        const currentYaw = this.visualYaw ?? 0;
        const yawRate = dt > 0 && this.prevYaw !== null ? (currentYaw - this.prevYaw) / dt : 0;
        m.setInertia?.(accel, yawRate, dt);
        this.prevSpeed = currentSpeed;
        this.prevYaw = currentYaw;

        const events = m.update(dt, currentSpeed);
        for (const ev of events) {
            if (ev.type !== 'footstep' || ghost) continue;
            m.lowestFoot(this.foot);
            this.footsteps++;
            this.footError.push(Math.abs(this.foot.y - this.ground.sample(this.foot.x, this.foot.z)) * 100);
            this.puffs.spawn(this.foot);
        }
        this.puffs.update(dt);
        return events;
    }

    /**
     * CLA-OFI-01: gesto de trabajo en bucle. Si el GLB trae el clip del oficio (`Minar`…), ese;
     * si no, el estado de reserva (golpe o lanzar) reiniciado al terminar cada ciclo.
     */
    private playWork(kind: WorkKind): void {
        const m = this.model;
        const w = workAnim(kind);
        if (!this.missingWorkClips.has(w.clip)) {
            if (this.workGesture === w.clip && m.gesturing) return;
            // Por debajo del gesto queda el reposo, no el paso con el que llegó.
            m.play('idle');
            const ok = m.playNamed?.(w.clip, undefined, 1, true) ?? false;
            if (ok) {
                this.workGesture = w.clip;
                m.setWorkTool?.(w.tool, w.grip);
                return;
            }
            this.missingWorkClips.add(w.clip);
        }
        this.workGesture = null;
        const restart = w.loop && m.state === w.fallback && m.finished;
        if (m.state !== w.fallback || restart) m.play(w.fallback, { speed: w.speed, restart });
    }

    /** Deja de trabajar: corta el clip propio del oficio si sonaba. */
    private stopWork(): void {
        if (!this.workGesture) return;
        this.workGesture = null;
        this.model.setWorkTool?.(null);
        this.model.stopGesture?.();
    }

    /** Reinicio de partida: vuelve a reposo aunque estuviera muerto. */
    reset(): void {
        this.oneShot = null;
        this.offhandAttack = false;
        this.emoteActive = null;
        this.prevSpeed = 0;
        this.prevYaw = null;
        this.model.play('idle', { restart: true });
    }
}
