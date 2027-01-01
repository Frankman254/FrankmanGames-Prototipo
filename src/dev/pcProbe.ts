// Medidor «qué frena este PC» (WIN-03): apaga una cosa cada vez y anota cuánto baja el fotograma.
// Se lanza desde Opciones › Gráficos; el resultado se copia para enviarlo.
import { PointLight, type Engine } from '@babylonjs/core';
import type { ArenaView } from '../render/arenaView';
import { median, probeReport, type ProbeRow } from './pcProbeReport';

const SETTLE_MS = 900;
const SAMPLE_MS = 1700;
const wait = (msec: number): Promise<void> => new Promise((r) => setTimeout(r, msec));

interface TimerExt {
    TIME_ELAPSED_EXT: number;
    GPU_DISJOINT_EXT: number;
}

async function sample(view: ArenaView, name: string): Promise<ProbeRow> {
    const { scene } = view;
    const gl = (scene.getEngine() as Engine)._gl;
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExt | null;
    const frames: number[] = [];
    const renders: number[] = [];
    const gpu: number[] = [];
    const pending: WebGLQuery[] = [];
    let last = 0;
    let start = 0;
    let open: WebGLQuery | null = null;
    const collect = (): void => {
        while (ext && pending.length && gl.getQueryParameter(pending[0]!, gl.QUERY_RESULT_AVAILABLE)) {
            const q = pending.shift()!;
            if (!gl.getParameter(ext.GPU_DISJOINT_EXT))
                gpu.push(Number(gl.getQueryParameter(q, gl.QUERY_RESULT)) / 1e6);
            gl.deleteQuery(q);
        }
    };
    const before = scene.onBeforeRenderObservable.add(() => {
        const now = performance.now();
        if (last) frames.push(now - last);
        last = start = now;
        if (ext && pending.length < 8 && (open = gl.createQuery())) gl.beginQuery(ext.TIME_ELAPSED_EXT, open);
    });
    const after = scene.onAfterRenderObservable.add(() => {
        if (ext && open) {
            gl.endQuery(ext.TIME_ELAPSED_EXT);
            pending.push(open);
            open = null;
        }
        if (start) renders.push(performance.now() - start);
    });
    await wait(SAMPLE_MS);
    scene.onBeforeRenderObservable.remove(before);
    scene.onAfterRenderObservable.remove(after);
    if (ext && open) {
        gl.endQuery(ext.TIME_ELAPSED_EXT);
        pending.push(open);
    }
    await wait(120);
    collect();
    for (const q of pending) gl.deleteQuery(q);
    return { name, frame: median(frames), render: median(renders), gpu: gpu.length ? median(gpu) : null };
}

/** WIN-04: la interfaz, pieza a pieza: el minimapa es otro lienzo y el resto se reparte en capas. */
const PIECES: [string, string][] = [
    ['sin minimapa', '#menus .minimap'],
    ['sin barra ni vida', '#menus .game-hud'],
    ['sin chat', '#menus .chat'],
    ['sin menú ni sitio', '#menus .sys-menu, #menus .world-info'],
    ['sin datos de desarrollo', '#hud'],
    ['solo sin menús', '#menus'],
];

function hide(selector: string): () => void {
    const found = [...document.querySelectorAll<HTMLElement>(selector)];
    // `visibility` y no `display`: el juego sigue revisando estas piezas y algunas cambian su propio `display`.
    const old = found.map((e) => e.style.visibility);
    for (const e of found) e.style.visibility = 'hidden';
    return () => found.forEach((e, i) => (e.style.visibility = old[i]!));
}

/** Cada prueba apaga algo y devuelve cómo dejarlo como estaba. */
function trials(view: ArenaView, keep: HTMLElement): [string, () => () => void][] {
    const { scene } = view;
    const engine = scene.getEngine();
    return [
        [
            'sin interfaz',
            () => {
                const canvas = engine.getRenderingCanvas()!;
                const hidden = [...document.body.querySelectorAll<HTMLElement>(':scope > *, #app > *')].filter(
                    (e) => !e.contains(canvas) && !e.contains(keep) && e.style.display !== 'none',
                );
                const old = hidden.map((e) => e.style.display);
                for (const e of hidden) e.style.display = 'none';
                return () => hidden.forEach((e, i) => (e.style.display = old[i]!));
            },
        ],
        ...PIECES.map(([name, selector]): [string, () => () => void] => [name, () => hide(selector)]),
        [
            'mitad de resolución',
            () => {
                const old = engine.getHardwareScalingLevel();
                engine.setHardwareScalingLevel(old * 2);
                return () => engine.setHardwareScalingLevel(old);
            },
        ],
        [
            'sin sombras',
            () => {
                const { sun, shadows } = view.atmosphere;
                const map = shadows.getShadowMap()!;
                const old = map.refreshRate;
                sun.shadowEnabled = false;
                map.refreshRate = 0;
                return () => {
                    sun.shadowEnabled = true;
                    map.refreshRate = old;
                };
            },
        ],
        [
            'sin faroles',
            () => {
                // Sin alcanzar ninguna pieza: apagarlos no vale, el juego los enciende en cada fotograma.
                const lights = scene.lights.filter((l) => l instanceof PointLight);
                const old = lights.map((l) => l.excludeWithLayerMask);
                for (const l of lights) l.excludeWithLayerMask = 0xffffffff;
                return () => lights.forEach((l, i) => (l.excludeWithLayerMask = old[i]!));
            },
        ],
        [
            'sin animaciones',
            () => {
                scene.animationsEnabled = false;
                return () => (scene.animationsEnabled = true);
            },
        ],
        [
            'sin partículas',
            () => {
                scene.particlesEnabled = false;
                return () => (scene.particlesEnabled = true);
            },
        ],
        [
            'sin dibujar el mundo',
            () => {
                const camera = scene.activeCamera!;
                const old = camera.layerMask;
                camera.layerMask = 0;
                return () => (camera.layerMask = old);
            },
        ],
    ];
}

let running = false;

/** Mide y enseña el resultado en un panel con botón de copiar. */
export async function runPcProbe(
    view: ArenaView,
    chromium: () => Promise<string> = async () => '',
): Promise<string | null> {
    if (running) return null;
    running = true;
    const panel = document.createElement('div');
    panel.className = 'pc-probe';
    const text = document.createElement('pre');
    panel.append(text);
    document.body.append(panel);
    try {
        const list = trials(view, panel);
        const total = list.length + 2;
        const rows: ProbeRow[] = [];
        const step = async (name: string, start?: () => () => void): Promise<void> => {
            text.textContent = `Midiendo ${rows.length + 1} de ${total}: ${name}\nNo muevas la cámara.`;
            const undo = start?.();
            try {
                await wait(SETTLE_MS);
                rows.push(await sample(view, name));
            } finally {
                undo?.();
            }
        };
        await step('normal');
        for (const [name, start] of list) await step(name, start);
        await step('normal otra vez');
        const engine = view.scene.getEngine() as Engine;
        const { renderer } = engine.getGlInfo();
        const system = await chromium().catch(() => '');
        const report = probeReport(
            rows,
            `${system ? `${system}\n` : ''}${renderer}\n${engine.getRenderWidth()}×${engine.getRenderHeight()} · mallas ${view.scene.getActiveMeshes().length} · bloques ${engine.supportsUniformBuffers ? 'sí' : 'no'}`,
        );
        text.textContent = report;
        const copy = document.createElement('button');
        copy.textContent = 'Copiar';
        copy.addEventListener('click', () => {
            void navigator.clipboard.writeText(report).then(
                () => (copy.textContent = 'Copiado'),
                () => (copy.textContent = 'No se pudo copiar'),
            );
        });
        const close = document.createElement('button');
        close.textContent = 'Cerrar';
        close.addEventListener('click', () => panel.remove());
        panel.append(copy, close);
        return report;
    } catch (error) {
        panel.remove();
        throw error;
    } finally {
        running = false;
    }
}
