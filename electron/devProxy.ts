// Sólo desarrollo: la ventana pide los archivos a Vite a través de Node.
//
// Chromium corta todas las peticiones en curso, incluso las de localhost, cada vez que cambia
// un adaptador de red del equipo (ERR_NETWORK_CHANGED). El juego en desarrollo pide cientos de
// módulos al arrancar: con un adaptador que se reinicia cada pocos segundos nunca llegaba a
// abrir («Failed to fetch dynamically imported module»). Los sockets de Node no se cortan.
import { Agent, request } from 'node:http';
import { Readable } from 'node:stream';
import type { Protocol } from 'electron';

/** El arranque pide cientos de módulos a la vez: sin límite, Windows rechaza conexiones (ECONNREFUSED). */
const agent = new Agent({ keepAlive: true, maxSockets: 16 });

/** Respuestas que no admiten cuerpo: `Response` lanza si se le da uno. */
const NO_BODY = new Set([204, 205, 304]);

function forward(req: Request, fresh = false): Promise<Response> {
    return new Promise((resolve, reject) => {
        const options = { agent: fresh ? false : agent, method: req.method, headers: Object.fromEntries(req.headers) };
        const out = request(req.url, options, (res) => {
            const headers = new Headers();
            for (const [name, value] of Object.entries(res.headers)) {
                for (const v of Array.isArray(value) ? value : [value]) if (v !== undefined) headers.append(name, v);
            }
            const status = res.statusCode ?? 502;
            const empty = NO_BODY.has(status) || req.method === 'HEAD';
            if (empty) res.resume();
            resolve(new Response(empty ? null : (Readable.toWeb(res) as ReadableStream), { status, headers }));
        });
        out.on('error', (err: NodeJS.ErrnoException) => {
            // Vite cierra las conexiones ociosas; si se reutiliza una justo entonces, se repite con otra nueva.
            const stale = err.code === 'ECONNRESET' && out.reusedSocket && !req.body && !req.signal.aborted;
            if (stale && !fresh) forward(req, true).then(resolve, reject);
            else reject(err);
        });
        req.signal.addEventListener('abort', () => out.destroy());
        if (req.body) {
            req.arrayBuffer().then((body) => out.end(Buffer.from(body)), reject);
        } else out.end();
    });
}

/** Atiende `http:` desde Node y sólo para el servidor de desarrollo; el resto se rechaza. */
export function serveDevThroughNode(protocol: Protocol, devUrl: string): void {
    const { origin } = new URL(devUrl);
    protocol.handle('http', (req) =>
        new URL(req.url).origin === origin ? forward(req) : new Response(null, { status: 403 }),
    );
}
