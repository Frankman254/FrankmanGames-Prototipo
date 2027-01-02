// Muestras WAV de efectos, generadas por código (scripts/generateSfx.mjs). Se
// incrustan en el build como data URL (vite.config.ts → assetsInlineLimit: no
// dependen de file:// ni de la red; en `vite serve` llegan como ruta del
// servidor de desarrollo) y se decodifican al
// arrancar el audio. Lo que falte o falle suena con la receta
// sintetizada del mismo id (data/audio/sfx.json).
import type { SfxDef } from './data';

const FILES = import.meta.glob(['./sfx/generated_original/*.wav', './sfx/avisos/*.wav'], {
    eager: true,
    query: '?url',
    import: 'default',
}) as Record<string, string>;

/** Nombre de archivo → data URL (build) o ruta (servidor de desarrollo). */
export function bundledSamples(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [path, url] of Object.entries(FILES)) out[path.slice(path.lastIndexOf('/') + 1)] = url;
    return out;
}

/** Bytes de una data URL base64 (sin fetch). */
export function dataUrlBytes(url: string): ArrayBuffer {
    const comma = url.indexOf(',');
    const bin = atob(url.slice(comma + 1));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
}

async function bytesOf(url: string): Promise<ArrayBuffer> {
    return url.startsWith('data:') ? dataUrlBytes(url) : (await fetch(url)).arrayBuffer();
}

/** Decodifica las tomas de `sfx.samples` por id; la promesa nunca falla (lo que falla se omite). */
export async function loadSamples(
    ctx: { decodeAudioData(data: ArrayBuffer): Promise<AudioBuffer> },
    sfx: SfxDef,
    files: Record<string, string> = bundledSamples(),
): Promise<Map<string, AudioBuffer[]>> {
    const decoded = new Map<string, Promise<AudioBuffer | null>>();
    const out = new Map<string, AudioBuffer[]>();
    await Promise.all(
        Object.entries(sfx.samples).map(async ([id, s]) => {
            const bufs = await Promise.all(
                [s.file, ...(s.takes ?? [])].map((file) => {
                    const url = files[file];
                    if (!url) return null;
                    if (!decoded.has(file))
                        decoded.set(
                            file,
                            bytesOf(url)
                                .then((b) => ctx.decodeAudioData(b))
                                .catch((e: unknown) => {
                                    console.warn('[audio] no se pudo decodificar', file, e);
                                    return null;
                                }),
                        );
                    return decoded.get(file)!;
                }),
            );
            const ok = bufs.filter((b): b is AudioBuffer => b !== null);
            if (ok.length > 0) out.set(id, ok);
        }),
    );
    return out;
}

// Pasos por superficie (scripts/audio/render_pasos.py, AUD-PUL-01): carpeta aparte para que
// generated_original/ siga siendo solo lo que sale de generateSfx.mjs.
const STEP_FILES = import.meta.glob('./sfx/pasos/*.wav', {
    eager: true,
    query: '?url',
    import: 'default',
}) as Record<string, string>;

/** Nombre de archivo → URL de los pasos. */
export function bundledFootsteps(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [path, url] of Object.entries(STEP_FILES)) out[path.slice(path.lastIndexOf('/') + 1)] = url;
    return out;
}

/**
 * Decodifica las variaciones de `sfx.footsteps`: superficie → buffers en el orden de `files`.
 * Lo que falta o falla se omite; una superficie sin ninguno no entra (suena su receta).
 */
export async function loadFootsteps(
    ctx: { decodeAudioData(data: ArrayBuffer): Promise<AudioBuffer> },
    sfx: SfxDef,
    files: Record<string, string> = bundledFootsteps(),
): Promise<Map<string, AudioBuffer[]>> {
    const out = new Map<string, AudioBuffer[]>();
    await Promise.all(
        Object.entries(sfx.footsteps).map(async ([surface, def]) => {
            const bufs = await Promise.all(
                def.files.map((f) => {
                    const url = files[f];
                    if (!url) return Promise.resolve(null);
                    return bytesOf(url)
                        .then((b) => ctx.decodeAudioData(b))
                        .catch((e: unknown) => {
                            console.warn('[audio] no se pudo decodificar', f, e);
                            return null;
                        });
                }),
            );
            const ok = bufs.filter((b): b is AudioBuffer => b !== null);
            if (ok.length > 0) out.set(surface, ok);
        }),
    );
    return out;
}
