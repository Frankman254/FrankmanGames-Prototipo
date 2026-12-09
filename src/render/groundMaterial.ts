// TEX-INT-01: el suelo con las texturas de CDX-TEX-01. Un StandardMaterial normal (luz, sombras,
// niebla y tinte de vértice como siempre) con un plugin que sustituye el color base por la mezcla
// de siete familias. Las texturas viven en un solo array (seis familias × A/B/C); cada familia
// reparte sus variantes con ruido grande y paso suave, para que no se vea la loseta ni un borde.
import {
    Color3,
    Constants,
    MaterialPluginBase,
    RawTexture,
    RawTexture2DArray,
    StandardMaterial,
    Texture,
    type AbstractEngine,
    type Material,
    type MaterialDefines,
    type Scene,
    type SubMesh,
    type UniformBuffer,
} from '@babylonjs/core';
import {
    applyGain,
    familyGain,
    GROUND_FAMILY_TONE,
    GROUND_LAYER_FILES,
    GROUND_LAYERS,
    GROUND_TEXTURE_FAMILIES,
    GROUND_TILE_METERS,
    GROUND_VARIANT_METERS,
    layerMean,
} from './groundTextures';

const FILES: Record<string, string> = import.meta.glob('/assets/textures/suelo/*.png', {
    query: '?url',
    import: 'default',
    eager: true,
});

/** Lado al que se reducen las texturas (1024 en disco): 512 bastan a la distancia de juego. */
const SIDE = 512;

/** Array de texturas compartido por todas las páginas; mientras carga, el color medio de cada una. */
export class GroundTextures {
    texture: RawTexture2DArray;
    ready = false;

    constructor(private readonly scene: Scene) {
        this.texture = RawTexture2DArray.CreateRGBATexture(
            new Uint8Array(GROUND_LAYERS.length * 4).fill(128),
            1,
            1,
            GROUND_LAYERS.length,
            scene,
            false,
        );
        void this.load();
    }

    private async load(): Promise<void> {
        const canvas = new OffscreenCanvas(SIDE, SIDE);
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
        const data = new Uint8Array(SIDE * SIDE * 4 * GROUND_LAYERS.length);
        const images = await Promise.all(
            GROUND_LAYER_FILES.map(async (name) => {
                const url = FILES[`/assets/textures/suelo/${name}.png`];
                if (!url) throw new Error(`[suelo] falta la textura ${name}`);
                const blob = await (await fetch(url)).blob();
                return createImageBitmap(blob, { resizeWidth: SIDE, resizeHeight: SIDE, resizeQuality: 'high' });
            }),
        );
        const layers = images.map((img) => {
            ctx.clearRect(0, 0, SIDE, SIDE);
            ctx.drawImage(img, 0, 0);
            img.close();
            return ctx.getImageData(0, 0, SIDE, SIDE).data;
        });
        // Calibración (ver GROUND_FAMILY_TONE): cada variante a la media de su familia. Las variantes
        // de Codex difieren mucho entre sí (la B del sendero es casi roja); un factor común las dejaría así.
        layers.forEach((px, i) => {
            const family = GROUND_TEXTURE_FAMILIES[Math.floor(i / 3)]!;
            applyGain(px, familyGain([layerMean(px)], GROUND_FAMILY_TONE[family]));
            data.set(px, i * SIDE * SIDE * 4);
        });
        if (this.scene.isDisposed) return;
        const tex = RawTexture2DArray.CreateRGBATexture(
            data,
            SIDE,
            SIDE,
            GROUND_LAYERS.length,
            this.scene,
            true,
            false,
            Texture.TRILINEAR_SAMPLINGMODE,
        );
        tex.wrapU = Constants.TEXTURE_WRAP_ADDRESSMODE;
        tex.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE;
        tex.anisotropicFilteringLevel = 8;
        const old = this.texture;
        this.texture = tex;
        this.ready = true;
        old.dispose();
    }

    dispose(): void {
        this.texture.dispose();
    }
}

/** Plugin del suelo: lee las dos mezclas de la página y el array compartido. */
class GroundSplatPlugin extends MaterialPluginBase {
    constructor(
        material: Material,
        private readonly shared: GroundTextures,
        private readonly splatA: RawTexture,
        private readonly splatB: RawTexture,
        private readonly page: { x0: number; z0: number; size: number },
    ) {
        super(material, 'GroundSplat', 150, { GROUND_SPLAT: false });
        this._enable(true);
    }

    override getClassName(): string {
        return 'GroundSplatPlugin';
    }

    override prepareDefines(defines: MaterialDefines): void {
        defines['GROUND_SPLAT'] = true;
    }

    override getSamplers(samplers: string[]): void {
        samplers.push('groundSplatA', 'groundSplatB', 'groundTex');
    }

    override getUniforms(): { ubo: Array<{ name: string; size: number; type: string }>; fragment: string } {
        return {
            ubo: [
                { name: 'groundPage', size: 4, type: 'vec4' },
                { name: 'groundTileA', size: 4, type: 'vec4' },
                { name: 'groundTileB', size: 4, type: 'vec4' },
            ],
            fragment: '#ifdef GROUND_SPLAT\nuniform vec4 groundPage;\nuniform vec4 groundTileA;\nuniform vec4 groundTileB;\n#endif\n',
        };
    }

    override isReadyForSubMesh(): boolean {
        return this.splatA.isReady() && this.splatB.isReady() && this.shared.texture.isReady();
    }

    override bindForSubMesh(ubo: UniformBuffer, _scene: Scene, _engine: AbstractEngine, _subMesh: SubMesh): void {
        const t = GROUND_TILE_METERS;
        ubo.updateFloat4('groundPage', this.page.x0, this.page.z0, 1 / this.page.size, 1 / GROUND_VARIANT_METERS);
        ubo.updateFloat4('groundTileA', 1 / t.tierra, 1 / t.sendero, 1 / t.arena_seca, 1 / t.arena_humeda);
        ubo.updateFloat4('groundTileB', 1 / t.hojarasca, 1 / t.roca_costera, 0, 0);
        ubo.setTexture('groundSplatA', this.splatA);
        ubo.setTexture('groundSplatB', this.splatB);
        ubo.setTexture('groundTex', this.shared.texture);
    }

    override getCustomCode(shaderType: string): { [pointName: string]: string } | null {
        if (shaderType !== 'fragment') return null;
        return {
            CUSTOM_FRAGMENT_DEFINITIONS: `#ifdef GROUND_SPLAT
uniform sampler2D groundSplatA;
uniform sampler2D groundSplatB;
uniform highp sampler2DArray groundTex;
${GROUND_SPLAT_GLSL}
#endif`,
            CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `#ifdef GROUND_SPLAT
baseColor.rgb *= groundColor(vPositionW.xz);
#endif`,
        };
    }
}

/** Índice de la primera capa (variante A) de cada familia en el array. */
const L = Object.fromEntries(GROUND_TEXTURE_FAMILIES.map((f, i) => [f, i * 3])) as Record<
    (typeof GROUND_TEXTURE_FAMILIES)[number],
    number
>;

/**
 * La mezcla en GLSL. Las derivadas se toman fuera de las ramas (`textureGrad`): saltarse una
 * familia sin peso no estropea el mip de las demás.
 */
export const GROUND_SPLAT_GLSL = `
float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = gHash(i), b = gHash(i + vec2(1.0, 0.0)), c = gHash(i + vec2(0.0, 1.0)), d = gHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
// Pesos A/B/C de una familia: ruido grande recorrido en ciclo A→B→C→A con paso suave.
vec3 gVariants(vec2 xz, float seed) {
  vec2 p = xz * groundPage.w + vec2(seed * 17.3, seed * 9.1);
  float n = gNoise(p) * 0.65 + gNoise(p * 2.3 + 5.0) * 0.35;
  float t = clamp((n - 0.2) / 0.6, 0.0, 0.9999) * 3.0;
  float k = floor(t);
  float s = smoothstep(0.3, 0.7, t - k);
  vec3 w = vec3(0.0);
  if (k < 0.5) w = vec3(1.0 - s, s, 0.0);
  else if (k < 1.5) w = vec3(0.0, 1.0 - s, s);
  else w = vec3(s, 0.0, 1.0 - s);
  return w;
}
vec3 gLayer(vec2 uv, vec2 gx, vec2 gy, float layer) {
  return textureGrad(groundTex, vec3(uv, layer), gx, gy).rgb;
}
vec3 gFamily(vec2 xz, vec2 dx, vec2 dy, float tile, float first, vec3 w) {
  vec2 uv = xz * tile; vec2 gx = dx * tile; vec2 gy = dy * tile;
  vec3 c = vec3(0.0);
  if (w.x > 0.004) c += w.x * gLayer(uv, gx, gy, first);
  if (w.y > 0.004) c += w.y * gLayer(uv, gx, gy, first + 1.0);
  if (w.z > 0.004) c += w.z * gLayer(uv, gx, gy, first + 2.0);
  return c;
}
vec3 groundColor(vec2 xz) {
  vec2 dx = dFdx(xz); vec2 dy = dFdy(xz);
  vec2 suv = (xz - groundPage.xy) * groundPage.z;
  vec4 a = texture2D(groundSplatA, suv);
  vec4 b = texture2D(groundSplatB, suv);
  vec3 c = vec3(0.0);
  if (a.r > 0.004) {
    // Zona de pasto: tierra oscura (sin textura de pasto; el pasto son las mallas de encima) con
    // manchas de hojarasca repartidas por un ruido propio.
    float lf = 0.6 * smoothstep(0.55, 0.8, gNoise(xz * groundPage.w * 1.7 + 71.0));
    c += a.r * (1.0 - lf) * gFamily(xz, dx, dy, groundTileA.x, ${L.tierra}.0, gVariants(xz, 1.0));
    c += a.r * lf * gFamily(xz, dx, dy, groundTileB.x, ${L.hojarasca}.0, gVariants(xz, 7.0));
  }
  if (a.g > 0.004) {
    // Baldío: sendero C con arena seca, repartidos por un ruido aún más grande.
    float m = smoothstep(0.35, 0.65, gNoise(xz * groundPage.w * 0.6 + 31.0));
    c += a.g * (1.0 - m) * gFamily(xz, dx, dy, groundTileA.y, ${L.sendero}.0, vec3(0.0, 0.0, 1.0));
    c += a.g * m * gFamily(xz, dx, dy, groundTileA.z, ${L.arena_seca}.0, gVariants(xz, 2.0));
  }
  if (a.b > 0.004) {
    // Sendero: B en los bordes, A en el centro pisado, C en los cruces.
    float v = b.a;
    float wc = smoothstep(0.6, 0.9, v);
    float wa = smoothstep(0.1, 0.4, v) * (1.0 - wc);
    c += a.b * gFamily(xz, dx, dy, groundTileA.y, ${L.sendero}.0, vec3(wa, 1.0 - wa - wc, wc));
  }
  if (a.a > 0.004) c += a.a * gFamily(xz, dx, dy, groundTileA.z, ${L.arena_seca}.0, gVariants(xz, 3.0));
  if (b.r > 0.004) c += b.r * gFamily(xz, dx, dy, groundTileA.w, ${L.arena_humeda}.0, gVariants(xz, 4.0));
  if (b.g > 0.004) c += b.g * gFamily(xz, dx, dy, groundTileB.x, ${L.hojarasca}.0, gVariants(xz, 5.0));
  if (b.b > 0.004) c += b.b * gFamily(xz, dx, dy, groundTileB.y, ${L.roca_costera}.0, gVariants(xz, 6.0));
  float sum = a.r + a.g + a.b + a.a + b.r + b.g + b.b;
  return c / max(sum, 0.001);
}
`;

/** Material de una página de suelo. */
export function createGroundMaterial(
    name: string,
    scene: Scene,
    shared: GroundTextures,
    page: { x0: number; z0: number; size: number; splat: Uint8Array; splat2: Uint8Array; splatRes: number },
): { material: StandardMaterial; dispose: () => void } {
    const mat = new StandardMaterial(name, scene);
    mat.diffuseColor = new Color3(1, 1, 1);
    mat.specularColor = new Color3(0.02, 0.02, 0.02);
    mat.specularPower = 16;
    mat.maxSimultaneousLights = 6;
    const make = (data: Uint8Array): RawTexture => {
        const t = RawTexture.CreateRGBATexture(data, page.splatRes, page.splatRes, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
        t.wrapU = Constants.TEXTURE_CLAMP_ADDRESSMODE;
        t.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
        return t;
    };
    const a = make(page.splat);
    const b = make(page.splat2);
    new GroundSplatPlugin(mat, shared, a, b, page);
    return {
        material: mat,
        dispose: () => {
            a.dispose();
            b.dispose();
            mat.dispose(false, false);
        },
    };
}
