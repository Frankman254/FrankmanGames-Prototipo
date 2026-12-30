// Cómo se mandan los datos a la tarjeta gráfica: el mismo camino en Windows y en Mac.
import type { ThinEngine } from '@babylonjs/core';

/** Interruptor de comparación: `localStorage['fg.bloques-uniformes'] = '1'` y recargar. */
const BLOCKS_KEY = 'fg.bloques-uniformes';

function wantsUniformBlocks(): boolean {
    try {
        return localStorage.getItem(BLOCKS_KEY) === '1';
    } catch {
        return false;
    }
}

/**
 * WIN-03: Babylon apaga los bloques de uniformes en cualquier Mac con Chromium, pero en Windows los
 * deja: ahí cada pieza reescribe varios búferes por pase, y Direct3D 11 paga esas escrituras caras.
 * Se apagan en todas partes, así las dos plataformas dibujan por el camino que ya se probaba.
 * Hay que llamarlo antes de crear la escena: ella decide al nacer si usa bloques.
 */
export function useSharedGpuPath(
    engine: Pick<ThinEngine, 'disableUniformBuffers'>,
    blocks = wantsUniformBlocks(),
): void {
    engine.disableUniformBuffers = !blocks;
}

type Upload = (...args: unknown[]) => void;

/**
 * Los huesos de cada criatura viajan en una textura de una fila que se reescribe en cada fotograma.
 * Babylon la volvía a crear cada vez; aquí, si ya existe con el mismo tamaño, solo se cambia su
 * contenido (es lo recomendado y evita que la tarjeta reserve otra copia).
 */
export function reuseBoneTextures(gl: WebGL2RenderingContext | null | undefined): void {
    if (!gl) return;
    const create = gl.texImage2D.bind(gl) as Upload;
    const update = gl.texSubImage2D.bind(gl) as Upload;
    const made = new WeakMap<WebGLTexture, number>();
    (gl as unknown as { texImage2D: Upload }).texImage2D = (...a) => {
        const [target, level, , width, height, , format, type, data] = a;
        if (
            a.length !== 9 ||
            target !== gl.TEXTURE_2D ||
            height !== 1 ||
            level !== 0 ||
            type !== gl.FLOAT ||
            !(data instanceof Float32Array)
        )
            return create(...a);
        const texture = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null;
        if (texture && made.get(texture) === width) return update(target, 0, 0, 0, width, 1, format, type, data);
        create(...a);
        if (texture) made.set(texture, width as number);
    };
}
