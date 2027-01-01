// MAZ-DISENO-01 (creador, 2026-12-28): «la zona fuera de los mapas no jugable debería estar cubierta por
// una neblina espesa para no dejar al jugador ver más allá de los límites».
// Una sola lámina a la altura del borde de los muros: opaca donde no se pisa y abierta sobre las salas.
// El espesor sale de una textura con la distancia al suelo; el movimiento, de un ruido que se repite.
import {
    Color3,
    Constants,
    Effect,
    MeshBuilder,
    RawTexture,
    ShaderMaterial,
    Texture,
    Vector4,
    type Mesh,
    type Scene,
} from '@babylonjs/core';
import type { DungeonFloor } from '../world/dungeon';
import { insideCut } from '../world/dungeonContour';
import {
    OCCLUSION_ALL_UNIFORMS,
    OCCLUSION_CUT_GLSL,
    OCCLUSION_FRAGMENT_UNIFORMS,
    OCCLUSION_UNIFORM_NAMES,
    OCCLUSION_SLOPE_UNIFORM,
    readOcclusionCircles,
    readOcclusionSlope,
} from './occlusion';

/** Muestras por baldosa en la textura de distancia. */
const FOG_SUB = 4;
/** Baldosas de más alrededor del piso que guarda la textura (después se repite el borde). */
const FOG_PAD = 3;
/** Metros de roca que quedan a la vista junto al muro, y metros en los que la niebla se cierra del todo. */
const FOG_CLEAR = 0.35;
const FOG_CLOSE = 0.75;
/** Metros de niebla más allá del piso: más que lo que alcanza la cámara alejada. */
const FOG_REACH = 60;
/** Distancia mayor que cabe en la textura (m). */
export const FOG_MAX_DISTANCE = 4;
const NOISE_SIZE = 64;

/** Distancia al suelo pisable más cercano (0…1 = 0…FOG_MAX_DISTANCE), con el borde redondeado del piso. */
export function fogDistance(floor: Pick<DungeonFloor, 'cells' | 'cols' | 'rows' | 'tileSize' | 'outline'>): {
    data: Uint8Array;
    width: number;
    height: number;
} {
    const { cells, cols, rows, tileSize: ts } = floor;
    const width = (cols + FOG_PAD * 2) * FOG_SUB;
    const height = (rows + FOG_PAD * 2) * FOG_SUB;
    const step = ts / FOG_SUB;
    const d = new Float32Array(width * height).fill(1e6);
    const at = (i: number): number => (i + 0.5) * step - FOG_PAD * ts;
    for (let r = 0; r < rows * FOG_SUB; r++)
        for (let c = 0; c < cols * FOG_SUB; c++)
            if (cells[Math.floor(r / FOG_SUB) * cols + Math.floor(c / FOG_SUB)])
                d[(r + FOG_PAD * FOG_SUB) * width + c + FOG_PAD * FOG_SUB] = 0;
    for (const k of floor.outline?.cuts ?? []) {
        const x0 = Math.min(k.p.x, k.p.x + k.u.x * k.du + k.v.x * k.dv);
        const x1 = Math.max(k.p.x, k.p.x + k.u.x * k.du + k.v.x * k.dv);
        const y0 = Math.min(k.p.y, k.p.y + k.u.y * k.du + k.v.y * k.dv);
        const y1 = Math.max(k.p.y, k.p.y + k.u.y * k.du + k.v.y * k.dv);
        for (let r = Math.floor((y0 + FOG_PAD * ts) / step); at(r) < y1; r++)
            for (let c = Math.floor((x0 + FOG_PAD * ts) / step); at(c) < x1; c++)
                if (insideCut(k, at(c), at(r))) d[r * width + c] = k.kind === 'rincon' ? 1e6 : 0;
    }
    // Dos pasadas (ida y vuelta): distancia casi exacta con pasos rectos y diagonales.
    const diag = step * Math.SQRT2;
    const pull = (i: number, x: number, y: number, dx: number, dy: number, w: number): void => {
        if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) return;
        d[i] = Math.min(d[i]!, d[i + dy * width + dx]! + w);
    };
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            const i = y * width + x;
            pull(i, x, y, -1, 0, step);
            pull(i, x, y, 0, -1, step);
            pull(i, x, y, -1, -1, diag);
            pull(i, x, y, 1, -1, diag);
        }
    for (let y = height - 1; y >= 0; y--)
        for (let x = width - 1; x >= 0; x--) {
            const i = y * width + x;
            pull(i, x, y, 1, 0, step);
            pull(i, x, y, 0, 1, step);
            pull(i, x, y, 1, 1, diag);
            pull(i, x, y, -1, 1, diag);
        }
    const data = Uint8Array.from(d, (v) => Math.min(255, Math.round((v / FOG_MAX_DISTANCE) * 255)));
    return { data, width, height };
}

/** Ruido de nubes que casa consigo mismo por los cuatro lados. */
export function cloudNoise(size: number): Uint8Array {
    const hash = (x: number, y: number, o: number): number => {
        const h = Math.imul(x * 374761393 + y * 668265263 + o * 982451653, 1274126177);
        return ((h ^ (h >>> 15)) >>> 0) / 4294967295;
    };
    const out = new Uint8Array(size * size);
    for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
            let sum = 0;
            let amp = 0.5;
            for (let o = 0, n = 4; o < 4; o++, n *= 2, amp /= 2) {
                const fx = (x / size) * n;
                const fy = (y / size) * n;
                const ix = Math.floor(fx);
                const iy = Math.floor(fy);
                const sx = (fx - ix) ** 2 * (3 - 2 * (fx - ix));
                const sy = (fy - iy) ** 2 * (3 - 2 * (fy - iy));
                const g = (a: number, b: number): number => hash((ix + a) % n, (iy + b) % n, o);
                const top = g(0, 0) + (g(1, 0) - g(0, 0)) * sx;
                const low = g(0, 1) + (g(1, 1) - g(0, 1)) * sx;
                sum += (top + (low - top) * sy) * amp;
            }
            out[y * size + x] = Math.round((sum / 0.9375) * 255);
        }
    return out;
}

const VERTEX = `
precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vWorld;
void main() {
  vec4 w = world * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = viewProjection * w;
}`;

const FRAGMENT = `
precision highp float;
varying vec3 vWorld;
uniform sampler2D distanceMap;
uniform sampler2D noiseMap;
uniform vec4 area;
uniform vec3 eye;
uniform vec3 deep;
uniform vec3 mist;
uniform float time;
${OCCLUSION_FRAGMENT_UNIFORMS}
${OCCLUSION_CUT_GLSL}
void main() {
  vec2 p = vWorld.xz;
  // Un velo más hondo y otro más alto: se desplazan con la mirada y la niebla gana cuerpo.
  vec2 slant = (p - eye.xz) / max(1.0, eye.y - vWorld.y);
  float slow = texture2D(noiseMap, p * 0.021 + vec2(time * 0.0055, -time * 0.0035)).r;
  float low = texture2D(noiseMap, (p + slant * 2.2) * 0.047 + vec2(-time * 0.009, time * 0.006) + slow * 0.22).r;
  float high = texture2D(noiseMap, (p - slant * 1.1) * 0.083 + vec2(time * 0.013, time * 0.008) - slow * 0.3).r;
  float body = low * 0.62 + high * 0.38;
  float d = texture2D(distanceMap, (p - area.xy) / area.zw).r * ${FOG_MAX_DISTANCE.toFixed(1)};
  // El borde se deshilacha: el ruido adelanta o atrasa la niebla sin llegar nunca al suelo.
  float close = smoothstep(${FOG_CLEAR.toFixed(2)}, ${FOG_CLOSE.toFixed(2)}, d + (body - 0.5) * 0.5 * smoothstep(0.3, 1.0, d));
  float crest = smoothstep(0.36, 0.72, body);
  vec3 col = mix(deep, mist, crest * 0.85 + slow * 0.15);
  float occ = 0.0;
  ${OCCLUSION_UNIFORM_NAMES.map((n) => `occ = max(occ, occlusionCut(${n}));`).join('\n  ')}
  gl_FragColor = vec4(col, close * (1.0 - occ));
}`;

/** Colores de la niebla: el tono del tema llevado a una bruma que se distingue del negro sin robar luz. */
export function fogColors(tint: readonly [number, number, number]): { deep: Color3; mist: Color3 } {
    const max = Math.max(...tint, 1e-3);
    // Algo de color puro del tema y gris frío: así ningún tema queda chillón.
    const hue = tint.map((v, i) => (v / max) * 0.3 + [0.5, 0.53, 0.58][i]!) as [number, number, number];
    return {
        deep: new Color3(hue[0] * 0.2, hue[1] * 0.2, hue[2] * 0.22),
        mist: new Color3(hue[0] * 0.62, hue[1] * 0.62, hue[2] * 0.66),
    };
}

/** Lo que la niebla necesita saber de un piso. */
export type FogFloor = Pick<DungeonFloor, 'cells' | 'cols' | 'rows' | 'tileSize' | 'outline' | 'width' | 'depth'>;

/** Tono cálido de la niebla que rodea casas, iglesia, castillo y banco. */
export const ROOM_FOG_TINT: readonly [number, number, number] = [0.5, 0.44, 0.38];
/** Altura de esa niebla (m): a ras de suelo, para que no tape los muros bajos ni la puerta. */
export const ROOM_FOG_Y = 0.03;

/** Una sala rectangular (castillo, iglesia, casas, banco) vista como piso: todo lo de dentro queda despejado. */
export function roomFogFloor(width: number, depth: number): FogFloor {
    const tileSize = 0.5;
    const cols = Math.ceil(width / tileSize);
    const rows = Math.ceil(depth / tileSize);
    return {
        cells: new Uint8Array(cols * rows).fill(1),
        cols,
        rows,
        tileSize,
        width: cols * tileSize,
        depth: rows * tileSize,
    };
}

/** Lámina de niebla de un piso. */
export class DungeonFog {
    readonly mesh: Mesh;
    private readonly material: ShaderMaterial;
    private readonly textures: RawTexture[];
    private time = 0;

    constructor(scene: Scene, floor: FogFloor, y: number, tint: readonly [number, number, number]) {
        Effect.ShadersStore['dungeonFogVertexShader'] = VERTEX;
        Effect.ShadersStore['dungeonFogFragmentShader'] = FRAGMENT;
        const pad = FOG_PAD * floor.tileSize;
        this.mesh = MeshBuilder.CreateGround(
            'dFog',
            { width: floor.width + FOG_REACH * 2, height: floor.depth + FOG_REACH * 2 },
            scene,
        );
        this.mesh.position.set(floor.width / 2, y, floor.depth / 2);
        this.mesh.isPickable = false;
        // Antes que las zonas y destellos del suelo, que también son transparentes.
        this.mesh.alphaIndex = -10;
        const map = fogDistance(floor);
        const noise = cloudNoise(NOISE_SIZE);
        const raw = (data: Uint8Array, w: number, h: number, wrap: number): RawTexture => {
            const t = RawTexture.CreateRTexture(
                data,
                w,
                h,
                scene,
                false,
                false,
                Texture.BILINEAR_SAMPLINGMODE,
                Constants.TEXTURETYPE_UNSIGNED_BYTE,
            );
            t.wrapU = t.wrapV = wrap;
            return t;
        };
        this.textures = [
            raw(map.data, map.width, map.height, Texture.CLAMP_ADDRESSMODE),
            raw(noise, NOISE_SIZE, NOISE_SIZE, Texture.WRAP_ADDRESSMODE),
        ];
        const m = new ShaderMaterial('dFogMat', scene, 'dungeonFog', {
            attributes: ['position'],
            uniforms: ['world', 'viewProjection', 'area', 'eye', 'deep', 'mist', 'time', ...OCCLUSION_ALL_UNIFORMS],
            samplers: ['distanceMap', 'noiseMap'],
            needAlphaBlending: true,
        });
        const { deep, mist } = fogColors(tint);
        m.setTexture('distanceMap', this.textures[0]!);
        m.setTexture('noiseMap', this.textures[1]!);
        m.setVector4('area', new Vector4(-pad, -pad, floor.width + pad * 2, floor.depth + pad * 2));
        m.setColor3('deep', deep);
        m.setColor3('mist', mist);
        m.disableDepthWrite = true;
        m.backFaceCulling = false;
        m.onBindObservable.add(() => {
            const e = m.getEffect();
            const camera = scene.activeCamera;
            if (!e) return;
            if (camera) e.setVector3('eye', camera.globalPosition);
            e.setFloat('time', this.time);
            readOcclusionCircles().forEach((c, i) => e.setVector4(OCCLUSION_UNIFORM_NAMES[i]!, c));
            e.setVector4(OCCLUSION_SLOPE_UNIFORM, readOcclusionSlope());
        });
        this.material = m;
        this.mesh.material = m;
    }

    update(dt: number): void {
        this.time += dt;
    }

    dispose(): void {
        this.mesh.dispose();
        this.material.dispose();
        for (const t of this.textures) t.dispose();
    }
}
