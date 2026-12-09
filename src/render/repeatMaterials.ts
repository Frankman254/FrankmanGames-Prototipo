// TEX-INT-01: corteza y madera de muelle (CDX-TEX-01) sobre modelos que ya existen.
// - Troncos sin corteza propia: textura de corteza con el color difuso compensado (`barkDiffuse`).
// - Madera de los catálogos del ambiente (cercas, letreros, bancos, puentes, amarraderos): mapeo
//   triplanar en mundo, porque las mallas fusionadas no llevan UV. La textura se divide por su
//   media: aporta veta y tablas, y el color de cada pieza sigue siendo el suyo.
import {
    Constants,
    MaterialPluginBase,
    Texture,
    type AbstractEngine,
    type Material,
    type MaterialDefines,
    type Scene,
    type SubMesh,
    type UniformBuffer,
} from '@babylonjs/core';
import { REPEAT_MEAN, WOOD_TILE_METERS, type RepeatLayer } from './repeatTextures';

const FILES: Record<string, string> = import.meta.glob('/assets/textures/repetibles/*.png', {
    query: '?url',
    import: 'default',
    eager: true,
});

const cache = new WeakMap<Scene, Map<RepeatLayer, Texture>>();

/** Textura repetible compartida por escena, con repetición en ambos ejes. */
export function repeatTexture(scene: Scene, layer: RepeatLayer): Texture {
    let byScene = cache.get(scene);
    if (!byScene) cache.set(scene, (byScene = new Map()));
    let tex = byScene.get(layer);
    if (!tex) {
        const url = FILES[`/assets/textures/repetibles/${layer}.png`];
        if (!url) throw new Error(`[repetibles] falta ${layer}.png`);
        tex = new Texture(url, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
        tex.wrapU = Constants.TEXTURE_WRAP_ADDRESSMODE;
        tex.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE;
        tex.anisotropicFilteringLevel = 8;
        byScene.set(layer, tex);
    }
    return tex;
}

const WOOD: readonly RepeatLayer[] = ['madera_muelle-a', 'madera_muelle-b', 'madera_muelle-c'];

/** Plugin del material del ambiente: madera triplanar donde el alfa de vértice la marca. */
export class WoodGrainPlugin extends MaterialPluginBase {
    private readonly textures: Texture[];

    constructor(material: Material, scene: Scene) {
        super(material, 'WoodGrain', 160, { WOOD_GRAIN: false });
        this.textures = WOOD.map((l) => repeatTexture(scene, l));
        this._enable(true);
    }

    override getClassName(): string {
        return 'WoodGrainPlugin';
    }

    override prepareDefines(defines: MaterialDefines): void {
        defines['WOOD_GRAIN'] = true;
    }

    override getSamplers(samplers: string[]): void {
        samplers.push('woodA', 'woodB', 'woodC');
    }

    override getUniforms(): { ubo: Array<{ name: string; size: number; type: string }>; fragment: string } {
        return {
            ubo: [
                { name: 'woodMeanA', size: 3, type: 'vec3' },
                { name: 'woodMeanB', size: 3, type: 'vec3' },
                { name: 'woodMeanC', size: 3, type: 'vec3' },
                { name: 'woodScale', size: 1, type: 'float' },
            ],
            fragment:
                '#ifdef WOOD_GRAIN\nuniform vec3 woodMeanA;\nuniform vec3 woodMeanB;\nuniform vec3 woodMeanC;\nuniform float woodScale;\n#endif\n',
        };
    }

    override isReadyForSubMesh(): boolean {
        return this.textures.every((t) => t.isReady());
    }

    override bindForSubMesh(ubo: UniformBuffer, _scene: Scene, _engine: AbstractEngine, _subMesh: SubMesh): void {
        const [a, b, c] = WOOD.map((l) => REPEAT_MEAN[l]);
        ubo.updateFloat3('woodMeanA', a![0], a![1], a![2]);
        ubo.updateFloat3('woodMeanB', b![0], b![1], b![2]);
        ubo.updateFloat3('woodMeanC', c![0], c![1], c![2]);
        ubo.updateFloat('woodScale', 1 / WOOD_TILE_METERS);
        ubo.setTexture('woodA', this.textures[0]!);
        ubo.setTexture('woodB', this.textures[1]!);
        ubo.setTexture('woodC', this.textures[2]!);
    }

    override getCustomCode(shaderType: string): { [pointName: string]: string } | null {
        if (shaderType !== 'fragment') return null;
        return {
            CUSTOM_FRAGMENT_DEFINITIONS: `#ifdef WOOD_GRAIN
uniform sampler2D woodA;
uniform sampler2D woodB;
uniform sampler2D woodC;
${WOOD_GRAIN_GLSL}
#endif`,
            CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `#if defined(WOOD_GRAIN) && defined(VERTEXCOLOR)
baseColor.rgb *= woodDetail(vPositionW, normalize(vNormalW), vColor.a);
#endif`,
        };
    }
}

/**
 * Triplanar con derivadas tomadas fuera de la rama. Cada cara toma la proyección de su eje
 * dominante (mezcla con potencia 4) y la veta corre a lo largo de la pieza en las caras laterales.
 */
export const WOOD_GRAIN_GLSL = `
vec3 woodTri(sampler2D t, vec2 uX, vec2 uY, vec2 uZ, vec2 dXx, vec2 dXy, vec2 dYx, vec2 dYy, vec2 dZx, vec2 dZy, vec3 w) {
  return textureGrad(t, uX, dXx, dXy).rgb * w.x + textureGrad(t, uY, dYx, dYy).rgb * w.y + textureGrad(t, uZ, dZx, dZy).rgb * w.z;
}
vec3 woodDetail(vec3 p, vec3 n, float tag) {
  vec3 q = p * woodScale;
  vec2 uX = q.zy, uY = q.xz, uZ = q.xy;
  vec2 dXx = dFdx(uX), dXy = dFdy(uX), dYx = dFdx(uY), dYy = dFdy(uY), dZx = dFdx(uZ), dZy = dFdy(uZ);
  if (tag > 0.5) return vec3(1.0);
  vec3 w = pow(abs(n), vec3(4.0));
  w /= (w.x + w.y + w.z + 1e-4);
  int v = int(floor(tag * 10.0 + 0.5)) - 1;
  vec3 t;
  if (v == 0) t = woodTri(woodA, uX, uY, uZ, dXx, dXy, dYx, dYy, dZx, dZy, w) / woodMeanA;
  else if (v == 1) t = woodTri(woodB, uX, uY, uZ, dXx, dXy, dYx, dYy, dZx, dZy, w) / woodMeanB;
  else t = woodTri(woodC, uX, uY, uZ, dXx, dXy, dYx, dYy, dZx, dZy, w) / woodMeanC;
  // Algo de contraste extra: la luz y el pase de pintura lo aplanan. PROPUESTA.
  return max(mix(vec3(1.0), t, 1.35), vec3(0.0));
}
`;
