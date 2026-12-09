// Cámara 3D orbital que sigue a un punto con suavizado exponencial. Con la rueda
// pulsada se arrastra para girar (yaw libre, pitch con límites); la rueda hace zoom.
// Ángulos y distancia persiguen su objetivo con la suavidad elegida, y el modo
// (seguir, autoenfoque, inteligente o por casilla) y los encuadres salen de src/camera.
import { TargetCamera, Vector3, type Scene } from '@babylonjs/core';
import {
    damp,
    dampAngle,
    DEFAULT_CAMERA_TUNING,
    DEFAULT_FRAMINGS,
    blockersOccludingRay,
    distanceBeforeBlocker,
    DEFAULT_CAMERA_FEEL,
    groundClearanceAt,
    groundSafeDistance,
    lockDistance,
    lockFocus,
    lowLookLift,
    wallLiftDeg,
    zoomDistance,
    type CameraFeel,
    modeTarget,
    nextZoneCell,
    type ZoneCell,
    type CameraMode,
    type CameraThreat,
    type CameraTuning,
    type FramingId,
} from '../camera';
import type { CameraDef } from '../data/schema';

const DEG = Math.PI / 180;

/** Suavidad (0 = casi instantánea, 1 = muy suave) → velocidad de persecución por segundo. */
export function smoothingRate(smoothing: number): number {
    const s = Math.max(0, Math.min(1, smoothing));
    return 3 + (1 - s) * (1 - s) * 27;
}

export class CameraRig {
    readonly camera: TargetCamera;
    private readonly focus = new Vector3();
    /** Velocidad del foco para predecir la posición futura (suaviza el seguimiento). */
    private readonly focusVel = new Vector3();
    /** Posición anterior del objetivo para calcular su velocidad real. */
    private readonly prevGoal = new Vector3();
    private prevGoalValid = false;
    private distance: number;
    /** Ángulos pedidos en grados (empiezan en los de los datos); los que se ven los persiguen. */
    yawDeg: number;
    pitchDeg: number;
    private shownYaw: number;
    private shownPitch: number;
    private shownDistance: number;
    /** Manual, semiautomático, automático, encuadre de combate o estática por casilla. */
    mode: CameraMode = 'manual';
    /** Suavidad del movimiento (opción del jugador). */
    smoothing = 0.5;
    /** Enemigos en combate, para el autoenfoque y la cámara inteligente. */
    threats: readonly CameraThreat[] = [];
    /** Segundos que la cámara inteligente respeta un giro manual. */
    private manualPause = 0;
    private readonly tuning: CameraTuning;
    /** Casilla en uso de la cámara estática; null en los demás modos. */
    zoneCell: ZoneCell | null = null;
    /** Altura del terreno para no meter la cámara bajo una colina. */
    ground: { sample(x: number, z: number): number } | null = null;
    /** Cajas sólidas (casas, rocas grandes): la cámara se acerca al foco si la tapan. */
    blockers: ReadonlyArray<{ x: number; z: number; hw: number; hd: number; top: number }> = [];
    private initialised = false;
    /** Opciones del jugador: multiplicador de giro e inversión de ejes (se suman a las de los datos). */
    sensitivity = 1;
    invertX = false;
    invertY = false;
    /**
     * `ray`: la cámara se acerca si cualquier caja tapa el rayo (exterior: casas, rocas).
     * `inside`: también evita atravesar muros en interiores; el recorte de oclusión
     * resuelve por separado los muros bajos que tapan al jugador.
     */
    blockerMode: 'ray' | 'inside' = 'ray';
    /** Tope de distancia (interiores: la cámara no se aleja tanto); null = el de los datos. */
    distanceCap: number | null = null;
    /**
     * Índices de los blockers que tapan al personaje (entre el foco y la cámara).
     * Se actualiza cada frame en update(). Solo válido en modos Manual y Semiautomático.
     * arenaView.ts lo lee para ajustar la opacidad de los materiales correspondientes.
     */
    occludingBlockerIndices: number[] = [];
    /** Opacidad objetivo para los obstáculos que tapan (0 = transparente, 1 = opaco). */
    occludingTargetAlpha = 0.35;
    /** Suavidad de la transición de opacidad. */
    occludingFadeRate = 4;
    /** CAM-PUL-01: tacto de la cámara (zoom, cámara baja, muros, fijado). */
    readonly feel: CameraFeel;
    /** Grados que la cámara ha subido sola para ver por encima de un muro (interiores). */
    private shownLift = 0;
    /** Velocidad suavizada del personaje, para que la semiautomática siga la marcha. */
    private readonly moveVel = { x: 0, z: 0 };
    private readonly prevTarget = new Vector3();
    private prevTargetValid = false;
    /** Fijado isométrico: activo, objetivo (si lo hay) y pose de antes para volver a ella. */
    private locked = false;
    lockPoint: { x: number; z: number } | null = null;
    private beforeLock: { pitchDeg: number; distance: number } | null = null;
    /** Punto al que mira la cámara en este fotograma. */
    readonly lookPoint = new Vector3();

    constructor(
        scene: Scene,
        private def: CameraDef,
    ) {
        this.camera = new TargetCamera('cam', new Vector3(0, 10, -10), scene);
        this.camera.fov = def.fovDeg * DEG;
        this.camera.minZ = 0.3;
        this.camera.maxZ = 500;
        this.distance = def.distance;
        this.yawDeg = def.yawDeg;
        this.pitchDeg = def.pitchDeg;
        this.shownYaw = def.yawDeg;
        this.shownPitch = def.pitchDeg;
        this.shownDistance = def.distance;
        this.tuning = { ...DEFAULT_CAMERA_TUNING, ...def.tuning };
        this.feel = { ...DEFAULT_CAMERA_FEEL, ...def.feel };
    }

    /** Tope de alejamiento vigente (el de la escena o el de los datos). */
    private get maxDistance(): number {
        return this.distanceCap ?? this.def.maxDistance;
    }

    /** ¿Está activo el fijado isométrico? */
    get isLocked(): boolean {
        return this.locked;
    }

    /**
     * Fijado isométrico (CAM-PUL-01): lleva la cámara con suavidad a una vista alta,
     * buena para apuntar hechizos, sin tocar el giro. El jugador puede seguir girando y
     * haciendo zoom; al soltar el fijado vuelve a la inclinación y distancia de antes.
     */
    setLock(on: boolean): void {
        if (on === this.locked) return;
        this.locked = on;
        if (on) {
            this.beforeLock = { pitchDeg: this.pitchDeg, distance: this.distance };
            this.pitchDeg = Math.min(this.def.maxPitchDeg, Math.max(this.def.minPitchDeg, this.feel.lockPitchDeg));
            this.distance = Math.min(this.maxDistance, Math.max(this.def.minDistance, this.feel.lockDistance));
        } else {
            if (this.beforeLock) {
                this.pitchDeg = this.beforeLock.pitchDeg;
                this.distance = Math.min(this.maxDistance, Math.max(this.def.minDistance, this.beforeLock.distance));
            }
            this.beforeLock = null;
            this.lockPoint = null;
        }
        this.manualPause = this.tuning.manualPauseSeconds;
    }

    /** Distancia que se ve ahora (con su suavizado). */
    get viewDistance(): number {
        return this.shownDistance;
    }

    /**
     * Zoom en muescas (positivo aleja). CAM-PUL-01: cada muesca multiplica la distancia
     * (de cerca se afina, de lejos no hace falta girar sin fin) y la distancia que se ve
     * la persigue con `feel.zoomRate`, sin saltos.
     */
    zoomBy(notches: number): void {
        this.distance = zoomDistance(
            this.distance,
            notches,
            this.feel.zoomStepFactor,
            this.def.minDistance,
            this.maxDistance,
        );
        this.manualPause = this.tuning.manualPauseSeconds;
    }

    /** Va a un encuadre con suavidad; suelta el fijado. */
    private releaseLockSilently(): void {
        this.locked = false;
        this.beforeLock = null;
        this.lockPoint = null;
    }

    /** Va a un encuadre con suavidad. `default` es el de los datos; los demás, los de src/camera. */
    setFraming(id: FramingId): void {
        this.releaseLockSilently();
        const pose =
            id === 'default'
                ? { yawDeg: this.def.yawDeg, pitchDeg: this.def.pitchDeg, distance: this.def.distance }
                : DEFAULT_FRAMINGS[id];
        this.yawDeg = pose.yawDeg;
        this.pitchDeg = Math.min(this.def.maxPitchDeg, Math.max(this.def.minPitchDeg, pose.pitchDeg));
        this.distance = Math.min(
            this.distanceCap ?? this.def.maxDistance,
            Math.max(this.def.minDistance, pose.distance),
        );
        this.manualPause = this.tuning.manualPauseSeconds;
    }

    /** Orientación con la que se ve ahora (paneo del sonido, brújula). */
    get viewYawDeg(): number {
        return this.shownYaw;
    }

    /** Distancia actual (m) al foco. */
    get zoom(): number {
        return this.distance;
    }

    /** Pone la distancia (dentro de los límites) y salta al próximo foco sin suavizado (cambio de escena). */
    jumpTo(distance: number): void {
        // CAM-PUL-01: al entrar en un interior la cámara no se pega a la cabeza.
        const min = this.blockerMode === 'inside' ? Math.max(this.def.minDistance, this.feel.interiorMinDistance) : this.def.minDistance;
        this.distance = Math.min(this.maxDistance, Math.max(min, distance));
        this.shownDistance = this.distance;
        this.shownYaw = this.yawDeg;
        this.shownPitch = this.pitchDeg;
        this.shownLift = 0;
        this.prevTargetValid = false;
        this.initialised = false;
    }

    /** Mira hacia ese rumbo sin animar el giro (personaje nuevo: hacia quien lo recibe). */
    lookToward(yawDeg: number): void {
        this.yawDeg = yawDeg;
        this.shownYaw = yawDeg;
        this.manualPause = this.tuning.manualPauseSeconds;
    }

    /** Arrastre con la rueda pulsada, en píxeles de pantalla. */
    orbit(dx: number, dy: number): void {
        const k = this.def.orbitDegPerPixel * this.sensitivity;
        const sx = this.def.invertX !== this.invertX ? -1 : 1;
        const sy = this.def.invertY !== this.invertY ? -1 : 1;
        this.yawDeg = (this.yawDeg + dx * k * sx) % 360;
        this.pitchDeg = Math.min(this.def.maxPitchDeg, Math.max(this.def.minPitchDeg, this.pitchDeg + dy * k * sy));
        this.manualPause = this.tuning.manualPauseSeconds;
    }

    /** Giro horizontal en grados (teclas de cámara). */
    turn(deg: number): void {
        this.yawDeg = (this.yawDeg + deg * (this.def.invertX !== this.invertX ? -1 : 1)) % 360;
        this.manualPause = this.tuning.manualPauseSeconds;
    }

    update(target: Vector3, frameSeconds: number): void {
        this.manualPause = Math.max(0, this.manualPause - frameSeconds);
        this.zoneCell =
            this.mode === 'zone'
                ? nextZoneCell(this.zoneCell, target.x, target.z, Math.max(4, this.tuning.zoneCellSize))
                : null;
        // Velocidad del personaje (no del foco): la semiautomática sigue la marcha.
        if (this.prevTargetValid && frameSeconds > 0) {
            const vx = (target.x - this.prevTarget.x) / frameSeconds;
            const vz = (target.z - this.prevTarget.z) / frameSeconds;
            // Un salto (teletransporte, cambio de escena) no cuenta como marcha.
            const jump = Math.hypot(vx, vz) > 40;
            this.moveVel.x = damp(this.moveVel.x, jump ? 0 : vx, 6, frameSeconds);
            this.moveVel.z = damp(this.moveVel.z, jump ? 0 : vz, 6, frameSeconds);
        }
        this.prevTarget.copyFrom(target);
        this.prevTargetValid = true;
        const engine = this.camera.getScene().getEngine();
        const aspect = engine.getRenderHeight() > 0 ? engine.getRenderWidth() / engine.getRenderHeight() : 16 / 9;
        const goal = modeTarget({
            zone: this.zoneCell ? { cell: this.zoneCell, fovDeg: this.def.fovDeg, aspect } : undefined,
            mode: this.mode,
            target: this.locked
                ? lockFocus(target, this.lockPoint, this.feel.lockTargetWeight, this.feel.lockMaxRange)
                : target,
            threats: this.locked ? [] : this.threats,
            heading: this.locked ? undefined : this.moveVel,
            followMinSpeed: this.feel.followMinSpeed,
            pose: { yawDeg: this.yawDeg, pitchDeg: this.pitchDeg, distance: this.distance },
            dt: frameSeconds,
            manualPause: this.manualPause,
            tuning: this.tuning,
        });
        // La cámara inteligente gira sola: ese giro pasa a ser el pedido.
        this.yawDeg = goal.pose.yawDeg;
        // La casilla pide la distancia que haga falta: el tope de zoom es para el jugador.
        // Con el fijado, la cámara se aleja lo justo para ver también al objetivo.
        const wanted = this.locked
            ? Math.max(goal.pose.distance, this.lockPoint ? lockDistance(target, this.lockPoint, 0, this.feel.lockMaxRange) : 0)
            : goal.pose.distance;
        const goalDistance = this.mode === 'zone' ? wanted : Math.min(this.maxDistance, wanted);
        if (!this.initialised) {
            this.focus.set(goal.focus.x, goal.focus.y, goal.focus.z);
            this.focusVel.set(0, 0, 0);
            this.prevGoal.set(goal.focus.x, goal.focus.y, goal.focus.z);
            this.prevGoalValid = false; // aún no hay velocidad medida
            this.shownYaw = this.yawDeg;
            this.shownPitch = this.pitchDeg;
            this.shownDistance = goalDistance;
            this.initialised = true;
        } else {
            const rate = smoothingRate(this.smoothing);
            // JUG-05: predicción de velocidad para suavizar el seguimiento.
            // La cámara mira un poco adelante del objetivo, proporcional a su velocidad.
            // Velocidad real del objetivo (no del foco amortiguado), independiente del framerate.
            let goalVelX = 0, goalVelY = 0, goalVelZ = 0;
            if (this.prevGoalValid) {
                goalVelX = (goal.focus.x - this.prevGoal.x) / frameSeconds;
                goalVelY = (goal.focus.y - this.prevGoal.y) / frameSeconds;
                goalVelZ = (goal.focus.z - this.prevGoal.z) / frameSeconds;
            }
            this.prevGoal.set(goal.focus.x, goal.focus.y, goal.focus.z);
            this.prevGoalValid = true; // a partir del siguiente frame sí hay velocidad
            // Suaviza la velocidad estimada.
            const velRate = Math.max(rate * 0.5, 2);
            this.focusVel.x = damp(this.focusVel.x, goalVelX, velRate, frameSeconds);
            this.focusVel.y = damp(this.focusVel.y, goalVelY, velRate, frameSeconds);
            this.focusVel.z = damp(this.focusVel.z, goalVelZ, velRate, frameSeconds);
            // Predicción fija de 50 ms, independiente del framerate.
            const predAhead = 0.05;
            const predX = goal.focus.x + this.focusVel.x * predAhead;
            const predY = goal.focus.y + this.focusVel.y * predAhead;
            const predZ = goal.focus.z + this.focusVel.z * predAhead;
            const prevX = this.focus.x;
            const prevY = this.focus.y;
            const prevZ = this.focus.z;
            this.focus.x = damp(prevX, predX, rate, frameSeconds);
            this.focus.y = damp(prevY, predY, rate, frameSeconds);
            this.focus.z = damp(prevZ, predZ, rate, frameSeconds);
            // El giro responde más rápido que el seguimiento: va pegado a la mano.
            this.shownYaw = dampAngle(this.shownYaw, this.yawDeg, rate * 2.5, frameSeconds);
            this.shownPitch = damp(this.shownPitch, this.pitchDeg, rate * 2.5, frameSeconds);
            // CAM-PUL-01: el zoom tiene su propia velocidad, más suave que el seguimiento.
            this.shownDistance = damp(this.shownDistance, goalDistance, Math.min(rate, this.feel.zoomRate), frameSeconds);
        }
        // Interiores: si un muro tapa el rayo, la cámara sube por encima de él en vez
        // de pegarse a la cabeza; vuelve a bajar cuando el muro deja de estorbar.
        const liftGoal =
            this.blockerMode === 'inside' && this.blockers.length > 0
                ? wallLiftDeg(
                      { x: this.focus.x, y: this.focus.y + 1, z: this.focus.z },
                      this.shownYaw,
                      this.shownPitch,
                      this.shownDistance,
                      this.blockers.map((b) => ({ x: b.x, z: b.z, halfWidth: b.hw, halfDepth: b.hd, top: b.top })),
                      this.def.maxPitchDeg,
                      this.feel.wallLiftMaxDeg,
                  )
                : 0;
        const liftRate = liftGoal > this.shownLift ? this.feel.wallLiftUpRate : this.feel.wallLiftRate;
        this.shownLift = damp(this.shownLift, liftGoal, liftRate, frameSeconds);
        const pitchDeg = Math.min(this.def.maxPitchDeg, this.shownPitch + this.shownLift);
        const pitch = pitchDeg * DEG;
        const yaw = this.shownYaw * DEG;
        const dx = -Math.sin(yaw) * Math.cos(pitch);
        const dy = Math.sin(pitch);
        const dz = -Math.cos(yaw) * Math.cos(pitch);
        let dist = this.unblockedDistance(dx, dy, dz);
        const f = this.feel;
        const clearance = groundClearanceAt(
            pitchDeg,
            f.lowPitchStartDeg,
            this.def.minPitchDeg,
            this.def.groundClearance,
            f.lowGroundClearance,
        );
        // Cámara baja: se acerca por el rayo en vez de atravesar el suelo o una loma.
        if (this.ground && pitchDeg < f.lowPitchStartDeg) {
            const g = this.ground;
            dist = groundSafeDistance(
                { x: this.focus.x, y: this.focus.y + 1, z: this.focus.z },
                { x: dx, y: dy, z: dz },
                dist,
                (x, z) => g.sample(x, z),
                clearance,
                Math.min(dist, 1.2),
            );
        }
        const p = this.camera.position;
        p.set(this.focus.x + dx * dist, this.focus.y + 1 + dy * dist, this.focus.z + dz * dist);
        if (this.ground) p.y = Math.max(p.y, this.ground.sample(p.x, p.z) + clearance);
        // Mira un poco por encima de los pies para que el personaje quede centrado; al
        // ras del suelo el punto de mira sube y la cámara mira hacia arriba.
        const lift = lowLookLift(pitchDeg, f.lowPitchStartDeg, this.def.minPitchDeg, f.lowLookLift);
        this.lookPoint.set(this.focus.x, this.focus.y + 1 + lift, this.focus.z);
        this.camera.setTarget(this.lookPoint.clone());
        // JL-71: en Manual y Semiautomático, detecta qué blockers tapan al personaje
        // para que arenaView.ts los haga semitransparentes.
        if (this.mode === 'manual' || this.mode === 'semiAuto') {
            const camDist = this.shownDistance;
            // El personaje está cerca del foco; usamos un punto a 1/3 de la distancia
            // como umbral: solo los blockers entre ese punto y la cámara cuentan.
            const targetDist = camDist * 0.33;
            const camBlockers = this.blockers.map((b) => ({
                x: b.x,
                z: b.z,
                halfWidth: b.hw,
                halfDepth: b.hd,
                top: b.top,
            }));
            const ray = { x: this.focus.x, y: this.focus.y + 1, z: this.focus.z, dx, dy, dz };
            this.occludingBlockerIndices = blockersOccludingRay(ray, camDist, targetDist, camBlockers);
        } else {
            this.occludingBlockerIndices.length = 0;
        }
    }

    /** Distancia hasta la primera caja sólida en la dirección (dx, dy, dz) desde el foco.
     * JUG-05: usa colisión analítica en lugar de muestreo discreto para eliminar tirones.
     * JL-65: el modo Manual nunca reduce la distancia por obstáculos; solo se acerca si la cámara
     * quedaría dentro de una caja (para no meterse en paredes). */
    private unblockedDistance(dx: number, dy: number, dz: number): number {
        const ox = this.focus.x;
        const oy = this.focus.y + 1;
        const oz = this.focus.z;
        const blockers = this.blockers.map((b) => ({
            x: b.x,
            z: b.z,
            halfWidth: b.hw,
            halfDepth: b.hd,
            top: b.top,
        }));
        const ray = { x: ox, y: oy, z: oz, dx, dy, dz };

        // En modo Manual exterior no se reduce la distancia por obstáculos; solo se acerca
        // si la cámara quedaría dentro de una caja. En interiores sí debe detenerse ante muros.
        if (this.mode === 'manual' && this.blockerMode !== 'inside') {
            const dist = distanceBeforeBlocker(ray, this.shownDistance, blockers, 0.35);
            // Solo se acerca si la cámara quedaría dentro de una caja; de lo contrario mantiene la distancia.
            const wouldBeInside = this.wouldCameraBeInside(ray, this.shownDistance, blockers);
            if (!wouldBeInside) return this.shownDistance;
            return Math.max(this.def.minDistance * 0.5, dist);
        }

        // Por casilla la cámara va alta: acercarla por una casa rompería el encuadre.
        if (this.blockerMode === 'inside' || this.mode === 'zone') {
            // Modo interior: solo se acerca si la cámara quedaría dentro de una caja.
            const dist = distanceBeforeBlocker(ray, this.shownDistance, blockers, 0.35);
            return Math.max(this.def.minDistance * 0.5, dist);
        }

        // Modos Semiautomático, Automático y Encuadre de combate: la cámara se acerca si cualquier caja tapa el rayo.
        const dist = distanceBeforeBlocker(ray, this.shownDistance, blockers, 0.6);
        return Math.max(this.def.minDistance * 0.5, dist);
    }

    /** Comprueba si la cámara, a la distancia dada, quedaría dentro de alguna caja sólida. */
    private wouldCameraBeInside(ray: { x: number; y: number; z: number; dx: number; dy: number; dz: number }, distance: number, blockers: ReadonlyArray<{ x: number; z: number; halfWidth: number; halfDepth: number; top: number }>): boolean {
        const camX = ray.x + ray.dx * distance;
        const camY = ray.y + ray.dy * distance;
        const camZ = ray.z + ray.dz * distance;
        for (const b of blockers) {
            if (camX >= b.x - b.halfWidth && camX <= b.x + b.halfWidth &&
                camZ >= b.z - b.halfDepth && camZ <= b.z + b.halfDepth &&
                camY <= b.top) {
                return true;
            }
        }
        return false;
    }
}
