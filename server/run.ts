// `npm run server [-- segundos bots]`: servidor local en 127.0.0.1 sobre el mapa real, con bots
// que pasean y pelean por WebSocket. Imprime el coste del paso y lo que recibe cada uno.
// Sin segundos (o con 0) se queda abierto hasta Ctrl+C.
import { FrameStats } from '../src/sim/frameStats';
import { FixedStepClock } from '../src/sim/loop';
import { Bot } from './bot';
import { loadServerConfig } from './config';
import { GameServer } from './gameServer';
import { openWorldLand } from './maps';
import { PageStore } from './pages';
import { connectLocal, listenLocal } from './transport';

const arg = (i: number, def: number): number => {
    const v = Number(process.argv[i]);
    return process.argv[i] !== undefined && v >= 0 ? v : def;
};
const seconds = arg(2, 30);
const botCount = arg(3, 4);
const PORT = 7777;

const config = loadServerConfig();
const pages = new PageStore();
const t0 = performance.now();
const server = new GameServer(config, () => openWorldLand(pages), 7);
const first = server.maps.copies[0]!;
first.arrival(null);
console.log(`Mundo listo en ${((performance.now() - t0) / 1000).toFixed(1)} s · ${pages.size} páginas`);
{
    // Los hilos reciben el mismo contexto que usa el mapa.
    const { loadWorldData } = await import('../src/data/worldData');
    const { terrain, vegetation, atlas } = loadWorldData();
    const bounds = terrain.world!;
    await pages.startPageWorkers({ terrain, vegetation, atlas, bounds, cellSize: bounds.cellSize }, 2);
}
const listener = await listenLocal(seconds === 0 ? PORT : 0, (c) => server.accept(c));
console.log(`Servidor en ws://127.0.0.1:${listener.port} · ${config.tickHz} Hz · instantáneas a ${config.snapshotHz} Hz`);

const content = first.world.content;
const classes = Object.keys(content.classes);
const bots: Bot[] = [];
for (let i = 0; i < botCount; i++) {
    const classId = classes[i % classes.length]!;
    bots.push(
        new Bot(await connectLocal(listener.port), {
            name: `Bot ${i + 1}`,
            classId,
            seed: 100 + i,
            // De dos en dos forman grupo.
            party: `g${Math.floor(i / 2)}`,
            spells: Bot.kit(content, classId),
        }),
    );
}

const clock = new FixedStepClock(config.tickHz, 8);
const cost = new FrameStats(Math.max(seconds, 60) * config.tickHz + 64);
const started = performance.now();
let last = started;
let late = 0;
let steps = 0;
const inline0 = pages.inline;
const timer = setInterval(() => {
    const now = performance.now();
    const frame = (now - last) / 1000;
    last = now;
    for (const b of bots) b.update(frame);
    const n = clock.advance(frame).steps;
    for (let i = 0; i < n; i++) {
        const s = performance.now();
        server.step();
        const ms = performance.now() - s;
        cost.push(ms);
        if (ms > 1000 / config.tickHz) late++;
        steps++;
    }
}, 5);

async function finish(): Promise<void> {
    clearInterval(timer);
    const real = (performance.now() - started) / 1000;
    console.log(
        `Pasos: ${steps} en ${real.toFixed(1)} s (${(steps / real).toFixed(1)}/s) · medio ${cost.mean().toFixed(2)} ms · ` +
            `p95 ${cost.percentile(95).toFixed(2)} ms · p99 ${cost.percentile(99).toFixed(2)} ms · ` +
            `máx ${cost.percentile(100).toFixed(1)} ms · ${late} pasos tarde · ${pages.inline - inline0} páginas en el hilo principal`,
    );
    for (const m of server.maps.copies)
        console.log(
            `Mapa ${m.id}: ${m.players} jugadores · ${m.world.enemies.list.length} enemigos · ${m.world.sharedPlay!.fights.fights.size} peleas abiertas`,
        );
    console.log(`Memoria: ${(process.memoryUsage().rss / 2 ** 20).toFixed(0)} MB`);
    for (const b of bots) {
        const s = b.conn.stats;
        const c = b.count;
        console.log(
            `${b.opts.name} (${b.opts.classId}, mapa ${b.mapId}): nivel ${b.self?.level} · golpes ${c.hits} · recibidos ${c.hurt} · ` +
                `muertes vistas ${c.kills} · caídas ${c.deaths} · XP ${c.xp} · botín ${c.loot} · rechazos ${b.rejects} · ` +
                `ve ${b.entities.size} · baja ${(s.recvWire / real / 1024).toFixed(1)} KB/s · sube ${(s.sentWire / real).toFixed(0)} B/s`,
        );
        b.conn.close();
    }
    await listener.close();
    await pages.stop();
}
if (seconds > 0) setTimeout(() => void finish(), seconds * 1000);
else process.once('SIGINT', () => void finish());
