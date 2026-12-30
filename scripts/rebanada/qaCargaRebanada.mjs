import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import electronPath from 'electron';
import { createServer } from 'vite';
import WebSocket from 'ws';
import { buildMain } from '../buildMain.mjs';

const OUT = path.resolve('work/codex-cdximg05/electron-random');
const PORT = 9367;
const CASES = [
    { zone: 'iguanera_muelle', random: 0, expected: 'iguanera' },
    { zone: 'crypt', random: 0.34, expected: 'pedasol' },
    { zone: 'fonda_sabanas', random: 0.67, expected: 'sabanas' },
];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

fs.mkdirSync(OUT, { recursive: true });
await buildMain();
const server = await createServer({ server: { strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const baseUrl = server.resolvedUrls.local[0];
const previewUrl = ({ zone, random }) =>
    new URL(`scripts/rebanada/carga-preview.html?zone=${zone}&random=${random}`, baseUrl).href;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'fg-carga-rebanada-'));
const app = spawn(
    String(electronPath),
    ['.', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--disable-http-cache'],
    {
        stdio: 'ignore',
        env: { ...process.env, VITE_DEV_SERVER_URL: previewUrl(CASES[0]) },
    },
);

let socket;
let nextId = 1;
const pending = new Map();
const cleanup = async () => {
    socket?.close();
    app.kill();
    await server.close();
};

try {
    let target;
    for (let attempt = 0; attempt < 80; attempt++) {
        try {
            const tabs = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
            target = tabs.find((tab) => tab.type === 'page');
            if (target) break;
        } catch {
            // Electron todavía está arrancando.
        }
        await sleep(250);
    }
    if (!target) throw new Error('Electron no abrió el puerto de depuración');

    socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
        socket.once('open', resolve);
        socket.once('error', reject);
    });
    socket.on('message', (raw) => {
        const message = JSON.parse(String(raw));
        if (!message.id) return;
        const entry = pending.get(message.id);
        if (!entry) return;
        pending.delete(message.id);
        if (message.error) entry.reject(new Error(message.error.message));
        else entry.resolve(message.result);
    });
    const cdp = (method, params = {}) =>
        new Promise((resolve, reject) => {
            const id = nextId++;
            pending.set(id, { resolve, reject });
            socket.send(JSON.stringify({ id, method, params }));
        });
    const evaluate = async (expression) => {
        const result = await cdp('Runtime.evaluate', { expression, returnByValue: true });
        return result.result.value;
    };
    const waitFor = async (expression, label) => {
        for (let attempt = 0; attempt < 120; attempt++) {
            if (await evaluate(expression)) return;
            await sleep(100);
        }
        throw new Error(`Tiempo agotado esperando ${label}`);
    };

    await cdp('Page.enable');
    await cdp('Runtime.enable');
    await cdp('Emulation.setDeviceMetricsOverride', {
        width: 1920,
        height: 1080,
        deviceScaleFactor: 1,
        mobile: false,
    });

    // Las postales por zona son del estilo clásico; el de serie es ahora una escena animada distinta cada vez.
    await cdp('Page.addScriptToEvaluateOnNewDocument', {
        source: `localStorage.setItem('frankmangames.options', JSON.stringify({ ...JSON.parse(localStorage.getItem('frankmangames.options') ?? '{}'), loadingStyle: 'clasico', loadingMotion: 'propia' }))`,
    });
    const results = [];
    for (const testCase of CASES) {
        const { zone, expected } = testCase;
        await cdp('Page.navigate', { url: previewUrl(testCase) });
        await waitFor(
            `document.readyState === 'complete' && Boolean(document.querySelector('.carga:not([hidden]):not(.fuera)')) && document.querySelector('.carga')?.classList.contains('carga-con-imagen') && document.querySelector('.carga-fondo')?.style.getPropertyValue('--carga-imagen').includes(${JSON.stringify(expected)})`,
            `carga aleatoria ${expected} en ${zone}`,
        );
        const state = await evaluate(`({
            zone: ${JSON.stringify(zone)},
            expected: ${JSON.stringify(expected)},
            title: document.querySelector('.carga-titulo')?.textContent ?? '',
            withImage: document.querySelector('.carga')?.classList.contains('carga-con-imagen') ?? false,
            image: document.querySelector('.carga-fondo')?.style.getPropertyValue('--carga-imagen') ?? ''
        })`);
        const capture = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 90, fromSurface: true });
        fs.writeFileSync(path.join(OUT, `${zone}.jpg`), Buffer.from(capture.data, 'base64'));
        results.push(state);
    }
    fs.writeFileSync(path.join(OUT, 'resultado.json'), `${JSON.stringify(results, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify(results, null, 2)}\n`);
} finally {
    await cleanup();
}
