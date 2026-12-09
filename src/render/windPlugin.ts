// Balanceo de viento por shader para la vegetación: desplaza los vértices en XZ
// según su altura sobre la base del ejemplar (la base no se mueve) y una fase
// que depende de dónde está el ejemplar, así cada planta se mueve a destiempo
// pero entera: tronco, ramas y copa con la misma fase (VEG-VIENTO-01).
import { MaterialPluginBase, type Material, type MaterialDefines, type UniformBuffer } from '@babylonjs/core';

export class WindPlugin extends MaterialPluginBase {
    /** Segundos acumulados (los actualiza la vista una vez por fotograma). */
    static time = 0;
    /** Multiplicador global (data/vegetation.json → wind.strength). */
    static strength = 1;
    static speed = 1;

    constructor(
        material: Material,
        private readonly amplitude: number,
        private readonly flex: WindFlex = GRASS_FLEX,
    ) {
        super(material, 'Wind', 200, { WIND: false });
        this._enable(true);
        if (amplitude > 0) windSettings.set(material, { amplitude, flex });
    }

    override getClassName(): string {
        return 'WindPlugin';
    }

    override prepareDefines(defines: MaterialDefines): void {
        defines['WIND'] = this.amplitude > 0;
    }

    override getUniforms(): { ubo: Array<{ name: string; size: number; type: string }>; vertex: string } {
        return {
            ubo: [{ name: 'windParams', size: 4, type: 'vec4' }],
            vertex: '#ifdef WIND\nuniform vec4 windParams;\n#endif\n',
        };
    }

    override bindForSubMesh(ubo: UniformBuffer): void {
        ubo.updateFloat4('windParams', ...windParams(this.amplitude, this.flex));
    }

    override getCustomCode(shaderType: string): { [pointName: string]: string } | null {
        if (shaderType !== 'vertex') return null;
        return {
            CUSTOM_VERTEX_UPDATE_WORLDPOS: `#ifdef WIND
${WIND_SWAY_GLSL}
#endif`,
        };
    }
}

/**
 * Cómo se dobla una pieza (VEG-VIENTO-01, cifras PROPUESTA).
 * - `stiffness`: inclinación por unidad de amplitud; los árboles se inclinan mucho menos que la hierba.
 * - `bendHeight`: metros sobre la base en los que la pieza se curva; por encima solo se inclina,
 *   rígida, así la copa acompaña al tronco sin deformarse.
 * - `flutter`: temblor de hojas (0 en troncos y raíces, que no tiemblan).
 */
export interface WindFlex {
    stiffness: number;
    bendHeight: number;
    flutter: number;
}

export const GRASS_FLEX: WindFlex = { stiffness: 0.24, bendHeight: 1, flutter: 1 };
const BUSH_FLEX: WindFlex = { stiffness: 0.24, bendHeight: 1.2, flutter: 1 };
const TREE_FLEX = { stiffness: 0.06, bendHeight: 4 };
const PALM_FLEX = { stiffness: 0.09, bendHeight: 6 };
const PALM_KINDS = new Set(['palma', 'platano', 'palma_real', 'palma_abanico']);

/** Pieza leñosa: tronco, tallo o raíces; se dobla pero no tiembla. */
export function isWoodyPiece(piece: string): boolean {
    return /_(tronco|raices|tallo)$/.test(piece);
}

/** Flexión de una pieza según la forma del ejemplar y el nombre de la pieza. */
export function windFlexFor(shape: string, kindId: string, piece: string): WindFlex {
    if (shape !== 'tree') return shape === 'bush' ? BUSH_FLEX : GRASS_FLEX;
    const base = PALM_KINDS.has(kindId) ? PALM_FLEX : TREE_FLEX;
    return { ...base, flutter: isWoodyPiece(piece) ? 0 : 1 };
}

/** Los cuatro valores del uniforme `windParams`: tiempo, amplitud × rigidez, altura de curva y temblor. */
export function windParams(amplitude: number, flex: WindFlex): [number, number, number, number] {
    return [
        WindPlugin.time * WindPlugin.speed,
        amplitude * WindPlugin.strength * flex.stiffness,
        flex.bendHeight,
        flex.flutter,
    ];
}

/**
 * Desplazamiento horizontal (en unidades de amplitud × rigidez) a `h` metros sobre la base:
 * curva parabólica hasta `bendHeight` (la base queda firme) y recta por encima, con la misma
 * pendiente en la unión. Espejo en TypeScript del GLSL, para las pruebas.
 */
export function windBend(h: number, bendHeight: number): number {
    const y = Math.max(h, 0);
    return y < bendHeight ? (y * y) / (2 * bendHeight) : y - 0.5 * bendHeight;
}

/**
 * El balanceo en sí, en GLSL puro. Se aplica sobre `worldPos` justo después de
 * componerla (los puntos de inyección del plugin y del material de profundidad
 * exponen exactamente esas variables). La fórmula vive aquí y solo aquí: color
 * y contorno comparten el movimiento.
 */
export const WIND_SWAY_GLSL = `  {
    // Base del ejemplar: con thin instances, la traslación de su matriz.
    vec3 windRoot = finalWorld[3].xyz;
    float h = max(positionUpdated.y, 0.0) * length(finalWorld[1].xyz);
    float t = windParams.x;
    float bendH = windParams.z;
    float phase = windRoot.x * 0.21 + windRoot.z * 0.17;
    float gust = 0.6 + 0.4 * sin(t * 0.31 + windRoot.x * 0.02);
    vec2 sway = vec2(sin(t + phase), 0.6 * cos(t * 1.27 + phase * 1.3));
    // Temblor de hojas encima del balanceo principal; nada en troncos (windParams.w = 0).
    sway += windParams.w * 0.25 * vec2(sin(t * 4.1 + worldPos.y * 3.0 + phase * 5.0), cos(t * 3.7 + phase * 4.0));
    float bend = h < bendH ? h * h / (2.0 * bendH) : h - 0.5 * bendH;
    worldPos.xz += sway * windParams.y * gust * bend;
  }`;

export interface WindSetting {
    amplitude: number;
    flex: WindFlex;
}

const windSettings = new WeakMap<Material, WindSetting>();

/** Viento de un material, o nada si no lleva plugin. */
export function windMaterialSetting(material: Material): WindSetting | undefined {
    return windSettings.get(material);
}
