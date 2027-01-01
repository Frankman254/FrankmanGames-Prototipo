// Proceso principal de Electron: sólo abre la ventana. El juego entero vive en
// el renderer (contextIsolation, sin Node, sin URLs remotas).
import { app, BrowserWindow, ipcMain, Menu, protocol, screen } from 'electron';
import path from 'node:path';
import { serveDevThroughNode } from './devProxy';

const devUrl = process.env['VITE_DEV_SERVER_URL'];
/** Modo medición: `--bench` ejecuta la prueba de carga y cierra. `--bench=humans --asset=<id> --counts=1,10`
 * mide el corro de un modelo de `data/assets.json` (ASSET-FACTORY-01). */
const benchArg = process.argv.find((a) => a === '--bench' || a.startsWith('--bench='));
const benchMode = benchArg !== undefined;
const argValue = (name: string): string | undefined =>
    process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
// Sólo letras, dígitos, puntos, guiones, barras bajas, comas y @ (`id@candidato`): nada que cambie la URL.
const safe = (v: string | undefined): string | undefined => (v && /^[\w.,@-]+$/.test(v) ? v : undefined);
const benchQuery: Record<string, string> = {};
if (benchMode) {
    benchQuery['bench'] = safe(benchArg?.split('=')[1]) ?? '1';
    const asset = safe(argValue('asset'));
    const counts = safe(argValue('counts'));
    if (asset) benchQuery['asset'] = asset;
    if (counts) benchQuery['counts'] = counts;
}

function isAllowedUrl(url: string): boolean {
    if (devUrl) return url.startsWith(devUrl);
    return url.startsWith('file://');
}

/** Tamaños que el juego puede pedir (Opciones → Pantalla); cualquier otro se ignora. */
const WINDOW_SIZES = new Set(['1280x720', '1920x1080', '2560x1440', '3440x1440', '3840x2160']);

/** Ajusta el área de dibujo sin salirse del monitor en que está la ventana. */
function fitContentSize(win: BrowserWindow, width: number, height: number): void {
    const area = screen.getDisplayMatching(win.getBounds()).workArea;
    const [outerW, outerH] = win.getSize();
    const [innerW, innerH] = win.getContentSize();
    const frameW = outerW! - innerW!;
    const frameH = outerH! - innerH!;
    win.setContentSize(Math.min(width, area.width - frameW), Math.min(height, area.height - frameH));
    win.center();
}

function createWindow(): void {
    const win = new BrowserWindow({
        // La medición se hace a 1080p (área de dibujo, sin bordes de ventana).
        width: 1920,
        height: 1080,
        useContentSize: true,
        // En un monitor de 1080p la barra de tareas recorta la ventana: pantalla completa.
        fullscreen: benchMode,
        // El mismo verde de la portada de arranque (index.html).
        backgroundColor: '#0e211e',
        autoHideMenuBar: true,
        show: false,
        webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
            // En medición la ventana no debe frenarse si pierde el foco.
            backgroundThrottling: !benchMode,
        },
    });

    if (!benchMode) fitContentSize(win, 1920, 1080);
    win.once('ready-to-show', () => win.show());
    if (devUrl) {
        ipcMain.handle('qa:window-state', (event, state: unknown) => {
            if (event.sender !== win.webContents) return null;
            if (state === 'minimized') {
                win.minimize();
            } else if (state === 'normal') {
                win.restore();
                win.show();
                if (process.platform === 'darwin') app.focus({ steal: true });
                win.focus();
            } else if (state !== 'status') return null;
            return { minimized: win.isMinimized(), visible: win.isVisible(), focused: win.isFocused() };
        });
    }
    // Pantalla completa nativa: a diferencia de la del navegador, Esc no la abandona.
    ipcMain.on('window:fullscreen', (event, on: unknown) => {
        if (event.sender === win.webContents) win.setFullScreen(on === true);
    });
    ipcMain.handle('window:isfullscreen', (event) => {
        if (event.sender === win.webContents) return win.isFullScreen();
        return false;
    });
    // WIN-04: para «Medir este PC»: qué hace la tarjeta y qué se queda en el procesador.
    ipcMain.handle('window:gpu-status', async (event): Promise<string> => {
        if (event.sender !== win.webContents) return '';
        const f = app.getGPUFeatureStatus();
        const info = (await app.getGPUInfo('basic')) as { gpuDevice?: { vendorId: number; active?: boolean }[] };
        const cards = (info.gpuDevice ?? []).map((g) => `${g.vendorId.toString(16)}${g.active ? '*' : ''}`);
        const hz = Math.round(screen.getDisplayMatching(win.getBounds()).displayFrequency);
        return `juntar capas ${f.gpu_compositing} · pintar ${f.rasterization} · lienzo ${f['2d_canvas']} · tarjetas ${cards.join(' ')} · pantalla ${hz} Hz`;
    });
    ipcMain.on('window:size', (event, width: unknown, height: unknown) => {
        if (event.sender !== win.webContents || !WINDOW_SIZES.has(`${String(width)}x${String(height)}`)) return;
        if (win.isFullScreen()) return;
        fitContentSize(win, Number(width), Number(height));
    });

    // La pantalla completa la pide el juego (Opciones o su tecla, F11 por defecto)
    // con la API de pantalla completa del renderer, así se puede reasignar.

    // Nada de navegar fuera del juego ni abrir ventanas nuevas.
    win.webContents.on('will-navigate', (event, url) => {
        if (!isAllowedUrl(url)) event.preventDefault();
    });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

    if (benchMode) {
        // El renderer imprime una línea `BENCH {json}` al terminar.
        win.webContents.on('console-message', (_e, _level, message) => {
            if (message.startsWith('BENCH ')) {
                process.stdout.write(`${message}\n`);
                app.quit();
            }
        });
    }

    const query = benchMode ? benchQuery : undefined;
    if (devUrl) {
        void win.loadURL(devUrl + (benchMode ? `?${new URLSearchParams(benchQuery).toString()}` : ''));
    } else {
        void win.loadFile(path.join(__dirname, '../dist/index.html'), query ? { query } : {});
    }
}

Menu.setApplicationMenu(null);
// GPU dedicada por defecto (creador, 2026-11-07): en portátiles con dos GPU, Windows usaría
// la integrada. Debe pedirse antes de que la app esté lista.
app.commandLine.appendSwitch('force_high_performance_gpu');

app.whenReady().then(() => {
    if (devUrl) serveDevThroughNode(protocol, devUrl);
    createWindow();
});
app.on('window-all-closed', () => app.quit());
