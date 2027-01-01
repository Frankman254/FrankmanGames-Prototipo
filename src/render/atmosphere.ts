// Luz y atmósfera: sol/luna direccional con sombras de alcance acotado alrededor
// del jugador, luz ambiente, niebla, cúpula de cielo con degradado, sol y
// estrellas, farolas (sólo las `maxActive` más cercanas encienden luz real) y
// una luz que acompaña al jugador (entera de noche, tenue de día: LUZ-03). Encima, el modo de
// iluminación de Opciones › Desarrollo (LUZ-02, `lightModes.ts`).
import { fogColors } from './dungeonFog';
import { FAIRY } from './fairyData';
import {
    Color3,
    DirectionalLight,
    Effect,
    HemisphericLight,
    type Material,
    Mesh,
    MeshBuilder,
    PBRMaterial,
    PointLight,
    Scene,
    ShaderMaterial,
    ShadowGenerator,
    Vector3,
    type AbstractMesh,
    type StandardMaterial,
} from '@babylonjs/core';
import { nearestLamps, sampleLighting, type LightingDef, type LightState } from '../world/dayNight';
import type { DungeonLightDef } from '../data/dungeonSchema';
import type { LampPost } from './vegetationView';
import { devVisual } from './devVisual';
import { applyLightMode, heroLightLevel, LIGHT_MODE_DEFS, type LightMode } from './lightModes';

Effect.ShadersStore['skyDomeVertexShader'] = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
uniform float farDepth;
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = worldViewProjection * vec4(position, 1.0);
  // La cúpula se pinta siempre pegada al plano lejano, mida lo que mida la cámara: si la
  // esfera quedaba más allá de maxZ se recortaba el centro de la vista y salía un círculo
  // del color de fondo que seguía a la cámara (2026-12-10).
  gl_Position.z = gl_Position.w * farDepth;
}`;

Effect.ShadersStore['skyDomeFragmentShader'] = `
precision highp float;
varying vec3 vDir;
uniform vec3 zenith;
uniform vec3 horizon;
uniform vec3 haze;
uniform vec3 toSun;
uniform vec3 sunColor;
uniform float stars;
float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
void main() {
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);
  vec3 col = mix(horizon, zenith, pow(up, 0.55));
  // Bajo el horizonte, el color de la bruma: lo lejano se funde con él.
  col = d.y < 0.0 ? haze : mix(haze, col, smoothstep(0.0, 0.12, d.y));
  float s = max(dot(d, normalize(toSun)), 0.0);
  col += sunColor * (pow(s, 900.0) * 6.0 + pow(s, 12.0) * 0.25) * step(-0.05, toSun.y);
  // Estrellas: celdas de una rejilla en la dirección, sólo cerca del cénit.
  vec3 cell = floor(d * 220.0);
  float star = step(0.9975, hash(cell)) * smoothstep(0.05, 0.35, d.y);
  col += vec3(star * stars);
  gl_FragColor = vec4(col, 1.0);
}`;

/** Luz del momento con el tiempo encima: menos sol y ambiente con nubes, más niebla y cielo teñido. */
function withWeather(s: LightState, w: Atmosphere['weather']): LightState {
    if (w.dim === 0 && w.fog === 0 && w.tint.every((c) => c === 1)) return s;
    const tint = (c: [number, number, number]): [number, number, number] => [
        Math.min(1, c[0] * w.tint[0]),
        Math.min(1, c[1] * w.tint[1]),
        Math.min(1, c[2] * w.tint[2]),
    ];
    const day = 1 - s.stars;
    return {
        ...s,
        // Las nubes tapan el sol. De noche ya no hay sol que tapar: sin esto, con aguacero no se veía nada.
        sun: s.sun * (1 - w.dim * day),
        ambient: s.ambient * (1 - w.dim * 0.5 * day),
        fogDensity: Math.max(0, s.fogDensity + w.fog),
        zenith: tint(s.zenith),
        horizon: tint(s.horizon),
        haze: tint(s.haze),
        sunColor: tint(s.sunColor),
    };
}

/**
 * Enciende o apaga una luz sólo si cambia. `Light.setEnabled` recorre todas las mallas
 * de la escena y marca sus materiales para recompilar luces aunque el valor sea el mismo:
 * llamado en cada fotograma, costaba varios ms con miles de mallas.
 */
function lightOn(light: PointLight, on: boolean): void {
    if (light.isEnabled(false) !== on) light.setEnabled(on);
}

/** Distancia de cámara con la que se ajustó la niebla de los datos. */
const FOG_REFERENCE_DISTANCE = 20;

const WORK_LIGHT = {
    sun: 1.5,
    sunColor: [1, 0.97, 0.9] as [number, number, number],
    ambient: 1.1,
    skyColor: [0.95, 0.96, 1] as [number, number, number],
    groundColor: [0.6, 0.57, 0.52] as [number, number, number],
};

export class Atmosphere {
    readonly sun: DirectionalLight;
    readonly ambient: HemisphericLight;
    readonly shadows: ShadowGenerator;
    private readonly sky: Mesh;
    private readonly skyMat: ShaderMaterial;
    private readonly lampLights: PointLight[] = [];
    private readonly playerLight: PointLight;
    private lampPick = 0;
    /** Niebla mínima (la pone la distancia de visión, para que el corte lejano no se vea). */
    minFogDensity = 0;
    /** Tiempo de la zona del jugador (lo pone `WeatherView`): oscurece la luz, suma niebla y tiñe el cielo. */
    weather: { dim: number; fog: number; tint: [number, number, number] } = { dim: 0, fog: 0, tint: [1, 1, 1] };
    state: LightState;
    private readonly tmp = new Vector3();
    /** CLA-BARR2: farolas de una zona aparte (la barriada); mientras no es null, sustituye a las del mapa. */
    zoneLamps: readonly LampPost[] | null = null;
    /** HADA-01: luz del hada (punto y color) y de los enemigos cercanos; las pone la vista cada fotograma. */
    fairyAt: { x: number; y: number; z: number; color: readonly [number, number, number] } | null = null;
    enemiesAt: readonly { x: number; y: number; z: number }[] = [];
    private readonly fairyLight: PointLight;
    private readonly enemyLights: PointLight[] = [];
    /** Interior (piso de mazmorra): luz fija sin ciclo de día y antorchas en lugar de farolas. */
    private interior: { light: DungeonLightDef; torches: readonly LampPost[]; time: number } | null = null;

    constructor(
        private readonly scene: Scene,
        private readonly def: LightingDef,
        private readonly lamps: readonly LampPost[],
        private readonly lanternMat: StandardMaterial,
    ) {
        this.ambient = new HemisphericLight('ambient', new Vector3(0, 1, 0), scene);
        this.sun = new DirectionalLight('sun', new Vector3(0, -1, 0), scene);
        // Sombras sólo alrededor del jugador: el frustum ortográfico es fijo y sigue al foco.
        this.sun.autoUpdateExtends = false;
        this.sun.autoCalcShadowZBounds = false;
        this.sun.shadowFrustumSize = def.shadows.rangeMeters;
        this.sun.shadowMinZ = 1;
        this.sun.shadowMaxZ = 260;
        this.shadows = new ShadowGenerator(def.shadows.mapSize, this.sun);
        this.shadows.usePercentageCloserFiltering = true;
        this.shadows.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
        this.shadows.bias = 0.0015;
        // Sin rayas en las laderas (acné de sombra).
        this.shadows.normalBias = 0.02;
        this.shadows.normalBias = 0.02;
        this.shadows.setDarkness(def.shadows.darkness);
        // F13: el mapa de sombras costaba casi la mitad del cuadro; se rehace uno de cada dos.
        this.shadows.getShadowMap()!.refreshRate = 2;

        for (let i = 0; i < def.lamps.maxActive; i++) {
            const l = new PointLight(`lampLight${i}`, Vector3.Zero(), scene);
            l.diffuse = new Color3(...def.lamps.color);
            l.specular = Color3.Black();
            l.range = def.lamps.range;
            this.lampLights.push(l);
        }
        this.playerLight = new PointLight('playerLight', Vector3.Zero(), scene);
        this.playerLight.diffuse = new Color3(...def.playerLight.color);
        this.playerLight.specular = Color3.Black();
        this.playerLight.range = def.playerLight.range;
        this.fairyLight = new PointLight('fairyLight', Vector3.Zero(), scene);
        this.fairyLight.specular = Color3.Black();
        this.fairyLight.range = FAIRY.light.range;
        // PN1-03: la luz del hada no se apaga nunca; sin hada se queda a intensidad 0. Los
        // materiales congelados (vegetación, ambiente, casas) compilan su shader una sola vez con
        // las luces encendidas en ese momento: encenderla tarde la dejaba fuera de los trozos ya
        // compilados y de noche iluminaba unas páginas del mundo y otras no, «como por cuadrantes».
        // Encendida desde aquí, todos los shaders la cuentan. Recompilarlos al cambiar las luces
        // costaba 100–500 ms por cambio (medido en Electron).
        this.fairyLight.intensity = 0;
        for (let i = 0; i < FAIRY.enemyLight.count; i++) {
            const l = new PointLight(`enemyLight${i}`, Vector3.Zero(), scene);
            l.diffuse = new Color3(...FAIRY.enemyLight.color);
            l.specular = Color3.Black();
            l.range = FAIRY.enemyLight.range;
            lightOn(l, false);
            this.enemyLights.push(l);
        }

        this.sky = MeshBuilder.CreateSphere(
            'sky',
            { diameter: 9000, segments: 24, sideOrientation: Mesh.BACKSIDE },
            scene,
        );
        this.sky.infiniteDistance = true;
        this.sky.isPickable = false;
        this.sky.applyFog = false;
        this.skyMat = new ShaderMaterial('skyMat', scene, 'skyDome', {
            attributes: ['position'],
            uniforms: ['haze', 'worldViewProjection', 'zenith', 'horizon', 'toSun', 'sunColor', 'stars', 'farDepth'],
        });
        // Profundidad del plano lejano en NDC (casi 1; casi 0 con el búfer de profundidad invertido).
        this.skyMat.setFloat('farDepth', scene.getEngine().useReverseDepthBuffer ? 1e-6 : 0.999999);
        this.skyMat.backFaceCulling = false;
        this.skyMat.disableDepthWrite = true;
        this.sky.material = this.skyMat;
        this.sky.renderingGroupId = 0;

        scene.fogMode = Scene.FOGMODE_EXP2;
        // Cualquier material (también los de enemigos que nacen después) admite
        // sol + ambiente + farolas + luz del jugador.
        const maxLights = 2 + def.lamps.maxActive + 1 + 1 + FAIRY.enemyLight.count;
        const widen = (mat: Material): void => {
            const m = mat as Material & { maxSimultaneousLights?: number };
            if (typeof m.maxSimultaneousLights === 'number' && m.maxSimultaneousLights < maxLights)
                m.maxSimultaneousLights = maxLights;
            // LUZ-04: misma caída que el suelo (alcance de la luz). Con la física (1/d²) de noche los
            // faroles iluminaban el piso y dejaban en negro al héroe, a los personajes y a los monstruos.
            if (mat instanceof PBRMaterial) mat.usePhysicalLightFalloff = false;
        };
        scene.materials.forEach(widen);
        scene.onNewMaterialAddedObservable.add(widen);

        this.state = sampleLighting(def, def.startTime);
    }

    /**
     * Distancia de la cámara al personaje. La niebla se mide desde la cámara: al alejarla, lo que
     * rodea al personaje se teñía de azul. La densidad se reparte para que alrededor del personaje
     * se vea igual que a la distancia de siempre (F14).
     */
    cameraDistance = FOG_REFERENCE_DISTANCE;

    /** Metros de vuelo sobre el suelo: arriba la bruma se aclara y se ve más lejos. */
    altitude = 0;

    private fogFor(density: number): number {
        return (
            (density * Math.min(1, FOG_REFERENCE_DISTANCE / Math.max(1, this.cameraDistance))) /
            (1 + this.altitude / 12)
        );
    }

    /** Todos los que pueden proyectar sombra; al mapa sólo van los cercanos al foco. */
    private readonly casters: AbstractMesh[] = [];
    private casterPick = 0;

    addCasters(meshes: readonly AbstractMesh[]): void {
        this.casters.push(...meshes);
        this.casterPick = 0;
    }

    removeCasters(meshes: readonly AbstractMesh[]): void {
        const gone = new Set(meshes);
        for (let i = this.casters.length - 1; i >= 0; i--) if (gone.has(this.casters[i]!)) this.casters.splice(i, 1);
        const list = this.shadows.getShadowMap()!.renderList!;
        for (let i = list.length - 1; i >= 0; i--) if (gone.has(list[i]!)) list.splice(i, 1);
    }

    /**
     * El mapa de sombras no descarta por su frustum: se le pasan sólo las mallas
     * (trozos de 32 m) cuya caja toca el cuadrado de sombras alrededor del foco.
     */
    /**
     * Piezas que no proyectan: los filamentos luminosos del personaje (`:glow`), los aros de
     * aviso, el cristal de las farolas y las monedas miden menos de 40 cm — en un mapa de
     * 2048 px que cubre 68 m su sombra era un borrón invisible que costaba una llamada por
     * fotograma y media. Se excluyen por tamaño, no por nombre, para que valga en cualquier
     * modelo nuevo.
     */
    private static readonly tiny = new Vector3(0.4, 0.4, 0.4);

    private pickCasters(focus: Vector3): void {
        const half = this.def.shadows.rangeMeters / 2 + 8;
        const list = this.shadows.getShadowMap()!.renderList!;
        const picked = this.picked;
        const size = Atmosphere.tiny;
        picked.length = 0;
        // Quien borra sus mallas no siempre llama a `removeCasters` (PNJ, recolectables): las
        // borradas se quitan aquí, o la lista las retenía para siempre con todo su modelo.
        let keep = 0;
        for (const m of this.casters) if (!m.isDisposed()) this.casters[keep++] = m;
        this.casters.length = keep;
        for (const m of this.casters) {
            // Las envolturas de clic y las piezas apagadas no pintan: tampoco proyectan.
            if (!m.isEnabled() || !m.isVisible) continue;
            const b = m.getBoundingInfo().boundingBox;
            size.set(
                b.maximumWorld.x - b.minimumWorld.x,
                b.maximumWorld.y - b.minimumWorld.y,
                b.maximumWorld.z - b.minimumWorld.z,
            );
            if (size.x < 0.4 && size.y < 0.4 && size.z < 0.4) continue;
            if (b.maximumWorld.x < focus.x - half || b.minimumWorld.x > focus.x + half) continue;
            if (b.maximumWorld.z < focus.z - half || b.minimumWorld.z > focus.z + half) continue;
            picked.push(m);
        }
        // La lista del mapa está observada: vaciarla y llenarla con `push` hacía que Babylon
        // marcara las luces de todas las mallas de la escena (recompilar) cada 10 fotogramas.
        // Se sustituye de una vez y sólo si cambió.
        if (picked.length === list.length && picked.every((m, i) => list[i] === m)) return;
        list.splice(0, list.length, ...picked);
    }

    private readonly picked: AbstractMesh[] = [];

    /**
     * Calidad de sombras de las opciones: «no» apaga el mapa de sombras; «bajas»
     * usa un mapa de la mitad de lado sin filtrado suave; «altas» es lo de
     * `lighting.json` con filtrado PCF.
     */
    setShadowQuality(level: 'no' | 'bajas' | 'altas'): void {
        this.sun.shadowEnabled = level !== 'no';
        const size = level === 'bajas' ? Math.max(512, this.def.shadows.mapSize / 2) : this.def.shadows.mapSize;
        const map = this.shadows.getShadowMap()!;
        if (map.getSize().width !== size) map.resize(size);
        // Creador (2026-11-07): sombras bruscas. Siempre filtrado PCF (borde suave); en «bajas» más barato.
        // El muestreo de Poisson dejaba un borde granulado.
        this.shadows.usePoissonSampling = false;
        this.shadows.usePercentageCloserFiltering = true;
        this.shadows.filteringQuality = level === 'altas' ? ShadowGenerator.QUALITY_HIGH : ShadowGenerator.QUALITY_LOW;
    }

    private shadowMode: LightMode | null = null;

    /** Oscuridad de las sombras según el modo; sólo se toca cuando el modo cambia. */
    private syncShadowMode(mode: LightMode): void {
        if (this.shadowMode === mode) return;
        this.shadowMode = mode;
        this.shadows.setDarkness(LIGHT_MODE_DEFS[mode].shadowDarkness ?? this.def.shadows.darkness);
    }

    /** Luz pareja para trabajar en un interior: la pone el editor. */
    workLight = false;

    /** Entra en un interior (o vuelve al exterior con null). El reloj del día se detiene dentro. */
    setInterior(light: DungeonLightDef | null, torches: readonly LampPost[] = []): void {
        this.interior = light ? { light, torches, time: 0 } : null;
        this.sky.setEnabled(light === null);
        this.lampPick = 0;
        const lamp = light ? light.torch : { ...this.def.lamps, flicker: 0 };
        for (const l of this.lampLights) {
            l.diffuse.set(...lamp.color);
            l.range = lamp.range;
        }
        const pl = light ? light.playerLight : this.def.playerLight;
        this.playerLight.diffuse.set(...pl.color);
        this.playerLight.range = pl.range;
    }

    get isInterior(): boolean {
        return this.interior !== null;
    }

    /** Luz de interior: ambiente fijo, una luz cenital tenue y las antorchas más cercanas con parpadeo. */
    private updateInterior(frameSeconds: number, focus: Vector3): void {
        const it = this.interior!;
        const l = it.light;
        const dv = devVisual();
        this.syncShadowMode(dv.lightMode);
        const lit = this.workLight ? { ...l, ...WORK_LIGHT, fogDensity: 0 } : applyLightMode(l, dv.lightMode);
        it.time += frameSeconds;
        this.sun.direction.set(0.25, -1, 0.35);
        this.sun.position.set(focus.x - 0.25 * 60, focus.y + 60, focus.z - 0.35 * 60);
        this.sun.intensity = lit.sun;
        this.sun.diffuse.set(...lit.sunColor);
        this.sun.specular.set(0, 0, 0);
        this.ambient.intensity = lit.ambient;
        this.ambient.diffuse.set(...lit.skyColor);
        this.ambient.groundColor.set(...lit.groundColor);
        this.ambient.specular.set(0, 0, 0);
        this.scene.fogDensity = this.workLight ? 0 : l.fogDensity;
        this.scene.fogColor.set(...l.fogColor);
        // El vacío toma el fondo de la neblina: si no, entre el muro y ella quedaba una franja negra.
        const { deep } = fogColors(l.fogColor);
        this.scene.clearColor.set(deep.r, deep.g, deep.b, 1);
        this.lanternMat.emissiveColor.set(0, 0, 0);
        if (this.lampPick-- <= 0) {
            this.lampPick = 15;
            const idx = nearestLamps(it.torches, focus.x, focus.z, this.lampLights.length);
            this.lampLights.forEach((light, i) => {
                const t = idx[i] !== undefined ? it.torches[idx[i]!] : undefined;
                lightOn(light, t !== undefined);
                if (t) light.position.set(t.x, t.y, t.z);
            });
        }
        // Parpadeo: dos senos por antorcha con fase propia (sin azar: no depende del ritmo de fotogramas).
        this.lampLights.forEach((light, i) => {
            const ph = light.position.x * 1.7 + light.position.z * 2.3 + i;
            const n = 0.5 * Math.sin(it.time * 9.1 + ph) + 0.5 * Math.sin(it.time * 13.7 + ph * 1.3);
            light.intensity = l.torch.intensity * (1 - l.torch.flicker * (0.5 + 0.5 * n));
        });
        const pl = this.def.playerLight;
        lightOn(this.playerLight, dv.heroLight);
        this.playerLight.intensity = l.playerLight.intensity;
        this.playerLight.position.set(focus.x, focus.y + pl.height, focus.z);
        this.placeTestLights(1);
    }

    /** HADA-01: luces de prueba del hada y de los enemigos cercanos; `level` = 1 de noche y en la cripta. */
    private placeTestLights(level: number): void {
        const dv = devVisual();
        const f = this.fairyAt;
        const fOn = dv.fairyLight && f !== null && level > 0.01;
        if (fOn && f) {
            this.fairyLight.position.set(f.x, f.y, f.z);
            this.fairyLight.diffuse.set(...f.color);
            this.fairyLight.intensity = FAIRY.light.intensity * level;
        } else this.fairyLight.intensity = 0;
        const e = FAIRY.enemyLight;
        this.enemyLights.forEach((l, i) => {
            const p = this.enemiesAt[i];
            const on = dv.enemyLight && p !== undefined && level > 0.01;
            lightOn(l, on);
            if (on && p) {
                l.position.set(p.x, p.y + e.height, p.z);
                l.intensity = e.intensity * level;
            }
        });
    }

    /** Aplica la luz de la hora `t` (la pone la simulación) alrededor de `focus`. */
    update(frameSeconds: number, focus: Vector3, t: number): void {
        if (this.casterPick-- <= 0) {
            this.casterPick = 10;
            this.pickCasters(focus);
        }
        if (this.interior) {
            this.updateInterior(frameSeconds, focus);
            return;
        }
        const dv = devVisual();
        this.syncShadowMode(dv.lightMode);
        const s = (this.state = applyLightMode(withWeather(sampleLighting(this.def, t), this.weather), dv.lightMode));

        this.sun.direction.set(-s.toLight[0], -s.toLight[1], -s.toLight[2]);
        this.sun.position.set(focus.x + s.toLight[0] * 120, focus.y + s.toLight[1] * 120, focus.z + s.toLight[2] * 120);
        this.sun.intensity = s.sun;
        this.sun.diffuse.set(...s.sunColor);
        this.sun.specular.set(s.sunColor[0] * 0.3, s.sunColor[1] * 0.3, s.sunColor[2] * 0.3);
        this.ambient.intensity = s.ambient;
        this.ambient.diffuse.set(...s.skyColor);
        this.ambient.groundColor.set(...s.groundColor);
        this.ambient.specular.set(0, 0, 0);

        this.scene.fogDensity = this.fogFor(Math.max(s.fogDensity, this.minFogDensity));
        this.scene.fogColor.set(...s.haze);
        this.scene.clearColor.set(s.haze[0], s.haze[1], s.haze[2], 1);
        this.skyMat.setColor3('zenith', new Color3(...s.zenith));
        this.skyMat.setColor3('horizon', new Color3(...s.horizon));
        this.skyMat.setColor3('haze', new Color3(...s.haze));
        this.skyMat.setVector3('toSun', this.tmp.set(...s.toSun));
        this.skyMat.setColor3('sunColor', new Color3(...s.sunColor));
        this.skyMat.setFloat('stars', s.stars);

        // Farolas: el farol brilla siempre que estén encendidas; la luz real sólo
        // en las más cercanas (se reelige cada 15 fotogramas).
        const on = s.lampsOn;
        this.lanternMat.emissiveColor.set(
            this.def.lamps.color[0] * on,
            this.def.lamps.color[1] * on,
            this.def.lamps.color[2] * on,
        );
        if (this.lampPick-- <= 0) {
            this.lampPick = 15;
            const lamps = this.zoneLamps ?? this.lamps;
            const idx = on > 0.01 ? nearestLamps(lamps, focus.x, focus.z, this.lampLights.length) : [];
            this.lampLights.forEach((l, i) => {
                const lamp = idx[i] !== undefined ? lamps[idx[i]!] : undefined;
                lightOn(l, lamp !== undefined);
                if (lamp) l.position.set(lamp.x, lamp.y - 0.3, lamp.z);
            });
        }
        for (const l of this.lampLights) l.intensity = this.def.lamps.intensity * on;

        const pl = this.def.playerLight;
        const hero = heroLightLevel(s, dv.lightMode, dv.heroLight);
        lightOn(this.playerLight, hero > 0.01);
        this.playerLight.intensity = pl.intensity * hero;
        this.playerLight.position.set(focus.x, focus.y + pl.height, focus.z);
        this.placeTestLights(heroLightLevel(s, dv.lightMode, true));
    }
}
