// Miniaturas de las piezas para las tarjetas. Un motor aparte y pequeño las dibuja de una en una,
// sólo las que se ven, y se apaga cuando no queda ninguna por hacer.
import {
    ArcRotateCamera,
    Color3,
    Color4,
    DirectionalLight,
    Engine,
    HemisphericLight,
    Mesh,
    Scene,
    Vector3,
} from '@babylonjs/core';
import { modelFile } from '../../render/modelFiles';
import { piezaDe, type PiezaCatalogo } from '../../world/ownMap';
import { deferProgramDelete } from '../../render/deferProgramDelete';
import { useSharedGpuPath } from '../../render/gpuPath';

const SIZE = 168;
/** Sin trabajo durante este rato se suelta la memoria de vídeo (los modelos se vuelven a leer si hace falta). */
const IDLE_MS = 20000;

export class Thumbs {
    private readonly done = new Map<string, string>();
    private readonly failed = new Set<string>();
    private queue: string[] = [];
    private busy = false;
    private stage: { engine: Engine; scene: Scene; camera: ArcRotateCamera; canvas: HTMLCanvasElement } | null = null;
    private idle = 0;

    constructor(private readonly ready: (id: string, url: string) => void) {}

    /** La imagen si está hecha; si no, null. */
    get(id: string): string | null {
        return this.done.get(id) ?? null;
    }

    /** Lo que se ve ahora, en orden: lo que ya no se ve deja de pedirse. */
    want(ids: string[]): void {
        this.queue = ids.filter((id) => !this.done.has(id) && !this.failed.has(id));
        if (!this.busy) void this.run();
    }

    private async run(): Promise<void> {
        this.busy = true;
        window.clearTimeout(this.idle);
        while (this.queue.length > 0) {
            const id = this.queue.shift()!;
            const p = piezaDe(id);
            try {
                if (!p) throw new Error('no está en el catálogo');
                const url = await this.draw(p);
                this.done.set(id, url);
                this.ready(id, url);
            } catch (e) {
                this.failed.add(id);
                console.warn(`[editor] sin miniatura de ${id}`, e);
            }
            // Un respiro entre una y otra para que el mapa no dé tirones.
            await new Promise((r) => setTimeout(r, 30));
        }
        this.busy = false;
        this.idle = window.setTimeout(() => this.dispose(), IDLE_MS);
    }

    private async draw(p: PiezaCatalogo): Promise<string> {
        const { engine, scene, camera, canvas } = (this.stage ??= this.build());
        const shown: Mesh[] = [];
        for (const part of p.parts) {
            const c = await modelFile(scene, part.model);
            const nodes = [...c.transformNodes, ...c.meshes];
            for (const m of c.meshes) {
                if (!(m instanceof Mesh) || m.getTotalVertices() === 0) continue;
                if (part.node && !nodes.some((n) => n.name === part.node && (n === m || m.isDescendantOf(n)))) continue;
                const copy = m.clone(`mini:${m.name}`, null);
                m.computeWorldMatrix(true).decomposeToTransformNode(copy);
                copy.setEnabled(true);
                copy.isVisible = true;
                shown.push(copy);
            }
        }
        shown.forEach((m) => scene.addMesh(m));
        const min = new Vector3(Infinity, Infinity, Infinity);
        const max = min.negate();
        for (const m of shown) {
            m.computeWorldMatrix(true);
            const b = m.getBoundingInfo().boundingBox;
            min.minimizeInPlace(b.minimumWorld);
            max.maximizeInPlace(b.maximumWorld);
        }
        const size = max.subtract(min);
        // `setTarget` conservaría el sitio de la cámara y cambiaría los ángulos: se vuelven a fijar.
        camera.setTarget(min.add(max).scale(0.5));
        camera.alpha = -Math.PI / 2 - 0.6;
        camera.beta = 1.12;
        camera.radius = Math.max(0.3, size.length() * 1.32);
        camera.minZ = camera.radius * 0.02;
        camera.maxZ = camera.radius * 4;
        await scene.whenReadyAsync();
        engine.beginFrame();
        scene.render();
        engine.endFrame();
        const url = canvas.toDataURL('image/webp', 0.85);
        shown.forEach((m) => m.dispose(false, false));
        return url;
    }

    private build(): NonNullable<Thumbs['stage']> {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = SIZE;
        const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, premultipliedAlpha: false });
        useSharedGpuPath(engine);
        deferProgramDelete(engine._gl);
        const scene = new Scene(engine);
        scene.clearColor = new Color4(0, 0, 0, 0);
        const camera = new ArcRotateCamera('mini', -Math.PI / 2 - 0.6, 1.12, 5, Vector3.Zero(), scene);
        camera.fov = 0.6;
        const sky = new HemisphericLight('cielo', new Vector3(0, 1, 0), scene);
        sky.intensity = 0.95;
        sky.groundColor = new Color3(0.45, 0.38, 0.34);
        const sun = new DirectionalLight('sol', new Vector3(0.6, -1, 0.75), scene);
        sun.intensity = 1.6;
        return { engine, scene, camera, canvas };
    }

    dispose(): void {
        const s = this.stage;
        this.stage = null;
        s?.scene.dispose();
        s?.engine.dispose();
    }
}
