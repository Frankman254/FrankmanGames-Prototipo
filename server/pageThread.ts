// Hilo del servidor que calcula páginas de terreno (ver `pages.ts`).
import { parentPort, workerData } from 'node:worker_threads';
import type { WorldContext } from '../src/world/pageContext';
import { generatePage, pageBuffers } from '../src/world/pages';

const ctx = workerData as WorldContext;
parentPort!.on('message', (m: { px: number; pz: number }) => {
    const page = generatePage(ctx, m.px, m.pz);
    parentPort!.postMessage(page, pageBuffers(page) as ArrayBuffer[]);
});
