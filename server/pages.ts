// Páginas de terreno del servidor. Todas las copias del mapa pisan el mismo suelo, así que cada
// página se calcula una vez y se guarda. Con hilos (`startPageWorkers`) caminar no para el paso
// del servidor; sin ellos (pruebas) se calcula aquí mismo.
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import type { WorldContext } from '../src/world/pageContext';
import { generatePage, pageKey, type PageData } from '../src/world/pages';
import type { WorldStream } from '../src/world/stream';

const MAX_PAGES = 400;

export class PageStore {
    private readonly pages = new Map<string, PageData>();
    private readonly waiting = new Map<string, WorldStream[]>();
    private workers: Worker[] = [];
    private next = 0;
    /** Páginas calculadas en el hilo del servidor (cada una para el paso unos 200 ms). */
    inline = 0;

    /** Para `buildOverworld`: la página guardada o calculada en el acto. */
    readonly generate = (ctx: WorldContext, px: number, pz: number): PageData => {
        const key = pageKey(px, pz);
        const have = this.pages.get(key);
        if (have) return have;
        this.inline++;
        const page = generatePage(ctx, px, pz);
        this.keep(key, page);
        return page;
    };

    private keep(key: string, page: PageData): void {
        this.pages.set(key, page);
        if (this.pages.size > MAX_PAGES) this.pages.delete(this.pages.keys().next().value!);
    }

    get size(): number {
        return this.pages.size;
    }

    feed(stream: WorldStream): void {
        stream.setSource({
            request: (px, pz) => {
                const key = pageKey(px, pz);
                if (this.workers.length === 0 || this.pages.has(key))
                    return stream.deliver(this.generate(stream.ctx, px, pz), 0);
                const list = this.waiting.get(key);
                if (list) return void list.push(stream);
                this.waiting.set(key, [stream]);
                this.workers[this.next]!.postMessage({ px, pz });
                this.next = (this.next + 1) % this.workers.length;
            },
        });
    }

    async startPageWorkers(ctx: WorldContext, count: number): Promise<void> {
        // Los hilos de Node no entienden TypeScript: se empaquetan aquí, sin escribir archivos.
        const { build } = await import('esbuild');
        const out = await build({
            entryPoints: [fileURLToPath(new URL('./pageThread.ts', import.meta.url))],
            bundle: true,
            write: false,
            platform: 'node',
            format: 'cjs',
        });
        const code = out.outputFiles[0]!.text;
        for (let i = 0; i < count; i++) {
            const w = new Worker(code, { eval: true, workerData: ctx });
            w.on('message', (page: PageData) => {
                const key = pageKey(page.px, page.pz);
                this.keep(key, page);
                const list = this.waiting.get(key) ?? [];
                this.waiting.delete(key);
                for (const s of list) s.deliver(page, 0);
            });
            w.on('error', (e) => {
                // Sin hilos, las páginas que faltan salen aquí mismo: más lento, pero el mundo sigue.
                console.error('[servidor] cayó un hilo de páginas:', e);
                this.workers = this.workers.filter((x) => x !== w);
                if (this.workers.length > 0) return;
                for (const [key, list] of this.waiting) {
                    const [px, pz] = key.split(':').map(Number) as [number, number];
                    for (const s of list) s.deliver(this.generate(s.ctx, px, pz), 0);
                }
                this.waiting.clear();
            });
            this.workers.push(w);
        }
    }

    async stop(): Promise<void> {
        const list = this.workers;
        this.workers = [];
        await Promise.all(list.map((w) => w.terminate()));
    }
}
