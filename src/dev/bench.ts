// Banco de rendimiento (`?bench=1`, `?bench=humans` y `__game.bench`), extraído de `main.ts`:
// monta la carga pedida, mide una ventana de segundos y devuelve las cifras.
import { SceneInstrumentation } from '@babylonjs/core';
import type { GameData } from '../data';
import type { ArenaView } from '../render/arenaView';
import { CharacterCrowd } from '../render/characters/benchCrowd';
import type { ChaserRenderMode } from '../render/chaserView';
import { OcclusionPlugin } from '../render/occlusion';
import type { World } from '../sim/world';
import type { PerfOverlay } from '../ui/perfOverlay';
import type { Overworld } from '../world/overworld';

export interface BenchHost {
    readonly world: World;
    readonly view: ArenaView;
    readonly data: GameData;
    readonly overworld: Overworld;
    readonly perf: PerfOverlay;
    readonly canvas: HTMLCanvasElement;
    /** Milisegundos que tardó en construirse el mundo. */
    readonly buildMs: number;
    /** Estrena un mundo (cada medición con enemigos empieza de cero). */
    freshWorld(): void;
}

export interface BenchOptions {
    /** `?bench=humans`: solo el corro de humanoides. */
    humansOnly: boolean;
    /** `&asset=`: modelos concretos del corro. */
    assets: string[] | undefined;
    /** `&counts=`: cantidades del corro. */
    counts: number[] | undefined;
}

export function createBench(host: BenchHost, options: BenchOptions) {
    /**
     * Carga de efectos del Slice 02b para la medición: estados en los enemigos, las
     * cuatro mascotas, botín de todas las rarezas y diez impactos con número por
     * segundo (sucesos sintéticos sólo para el render). Devuelve cómo pararla.
     */
    function stageEffects(): () => void {
        const c = host.world.content;
        const looks = ['burn', 'chilled', 'stunned', 'static_charge', 'rooted'];
        host.world.enemies.list.forEach((e, i) =>
            host.world.enemyActor(e).statuses.apply(c.statuses[looks[i % looks.length]!]!, { duration: 60 }),
        );
        host.world.character.statuses.apply(c.statuses['shield']!, { duration: 60, shield: 50 });
        const spawnPet = (host.world as unknown as { spawnPet(d: unknown, uid: null, ttl: number): void }).spawnPet.bind(host.world);
        for (const id of Object.keys(c.pets)) spawnPet(c.pets[id]!, null, 600);
        const itemIds = Object.keys(c.items);
        for (let i = 0; i < 10; i++) {
            // Lejos del alcance del jugador y del búho (que recoge botín), pero a la vista.
            const at = { x: host.world.player.pos.x + Math.cos(i * 0.35) * 12, y: host.world.player.pos.y + Math.sin(i * 0.35) * 12 };
            host.world.dropLoot(
                at,
                i < 8 ? { uid: `bench${i}`, itemId: itemIds[(i * 7) % itemIds.length]!, quantity: 1, rolled: [] } : null,
                i < 8 ? 0 : 25,
            );
        }
        const timer = setInterval(() => {
            const alive = host.world.enemies.list.filter((e) => e.state !== 'dead');
            const e = alive[Math.floor(Math.random() * alive.length)];
            if (e)
                host.view.handleEvents(host.world, [
                    {
                        type: 'damage',
                        sourceId: host.world.player.id,
                        targetId: e.id,
                        amount: 12,
                        crit: Math.random() < 0.2,
                        toPlayer: false,
                        ability: 'spark',
                    },
                ]);
        }, 100);
        return () => clearInterval(timer);
    }

    async function bench(
        n: number,
        mode: ChaserRenderMode,
        seconds = 5,
        timeOfDay: number | null = null,
        characters = 0,
        effects = false,
        occlusion = true,
        humans = 0,
    ): Promise<Record<string, number | string>> {
        OcclusionPlugin.setEnabled(occlusion);
        // Con enemigos: mundo nuevo y el jugador se mantiene con vida (sólo en la
        // medición), para que no acabe la partida a mitad de la ventana.
        let keepAlive: ReturnType<typeof setInterval> | null = null;
        if (characters > 0 || effects) {
            host.freshWorld();
            keepAlive = setInterval(() => {
                if (host.world.player.alive) host.world.character.health = host.world.character.maxHealth;
            }, 50);
        }
        host.world.spawnChasers(n);
        // Enemigos animados (personajes procedurales) en corro alrededor del jugador.
        const kinds = Object.keys(host.data.enemies.archetypes);
        for (let i = 0; i < characters; i++) {
            const a = (i / Math.max(1, characters)) * Math.PI * 2;
            const r = 7 + (i % 3) * 2;
            host.world.spawnEnemy(kinds[i % kinds.length]!, {
                x: host.world.player.pos.x + Math.cos(a) * r,
                y: host.world.player.pos.y + Math.sin(a) * r,
            });
        }
        // Humanoides procedurales (jugador y PNJ con sus aspectos) en corro, sólo render.
        const crowd =
            humans > 0
                ? new CharacterCrowd(
                      host.view.scene,
                      host.overworld.characters,
                      host.view.assets,
                      host.view.heights,
                      { x: host.world.player.pos.x, z: host.world.player.pos.y },
                      humans,
                      host.view.atmosphere,
                      options.assets,
                  )
                : null;
        host.view.chasers.mode = mode;
        if (timeOfDay !== null) {
            host.world.timeOfDay = timeOfDay;
            host.world.timeScale = 0;
        } else host.world.timeScale = 1;
        const stopEffects = effects ? stageEffects() : null;
        const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
        await wait(1000);
        host.perf.frame.clear();
        host.perf.sim.clear();
        host.perf.render.clear();
        // Draw calls y mallas activas medidos durante la misma ventana.
        const inst = new SceneInstrumentation(host.view.scene);
        let drawCalls = 0;
        let activeMeshes = 0;
        let activeIndices = 0;
        let samples = 0;
        // Fotogramas de más de 33 ms en la ventana (tirones).
        let longFrames = 0;
        let lastFrame = performance.now();
        const obs = host.view.scene.onAfterRenderObservable.add(() => {
            const now = performance.now();
            if (now - lastFrame > 33) longFrames++;
            lastFrame = now;
            drawCalls += inst.drawCallsCounter.current;
            activeMeshes += host.view.scene.getActiveMeshes().length;
            activeIndices += host.view.scene.getActiveIndices();
            samples++;
        });
        await wait(seconds * 1000);
        host.view.scene.onAfterRenderObservable.remove(obs);
        stopEffects?.();
        crowd?.dispose();
        if (keepAlive) clearInterval(keepAlive);
        inst.dispose();
        const r2 = (v: number): number => Math.round(v * 1000) / 1000;
        return {
            n,
            mode,
            timeOfDay: timeOfDay ?? host.world.timeOfDay,
            effects: effects ? 'sí' : 'no',
            occlusion: occlusion ? 'sí' : 'no',
            pets: host.world.pets.length,
            loot: host.world.loot.length,
            enemies: host.world.enemies.list.length,
            humans,
            drawCalls: Math.round(drawCalls / Math.max(1, samples)),
            activeMeshes: Math.round(activeMeshes / Math.max(1, samples)),
            activeTriangles: Math.round(activeIndices / 3 / Math.max(1, samples)),
            frames: host.perf.frame.size,
            fps: r2(1000 / host.perf.frame.mean()),
            frameMeanMs: r2(host.perf.frame.mean()),
            frameP95Ms: r2(host.perf.frame.percentile(95)),
            frameMaxMs: r2(host.perf.frame.percentile(100)),
            cpuMeanMs: r2(host.perf.sim.mean() + host.perf.render.mean()),
            resolution: `${host.view.engine.getRenderWidth()}x${host.view.engine.getRenderHeight()}`,
            longFrames,
            simMeanMs: r2(host.perf.sim.mean()),
            simP95Ms: r2(host.perf.sim.percentile(95)),
            renderMeanMs: r2(host.perf.render.mean()),
            renderP95Ms: r2(host.perf.render.percentile(95)),
        };
    }

    /** `?bench=1`: batería fija; escribe una línea `BENCH {json}` en la consola. */
    async function battery(): Promise<void> {
        // Mundo visual: mediodía (sombras del sol) y noche (farolas + luz del jugador).
        const runs: Array<[number, ChaserRenderMode, number]> = [
            [0, 'instanced', 0.5],
            [20, 'instanced', 0.5],
            [200, 'instanced', 0.5],
            [200, 'meshes', 0.5],
            [200, 'hidden', 0.5],
            [0, 'instanced', 0.95],
            [200, 'instanced', 0.95],
        ];
        const results = [];
        // Corro de humanoides: compara la carga adicional sobre el personaje base constante.
        if (options.humansOnly) {
            const rounds = options.counts?.length
                ? [options.counts, [...options.counts].reverse()]
                : [
                      [1, 10, 40],
                      [40, 10, 1],
                      [1, 10, 40],
                  ];
            for (let round = 0; round < rounds.length; round++) {
                for (const humans of rounds[round]!) {
                    Object.assign(window, { __benchCrowdState: { active: humans, results } });
                    results.push({
                        round: round + 1,
                        ...(await bench(0, 'instanced', 5, 0.5, 0, false, true, humans)),
                    });
                }
            }
            Object.assign(window, { __benchCrowdState: { active: 0, results } });
            console.log(
                `BENCH ${JSON.stringify({ userAgent: navigator.userAgent, asset: options.assets ?? ['player', 'npc'], results })}`,
            );
            return;
        }
        for (const [n, mode, t] of runs) results.push(await bench(n, mode, 5, t));
        // Al final (los enemigos se quedan): 20 personajes animados + 200 perseguidores.
        results.push(await bench(200, 'instanced', 5, 0.5, 20));
        // Slice 02b: lo mismo con efectos (estados, mascotas, botín, impactos y números).
        results.push(await bench(200, 'instanced', 5, 0.5, 20, true));
        // Slice 02c: coste del recorte de oclusión (misma carga, recorte apagado).
        results.push(await bench(200, 'instanced', 5, 0.5, 20, true, false));
        // Personaje 3D: 24 humanoides procedurales animados (jugador y PNJ).
        results.push(await bench(0, 'instanced', 5, 0.5, 0, false, true, 24));
        const screen = {
            canvasPx: [host.canvas.width, host.canvas.height],
            cssPx: [host.canvas.clientWidth, host.canvas.clientHeight],
            dpr: devicePixelRatio,
            worldBuildMs: Math.round(host.buildMs),
        };
        console.log(`BENCH ${JSON.stringify({ userAgent: navigator.userAgent, screen, results })}`);
    }

    return { bench, battery };
}
