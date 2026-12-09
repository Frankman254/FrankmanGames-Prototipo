// CAM-PUL-01: pulido de cámara, zoom y clic para moverse.
import { NullEngine, Scene, Vector3 } from '@babylonjs/core';
import { describe, expect, it } from 'vitest';
import {
    DEFAULT_CAMERA_TUNING,
    distanceBeforeBlocker,
    followHeadingYaw,
    groundSafeDistance,
    lockDistance,
    lockFocus,
    lowLookLift,
    modeTarget,
    wallLiftDeg,
    wheelNotches,
    zoomDistance,
    cameraDirection,
} from '../../src/camera';
import { loadGameData } from '../../src/data';
import { CameraRig } from '../../src/render/cameraRig';
import { clickMovesPlayer, holdShouldRepath } from '../../src/ui/clickMove';

const def = loadGameData().camera;
const rigAt = (over: Partial<CameraRig> = {}): CameraRig => {
    const rig = new CameraRig(new Scene(new NullEngine()), def);
    Object.assign(rig, over);
    rig.update(new Vector3(100, 0, 100), 1 / 60);
    return rig;
};

describe('CAM-PUL-01: zoom suave', () => {
    it('ratón y panel táctil dan las mismas muescas, con tope por evento', () => {
        expect(wheelNotches(100, 0)).toBeCloseTo(1);
        expect(wheelNotches(-3, 1)).toBeCloseTo(-1);
        // Un panel táctil manda muchos eventos pequeños: la suma equivale a una muesca.
        let sum = 0;
        for (let i = 0; i < 25; i++) sum += wheelNotches(4, 0);
        expect(sum).toBeCloseTo(1);
        expect(wheelNotches(5000, 0)).toBe(1.5);
        expect(wheelNotches(0, 0)).toBe(0);
    });

    it('el zoom es multiplicativo y respeta los límites', () => {
        expect(zoomDistance(20, 1, 1.12, 2.5, 70)).toBeCloseTo(22.4);
        expect(zoomDistance(20, -1, 1.12, 2.5, 70)).toBeCloseTo(20 / 1.12);
        expect(zoomDistance(3, -10, 1.12, 2.5, 70)).toBe(2.5);
        expect(zoomDistance(60, 10, 1.12, 2.5, 70)).toBe(70);
    });

    it('la distancia que se ve llega sin saltos: una muesca no se nota de golpe', () => {
        const rig = rigAt();
        const before = rig.viewDistance;
        rig.zoomBy(3);
        rig.update(new Vector3(100, 0, 100), 1 / 60);
        const firstFrame = rig.viewDistance - before;
        expect(firstFrame).toBeGreaterThan(0);
        // En un fotograma recorre menos del 15 % del camino.
        expect(firstFrame).toBeLessThan((rig.zoom - before) * 0.15);
        for (let i = 0; i < 120; i++) rig.update(new Vector3(100, 0, 100), 1 / 60);
        expect(rig.viewDistance).toBeCloseTo(rig.zoom, 1);
    });
});

describe('CAM-PUL-01: cámara baja', () => {
    it('la inclinación mínima de los datos baja casi al ras (por debajo del horizonte)', () => {
        expect(def.minPitchDeg).toBeLessThan(0);
    });

    it('al ras el punto de mira sube y la cámara mira hacia arriba', () => {
        expect(lowLookLift(40, 14, -8, 1.1)).toBe(0);
        expect(lowLookLift(-8, 14, -8, 1.1)).toBeCloseTo(1.1);
        expect(lowLookLift(3, 14, -8, 1.1)).toBeGreaterThan(0);
    });

    it('la cámara baja se acerca por el rayo en vez de atravesar el suelo', () => {
        const dir = cameraDirection(0, -8);
        const d = groundSafeDistance({ x: 0, y: 1, z: 0 }, dir, 20, () => 0, 0.35);
        expect(d).toBeLessThan(20);
        expect(1 + dir.y * d).toBeGreaterThanOrEqual(0.35 - 1e-6);
        // En llano y con la cámara alta no se acerca nada.
        expect(groundSafeDistance({ x: 0, y: 1, z: 0 }, cameraDirection(0, 40), 20, () => 0, 1.5)).toBe(20);
    });

    it('en el rig, con el mínimo de inclinación, la cámara queda sobre el suelo y mira hacia arriba', () => {
        const rig = rigAt({ smoothing: 0 });
        rig.ground = { sample: () => 0 };
        rig.orbit(0, -10_000);
        for (let i = 0; i < 300; i++) rig.update(new Vector3(100, 0, 100), 1 / 60);
        const cam = rig.camera.position;
        expect(cam.y).toBeGreaterThan(0.3);
        expect(cam.y).toBeLessThan(1.2);
        const look = rig.lookPoint;
        expect(look.y).toBeGreaterThan(cam.y);
    });
});

describe('CAM-PUL-01: interiores', () => {
    const wallBehind = (rig: CameraRig) => {
        // Muro de 3 m de alto a 2,5 m del personaje en horizontal, entre él y la cámara.
        const d = rig.camera.position.subtract(new Vector3(100, 1, 100));
        const h = Math.hypot(d.x, d.z);
        return [{ x: 100 + (d.x / h) * 2.5, z: 100 + (d.z / h) * 2.5, hw: 0.6, hd: 0.6, top: 3 }];
    };

    it('con un muro detrás, la cámara sube por encima en vez de quedarse pegada a la cabeza', () => {
        const rig = rigAt({ smoothing: 0, blockerMode: 'inside' });
        rig.blockers = wallBehind(rig);
        for (let i = 0; i < 300; i++) rig.update(new Vector3(100, 0, 100), 1 / 60);
        const distance = rig.camera.position.subtract(new Vector3(100, 1, 100)).length();
        expect(distance).toBeGreaterThan(8);
        // Y sigue sin atravesar el muro: el rayo del foco a la cámara está libre.
        const cam = rig.camera.position;
        const d = cam.subtract(new Vector3(100, 1, 100));
        const len = d.length();
        const free = distanceBeforeBlocker(
            { x: 100, y: 1, z: 100, dx: d.x / len, dy: d.y / len, dz: d.z / len },
            len,
            rig.blockers.map((b) => ({ x: b.x, z: b.z, halfWidth: b.hw, halfDepth: b.hd, top: b.top })),
            0,
        );
        expect(free).toBeCloseTo(len, 3);
    });

    it('caso de la cripta: muro de 3,2 m a 1,5 m y cámara baja, no se queda en la cabeza', () => {
        // QA en Electron (2026-12-09): con +30° de subida la cámara quedaba a 1,7 m.
        const rig = rigAt({ smoothing: 0, blockerMode: 'inside' });
        rig.pitchDeg = 19;
        for (let i = 0; i < 30; i++) rig.update(new Vector3(100, 0, 100), 1 / 60);
        const d = rig.camera.position.subtract(new Vector3(100, 1, 100));
        const h = Math.hypot(d.x, d.z);
        rig.blockers = [{ x: 100 + (d.x / h) * 2.25, z: 100 + (d.z / h) * 2.25, hw: 9.75, hd: 0.75, top: 3.2 }];
        for (let i = 0; i < 300; i++) rig.update(new Vector3(100, 0, 100), 1 / 60);
        const distance = rig.camera.position.subtract(new Vector3(100, 1, 100)).length();
        expect(distance).toBeGreaterThan(8);
    });

    it('wallLiftDeg: 0 sin muro; lo justo con muro', () => {
        const origin = { x: 0, y: 1, z: 0 };
        expect(wallLiftDeg(origin, 0, 55, 13, [], 82, 30)).toBe(0);
        const wall = [{ x: 0, z: -3, halfWidth: 4, halfDepth: 0.5, top: 6 }];
        const lift = wallLiftDeg(origin, 0, 30, 13, wall, 82, 50);
        expect(lift).toBeGreaterThan(0);
        expect(lift).toBeLessThanOrEqual(50);
    });

    it('al entrar en un interior la cámara no se acerca por debajo de la distancia mínima', () => {
        const rig = rigAt({ blockerMode: 'inside' });
        rig.jumpTo(6);
        expect(rig.zoom).toBeGreaterThanOrEqual(rig.feel.interiorMinDistance);
        const outside = rigAt({ blockerMode: 'ray' });
        outside.jumpTo(6);
        expect(outside.zoom).toBe(6);
    });
});

describe('CAM-PUL-01: cámara inteligente', () => {
    const base = {
        target: { x: 0, y: 0, z: 0 },
        threats: [] as { x: number; z: number }[],
        pose: { yawDeg: 0, pitchDeg: 42, distance: 16 },
        dt: 1,
        manualPause: 0,
        tuning: DEFAULT_CAMERA_TUNING,
    };

    it('la semiautomática gira hacia detrás de la marcha', () => {
        const r = modeTarget({ ...base, mode: 'semiAuto', heading: { x: 5, z: 0 } });
        // Andar hacia +X: la cámara mira hacia +X (yaw 90).
        expect(r.pose.yawDeg).toBeGreaterThan(0);
        expect(r.pose.yawDeg).toBeLessThanOrEqual(90);
    });

    it('no gira parada, ni recién girada a mano, ni al recular hacia la cámara', () => {
        expect(modeTarget({ ...base, mode: 'semiAuto', heading: { x: 0.2, z: 0 } }).pose.yawDeg).toBe(0);
        expect(modeTarget({ ...base, mode: 'semiAuto', manualPause: 1, heading: { x: 5, z: 0 } }).pose.yawDeg).toBe(0);
        expect(modeTarget({ ...base, mode: 'semiAuto', heading: { x: 0, z: -5 } }).pose.yawDeg).toBe(0);
    });

    it('frena al acercarse al giro ideal, sin pasarse', () => {
        const near = followHeadingYaw(85, { x: 5, z: 0 }, 32, 1, 1.5);
        expect(near).toBeGreaterThan(85);
        expect(near).toBeLessThanOrEqual(90);
    });

    it('la automática se pone detrás del personaje mirando al enemigo', () => {
        const r = modeTarget({ ...base, mode: 'auto', threats: [{ x: 10, z: 0 }], dt: 10 });
        // Enemigo en +X: la cámara mira hacia +X (yaw 90), no hacia el personaje desde el enemigo (270).
        expect(r.pose.yawDeg).toBeCloseTo(90, 0);
    });

    it('la automática sin peligro sigue la marcha', () => {
        const r = modeTarget({ ...base, mode: 'auto', heading: { x: 5, z: 0 } });
        expect(r.pose.yawDeg).toBeGreaterThan(0);
    });

    it('en el rig la semiautomática gira al caminar', () => {
        const rig = rigAt({ mode: 'semiAuto' });
        const start = rig.yawDeg;
        for (let i = 0; i < 120; i++) rig.update(new Vector3(100 + i * 0.1, 0, 100), 1 / 60);
        expect(rig.yawDeg).not.toBeCloseTo(start, 1);
    });
});

describe('CAM-PUL-01: fijado isométrico', () => {
    it('lleva la cámara a la vista alta y al soltar vuelve a la de antes', () => {
        const rig = rigAt();
        const before = { pitch: rig.pitchDeg, zoom: rig.zoom, yaw: rig.yawDeg };
        rig.setLock(true);
        expect(rig.isLocked).toBe(true);
        expect(rig.pitchDeg).toBe(rig.feel.lockPitchDeg);
        expect(rig.zoom).toBe(rig.feel.lockDistance);
        expect(rig.yawDeg).toBe(before.yaw);
        // Llega con suavidad: el primer fotograma no salta.
        const shownPitch = (r: CameraRig) => (r as unknown as { shownPitch: number }).shownPitch;
        rig.update(new Vector3(100, 0, 100), 1 / 60);
        expect(shownPitch(rig)).toBeLessThan(rig.feel.lockPitchDeg);
        // El jugador conserva la libertad: puede girar.
        rig.orbit(50, 0);
        expect(rig.yawDeg).not.toBe(before.yaw);
        rig.setLock(false);
        expect(rig.pitchDeg).toBe(before.pitch);
        expect(rig.zoom).toBe(before.zoom);
    });

    it('el foco se desplaza hacia el objetivo fijado y la distancia lo abarca', () => {
        const f = lockFocus({ x: 0, y: 0, z: 0 }, { x: 10, z: 0 }, 0.4, 26);
        expect(f.x).toBeCloseTo(4);
        expect(lockFocus({ x: 0, y: 0, z: 0 }, { x: 100, z: 0 }, 0.4, 26).x).toBe(0);
        expect(lockDistance({ x: 0, z: 0 }, { x: 20, z: 0 }, 22, 26)).toBeGreaterThan(22);
        expect(lockDistance({ x: 0, z: 0 }, null, 22, 26)).toBe(22);
    });

    it('el rig con objetivo centra entre el personaje y el objetivo', () => {
        const rig = rigAt({ smoothing: 0 });
        rig.setLock(true);
        rig.lockPoint = { x: 110, z: 100 };
        for (let i = 0; i < 300; i++) rig.update(new Vector3(100, 0, 100), 1 / 60);
        const look = rig.lookPoint;
        expect(look.x).toBeGreaterThan(102);
        expect(look.x).toBeLessThan(106);
    });
});

describe('CAM-PUL-01: clic para moverse', () => {
    const feel = loadGameData().player;

    it('un clic sobre el personaje o muy cerca no lo mueve', () => {
        expect(feel.clickDeadZone).toBeGreaterThan(0);
        expect(clickMovesPlayer({ x: 5, y: 5 }, { x: 5, y: 5 }, feel)).toBe(false);
        expect(clickMovesPlayer({ x: 5, y: 5 }, { x: 5.5, y: 5.2 }, feel)).toBe(false);
        expect(clickMovesPlayer({ x: 5, y: 5 }, { x: 8, y: 5 }, feel)).toBe(true);
    });

    it('al mantener el clic no se retraza si el destino apenas cambia', () => {
        const me = { x: 0, y: 0 };
        expect(holdShouldRepath(me, { x: 10, y: 0 }, { x: 10.2, y: 0.1 }, feel)).toBe(false);
        expect(holdShouldRepath(me, { x: 10, y: 0 }, { x: 12, y: 0 }, feel)).toBe(true);
        expect(holdShouldRepath(me, null, { x: 0.1, y: 0 }, feel)).toBe(false);
        expect(holdShouldRepath(me, null, { x: 4, y: 0 }, feel)).toBe(true);
    });
});
