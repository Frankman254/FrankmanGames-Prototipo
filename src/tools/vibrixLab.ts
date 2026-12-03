// Laboratorio de efectos reactivos al audio (VIBRIX-VFX-01). Solo desarrollo:
// `npm run dev:web` (o el Electron de QA) y abrir /vibrixlab.html; no entra en
// el build ni en ningún mapa. Monta, con el motor de audio real del juego:
// - VFX-01: portal con espectro circular y ondas (música del pueblo);
// - VFX-02: Remolino de brasas (`ember_whirl`) con onda reactiva a su sonido;
//   radio y anillo salen de los datos sin tocarlos;
// - VFX-03: motas y farol de Villa Raspadura (`raspadura`) con la música;
// - N criaturas con aura reactiva instanciada, para medir.
// Medición desde CDP: `await __vibrixLab.measure(5)`; ver
// work/claude-vibrixvfx01/medir.mjs.
import {
    ArcRotateCamera,
    Color3,
    Color4,
    DirectionalLight,
    Engine,
    HemisphericLight,
    MeshBuilder,
    Scene,
    SceneInstrumentation,
    StandardMaterial,
    Vector3,
} from '@babylonjs/core';
import { AudioEngine } from '../audio/engine';
import { loadAudioData } from '../audio/data';
import { MusicPlayer } from '../audio/players';
import { moodTargets } from '../audio/score';
import { reactiveAudioFor } from '../audio/analysis/reactiveAudio';
import { loadGameData } from '../data';
import { loadSpellFx } from '../data/spellFxSchema';
import { loadWorldData } from '../data/worldData';
import { AssetCache } from '../render/assetCache';
import { createCharacter, type CharacterModel } from '../render/characters/characterModel';
import {
    ReactiveAuras,
    ReactivePortalFx,
    ReactiveSpellWaveFx,
    ReactiveTownMotesFx,
    type ReactiveFx,
} from '../render/fx/reactive/reactiveFx';

const canvas = document.getElementById('view') as HTMLCanvasElement;
const info = document.getElementById('info') as HTMLDivElement;
const engine = new Engine(canvas, true, { preserveDrawingBuffer: true }, true);
const scene = new Scene(engine);
scene.clearColor = new Color4(0.06, 0.07, 0.1, 1);
const wd = loadWorldData();
const game = loadGameData();
const cache = new AssetCache(scene, wd.assets);

const cam = new ArcRotateCamera('cam', -Math.PI / 2, 1.05, 17, new Vector3(0, 1, 0), scene);
cam.attachControl(canvas, true);
new HemisphericLight('sky', new Vector3(0.2, 1, -0.3), scene).intensity = 0.45;
const sun = new DirectionalLight('sun', new Vector3(-0.4, -1, 0.6), scene);
sun.intensity = 0.35;
const ground = MeshBuilder.CreateGround('ground', { width: 120, height: 120 }, scene);
const gm = new StandardMaterial('groundMat', scene);
gm.diffuseColor = new Color3(0.22, 0.26, 0.2);
gm.specularColor = Color3.Black();
ground.material = gm;

// ── audio real del juego ──
const audioData = loadAudioData();
const ctx = new AudioContext({ latencyHint: 'interactive' });
const audio = new AudioEngine(ctx, audioData.mix, 1);
const music = new MusicPlayer(audio, audioData.music);
music.setZone('raspadura');
const hub = reactiveAudioFor(audio, { rateHz: 30 });
hub.setEnabled(true);
// El navegador pide un gesto para sonar: cualquier clic lo reanuda.
const resume = (): void => void ctx.resume();
window.addEventListener('pointerdown', resume);
window.addEventListener('keydown', resume);

// ── datos de juego (solo lectura) ──
const whirl = game.rpg.spells['ember_whirl'];
const area = whirl?.area;
const areaRadius = area && area.type === 'circle' ? area.radius : 3.2;
const fx = loadSpellFx()['ember_whirl'];
const castRing = fx?.cast.ring;
const embers = fx?.cast.emberParticles;
const lampColor = game.lighting.lamps.color;
const raspadura = game.zones.zones.find((z) => z.id === 'raspadura');

// ── efectos ──
const portal = new ReactivePortalFx(scene, hub, new Vector3(-7, 1.9, 2));
const spell = new ReactiveSpellWaveFx(scene, hub, new Vector3(0, 0, 0), {
    areaRadius,
    ringColor: castRing?.color ?? [1, 0.6, 0.1],
    ringAlpha: castRing?.alpha ?? 0.7,
    ringSeconds: castRing?.duration ?? 0.5,
    emberColor: embers?.color ?? [1, 0.5, 0.1],
    emberCore: embers?.core ?? [1, 0.9, 0.3],
});
const motes = new ReactiveTownMotesFx(scene, hub, new Vector3(7, 0, 2), 4, lampColor);
const auras = new ReactiveAuras(scene, hub);
const effects: ReactiveFx[] = [portal, spell, motes, auras];

// ── criaturas ──
let creatures: CharacterModel[] = [];
function setCreatures(n: number): void {
    for (const c of creatures) c.dispose();
    creatures = [];
    const ps: Vector3[] = [];
    const cols = Math.max(1, Math.ceil(Math.sqrt(n)));
    for (let i = 0; i < n; i++) {
        const entry = wd.assets['enemy.melee'];
        if (!entry) break;
        const m = createCharacter(scene, 'enemy.melee', `lab${i}`, entry, wd.animation, cache);
        // Rejilla desde el centro hacia el fondo: unas cerca y otras lejos (LOD).
        const x = ((i % cols) - (cols - 1) / 2) * 3;
        const z = 4 + Math.floor(i / cols) * 6;
        m.root.position.set(x, 0, z);
        m.root.rotation.y = Math.PI / 2;
        m.play('idle');
        creatures.push(m);
        ps.push(new Vector3(x, 0, z));
    }
    auras.setPositions(ps);
}

function setEffects(on: boolean): void {
    hub.setEnabled(on);
    for (const e of effects) e.enabled = on;
}

/** Lanza el Remolino: sonido de lanzamiento e impacto por el bus de efectos. */
function cast(): void {
    spell.cast();
    const c = audioData.sfx.sounds['cast_fire'];
    const i = audioData.sfx.sounds['impact_fire'];
    if (c) audio.play(c);
    if (i) setTimeout(() => audio.play(i), 120);
}

// ── bucle ──
const inst = new SceneInstrumentation(scene);
inst.captureFrameTime = true;
let autoCast = true;
let sinceCast = 0;
const castEvery = whirl?.cooldown ?? 5;
let sample: { frames: number[]; draws: number[]; particles: number[]; active: number[] } | null = null;

scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(0.1, engine.getDeltaTime() / 1000);
    music.update(moodTargets(0, false), 0, dt);
    hub.update(dt);
    if (autoCast) {
        sinceCast += dt;
        if (sinceCast >= castEvery) {
            sinceCast = 0;
            cast();
        }
    }
    for (const e of effects) e.update(dt, cam.position);
    for (const c of creatures) c.update(dt, 0);
});

let last = performance.now();
engine.runRenderLoop(() => {
    scene.render();
    const now = performance.now();
    const frameMs = now - last;
    last = now;
    const parts = effects.reduce((s, e) => s + e.particles(), 0);
    if (sample) {
        sample.frames.push(frameMs);
        sample.draws.push(inst.drawCallsCounter.current);
        sample.particles.push(parts);
        sample.active.push(scene.getActiveMeshes().length);
    }
    const sa = hub.signals('ambiente');
    const se = hub.signals('efectos');
    info.textContent =
        `efectos ${hub.enabled ? 'ON' : 'OFF'} · criaturas ${creatures.length} · audio ${ctx.state}\n` +
        `fps ${engine.getFps().toFixed(0)} · draw calls ${inst.drawCallsCounter.current} · partículas ${parts}\n` +
        `ambiente env ${sa.envelope.toFixed(2)} graves ${sa.low.toFixed(2)} golpes ${sa.pulses}\n` +
        `efectos  env ${se.envelope.toFixed(2)} graves ${se.low.toFixed(2)} golpes ${se.pulses}\n` +
        `zona ${raspadura?.name ?? 'raspadura'} · área del remolino ${areaRadius} m (sin cambios)`;
});
window.addEventListener('resize', () => engine.resize());

function pct(a: number[], p: number): number {
    if (!a.length) return 0;
    const s = [...a].sort((x, y) => x - y);
    return s[Math.min(s.length - 1, Math.floor(p * s.length))]!;
}
const avg = (a: number[]): number => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);

/** Mide `seconds` segundos en el estado actual. */
async function measure(seconds: number): Promise<Record<string, number | string | boolean>> {
    hub.resetStats();
    sample = { frames: [], draws: [], particles: [], active: [] };
    await new Promise((r) => setTimeout(r, seconds * 1000));
    const s = sample;
    sample = null;
    const st = hub.stats();
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    const sa = hub.signals('ambiente');
    return {
        effects: hub.enabled,
        creatures: creatures.length,
        audio: ctx.state,
        frames: s.frames.length,
        fps: s.frames.length / seconds,
        frameMsAvg: avg(s.frames),
        frameMsP50: pct(s.frames, 0.5),
        frameMsP95: pct(s.frames, 0.95),
        longFrames: s.frames.filter((f) => f > 33).length,
        drawCallsAvg: avg(s.draws),
        activeMeshesAvg: avg(s.active),
        particlesAvg: avg(s.particles),
        particlesMax: Math.max(0, ...s.particles),
        heapMB: mem ? mem.usedJSHeapSize / 1048576 : -1,
        analysisReads: st.reads,
        analysisAvgReadMs: st.avgReadMs,
        analysisMsPerSecond: st.msPerSecond,
        reactiveAuras: auras.reactiveCount,
        ambienteEnvelope: sa.envelope,
        ambientePulses: sa.pulses,
    };
}

Object.assign(window, {
    __vibrixLab: {
        setEffects,
        setCreatures,
        cast,
        measure,
        setAutoCast: (on: boolean) => (autoCast = on),
        resume: () => ctx.resume(),
        signals: () => ({ ambiente: { ...hub.signals('ambiente') }, efectos: { ...hub.signals('efectos') } }),
        camera: (alpha: number, beta: number, radius: number, x = 0, z = 0) => {
            cam.alpha = alpha;
            cam.beta = beta;
            cam.radius = radius;
            cam.target.set(x, 1, z);
        },
    },
});
