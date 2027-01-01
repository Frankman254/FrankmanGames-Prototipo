// Estilo «pintura anime» (creador, 2026-11-07: «más estilo pintura anime, que lo realista cuesta
// mucha GPU»). Un solo pase a pantalla completa sobre la imagen ya dibujada, igual para todo
// (personajes, terreno, plantas, efectos), sin rehacer materiales:
//  - contorno de tinta donde salta la profundidad (silueta de cada cosa), que se apaga a lo lejos;
//  - luz en pocas bandas (cel), con el tono intacto: solo se agrupa la luminosidad;
//  - color algo más saturado y cálido.
// Añade profundidad y un pase de pantalla. Su coste debe medirse en cada GPU.
import { Effect, PostProcess, type Camera, type DepthRenderer, type Scene } from '@babylonjs/core';
import { depthList } from './depthPass';
import { bindWindDepthMaterials, type WindDepthSync } from './windDepthMaterials';
import {
    bindOcclusionUniforms,
    OCCLUSION_ALL_UNIFORMS,
    OCCLUSION_CUT_GLSL,
    OCCLUSION_FRAGMENT_UNIFORMS,
    OCCLUSION_UNIFORM_NAMES,
} from './occlusion';
import { devVisual } from './devVisual';
import { gradeUniforms } from './sceneLookLogic';
import { PAINT_GRADE_GLSL } from './sceneLook';

/** Cifras del estilo (PROPUESTA de arte; se afinan jugando). */
export interface PaintStyleDef {
    /** Escalones de luz (3–6). */
    bands: number;
    /** Cuánto se agrupa la luz en bandas (0 = nada, 1 = bandas duras). */
    cel: number;
    /** Media anchura (en fracción de banda, 0–0.5) del paso suave entre dos bandas.
     *  0 = escalón duro; con escalón duro el suelo, que varía de luz muy despacio,
     *  se parte en manchas de borde neto que parecen pintura derramada (PUL-SUELO-01). */
    bandSoftness: number;
    /** Saturación (1 = la de siempre). */
    saturation: number;
    /** Fuerza del contorno (0–1). */
    outline: number;
    /** Metros desde la cámara a partir de los que el contorno se desvanece (del todo al triple).
     *  Antes era una fracción del plano lejano: con el plano de la isla a 4200 m el contorno
     *  llegaba a ~500 m y recortaba en tinta árboles y casas ya hundidos en la niebla (ISLA-03). */
    outlineFade: number;
}

export const PAINT_STYLE: PaintStyleDef = { bands: 4, cel: 0.6, bandSoftness: 0.35, saturation: 1.22, outline: 0.85, outlineFade: 60 };

/** Copia en TS del desvanecido del contorno: `depth` es la profundidad lineal del depth map
 *  (0–1) y `range` el minZ + maxZ de la cámara, que la vuelve metros. */
export function outlineNearFactor(depth: number, range: number, fadeMeters: number): number {
    const m = depth * range;
    const t = Math.min(1, Math.max(0, (m - fadeMeters) / (fadeMeters * 2)));
    return 1 - t * t * (3 - 2 * t);
}

/** Copia en TS de la escalera de luz del shader (misma fórmula), para probarla. */
export function paintBandLevel(lum: number, bands: number, softness: number): number {
    const x = lum * bands;
    const j = Math.floor(x + 0.5);
    const g = x - j;
    const w = Math.max(softness, 1e-3);
    const t = Math.min(1, Math.max(0, (g + w) / (2 * w)));
    return (j - 0.5 + t * t * (3 - 2 * t)) / bands;
}

const NAME = 'paintStyle';

const OCCLUSION_CHECKS = OCCLUSION_UNIFORM_NAMES.map((name) => `occ = max(occ, occlusionCutAt(${name}, d));`).join(
    '\n  ',
);

export const PAINT_STYLE_FRAGMENT_SHADER = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform sampler2D depthSampler;
uniform vec2 texel;
uniform float bands;
uniform float cel;
uniform float bandSoftness;
uniform float saturation;
uniform float outline;
uniform float outlineFade;
uniform float depthRange;
${OCCLUSION_FRAGMENT_UNIFORMS}
${OCCLUSION_CUT_GLSL}
${PAINT_GRADE_GLSL}

float depthAt(vec2 uv) { return texture2D(depthSampler, uv).r; }

void main(void) {
  vec4 src = texture2D(textureSampler, vUV);
  // Revelado tipo HDR (LUZ-01) antes del estilo: curva de tono, contraste, color y viñeta.
  vec3 c = applyGrade(src.rgb, vUV);
  // Saturación y un toque cálido.
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, saturation) * vec3(1.03, 1.0, 0.97);
  // Bandas de luz: se agrupa la luminosidad y se conserva el tono.
  float lum = max(dot(c, vec3(0.299, 0.587, 0.114)), 1e-4);
  // Escalera suavizada: cada salto entre bandas se reparte en ±bandSoftness de banda
  // (bandSoftness = 0 da el escalón duro de antes).
  float x = lum * bands;
  float j = floor(x + 0.5);
  float g = x - j;
  float w = max(bandSoftness, 1e-3);
  float stepped = (j - 0.5 + smoothstep(-w, w, g)) / bands;
  // El negro permanece negro: las bandas no iluminan artificialmente la noche.
  stepped = min(stepped, lum * 1.4);
  float soft = mix(lum, stepped, cel);
  c *= soft / lum;
  // Contorno: salto relativo de profundidad con las cuatro vecinas.
  float d = depthAt(vUV);
  float dl = depthAt(vUV - vec2(texel.x, 0.0));
  float dr = depthAt(vUV + vec2(texel.x, 0.0));
  float du = depthAt(vUV - vec2(0.0, texel.y));
  float dd = depthAt(vUV + vec2(0.0, texel.y));
  float jump = (abs(dl - dr) + abs(du - dd)) / max(d, 0.002);
  float edge = smoothstep(0.06, 0.16, jump);
  // Un borde que solo existe en el depth map pertenece a geometría que el
  // pase visible descartó (por ejemplo una copa recortada alrededor del
  // personaje). Exigir también una discontinuidad en la imagen impide que
  // esa geometría invisible reaparezca como tinta, incluso si un material de
  // profundidad nuevo o tardío no recibió todavía la máscara de oclusión.
  vec3 cl = texture2D(textureSampler, vUV - vec2(texel.x, 0.0)).rgb;
  vec3 cr = texture2D(textureSampler, vUV + vec2(texel.x, 0.0)).rgb;
  vec3 cu = texture2D(textureSampler, vUV - vec2(0.0, texel.y)).rgb;
  vec3 cd = texture2D(textureSampler, vUV + vec2(0.0, texel.y)).rgb;
  float colorJump = max(length(cl - cr), length(cu - cd));
  float visibleEdge = smoothstep(0.035, 0.12, colorJump);
  edge *= visibleEdge;
  // El pase de color ya recortó los árboles que tapan al personaje. Su
  // profundidad sigue existiendo: se anula aquí para no dibujar un fantasma.
  float occ = 0.0;
  ${OCCLUSION_CHECKS}
  edge *= 1.0 - occ;
  float near = 1.0 - smoothstep(outlineFade, outlineFade * 3.0, d * depthRange);
  c = mix(c, c * 0.22 + vec3(0.03, 0.02, 0.03), edge * near * outline);
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), src.a);
}
`;
Effect.ShadersStore[`${NAME}FragmentShader`] = PAINT_STYLE_FRAGMENT_SHADER;

/** Pase de pintura sobre una cámara. Se crea y se quita en caliente desde las opciones. */
export class PaintStyle {
    private readonly pass: PostProcess;
    private readonly depth: DepthRenderer;
    private readonly windDepth: WindDepthSync;

    constructor(
        private readonly scene: Scene,
        private readonly camera: Camera,
        def: PaintStyleDef = PAINT_STYLE,
    ) {
        this.depth = scene.enableDepthRenderer(camera, false)!;
        this.depth.getDepthMap().getCustomRenderList = depthList();
        // Las plantas se balancean en color; sin esto, el contorno de profundidad
        // se queda quieto y el borde baila.
        this.windDepth = bindWindDepthMaterials(this.depth, scene);
        this.pass = new PostProcess(
            NAME,
            NAME,
            [
                'texel',
                'bands',
                'cel',
                'bandSoftness',
                'saturation',
                'outline',
                'outlineFade',
                'depthRange',
                'gradeMode',
                'grade',
                ...OCCLUSION_ALL_UNIFORMS,
            ],
            ['depthSampler'],
            1,
            camera,
        );
        this.pass.onApply = (effect) => {
            effect.setTexture('depthSampler', this.depth.getDepthMap());
            effect.setFloat2('texel', 1 / Math.max(1, this.pass.width), 1 / Math.max(1, this.pass.height));
            effect.setFloat('bands', def.bands);
            effect.setFloat('cel', def.cel);
            effect.setFloat('bandSoftness', def.bandSoftness);
            effect.setFloat('saturation', def.saturation);
            effect.setFloat('outline', def.outline);
            effect.setFloat('outlineFade', def.outlineFade);
            // El depth map guarda (z + minZ) / (minZ + maxZ): con esto el desvanecido va en metros.
            effect.setFloat('depthRange', this.camera.minZ + this.camera.maxZ);
            const g = gradeUniforms(devVisual());
            effect.setFloat('gradeMode', g.mode);
            effect.setFloat4('grade', ...g.grade);
            bindOcclusionUniforms(effect);
        };
    }

    dispose(): void {
        this.windDepth.dispose();
        this.pass.dispose(this.camera);
        this.scene.disableDepthRenderer(this.camera);
    }
}
