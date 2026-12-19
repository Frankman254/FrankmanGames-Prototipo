// El servidor de desarrollo cierra conexiones ociosas: reutilizar una no debe tumbar la carga.
import { createServer, type Server } from 'node:http';
import type { AddressInfo, Socket } from 'node:net';
import type { Protocol } from 'electron';
import { afterEach, describe, expect, it } from 'vitest';
import { serveDevThroughNode } from '../../electron/devProxy';

let server: Server | undefined;
afterEach(() => {
    server?.closeAllConnections();
    server?.close();
});

/** Cada conexión atiende una petición y se corta en la segunda. */
async function start(): Promise<{ url: string; cuts: () => number; get: (url: string) => Promise<Response> }> {
    const used = new WeakSet<Socket>();
    let cuts = 0;
    server = createServer((req, res) => {
        if (used.has(req.socket)) {
            cuts++;
            req.socket.destroy();
            return;
        }
        used.add(req.socket);
        res.end(req.url);
    });
    await new Promise<void>((done) => server!.listen(0, '127.0.0.1', done));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    let handler: ((req: Request) => Promise<Response> | Response) | undefined;
    const protocol = { handle: (_: string, h: typeof handler) => (handler = h) } as unknown as Protocol;
    serveDevThroughNode(protocol, url);
    return { url, cuts: () => cuts, get: async (u) => handler!(new Request(u)) };
}

describe('devProxy', () => {
    it('repite la petición si la conexión reutilizada estaba cerrada', async () => {
        const dev = await start();
        expect(await (await dev.get(`${dev.url}/a`)).text()).toBe('/a');
        await new Promise((r) => setTimeout(r, 20)); // la conexión vuelve al agente
        expect(await (await dev.get(`${dev.url}/b`)).text()).toBe('/b');
        expect(dev.cuts()).toBe(1);
    });

    it('rechaza cualquier otro origen', async () => {
        const dev = await start();
        expect((await dev.get('http://example.com/')).status).toBe(403);
    });
});
