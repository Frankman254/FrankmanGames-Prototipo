// VIBRIX-VFX-01 — regla dura: la simulación nunca lee audio. El volumen, el
// mute o la música no cambian daño, áreas, enfriamientos ni el estado del mundo.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { ReactiveAudio, type SpectrumReader } from '../../src/audio/analysis/reactiveAudio';
import { Character } from '../../src/rpg/character';
import { GameSession } from '../../src/rpg/session';
import type { GameEvent } from '../../src/sim/events';
import { Rng } from '../../src/core/rng';
import { World } from '../../src/sim/world';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

function files(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
        const p = path.join(dir, d.name);
        return d.isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : [];
    });
}

describe('la simulación no importa audio', () => {
    const logic = [...files(path.join(ROOT, 'src/sim')), ...files(path.join(ROOT, 'src/rpg'))];

    it('ningún archivo de src/sim ni src/rpg importa src/audio, src/render ni src/ui', () => {
        const bad: string[] = [];
        for (const f of logic) {
            const src = fs.readFileSync(f, 'utf8');
            for (const m of src.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
                const spec = m[1]!;
                if (!spec.startsWith('.')) continue;
                const rel = path.relative(ROOT, path.resolve(path.dirname(f), spec)).replaceAll('\\', '/');
                if (/^src\/(audio|render|ui)(\/|$)/.test(rel)) bad.push(`${path.relative(ROOT, f)} → ${spec}`);
            }
        }
        expect(bad).toEqual([]);
    });

    it('ningún archivo de src/sim ni src/rpg toca Web Audio ni las señales reactivas', () => {
        const pattern = /\b(AudioContext|AnalyserNode|getByte(Frequency|TimeDomain)Data|ReactiveAudio|AudioSignals)\b/;
        const bad = logic.filter((f) => pattern.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(ROOT, f));
        expect(bad).toEqual([]);
    });
});

const DT = 1 / 60;

/** Ruido de espectro alto y cambiante. */
function noisyReader(seed: number): SpectrumReader {
    let x = seed;
    const r = () => (x = (x * 1103515245 + 12345) >>> 0) / 2 ** 32;
    return {
        binCount: 512,
        sampleRate: 48000,
        readFrequency: (o) => {
            for (let i = 0; i < o.length; i++) o[i] = Math.floor(r() * 256);
        },
        readTime: (o) => {
            for (let i = 0; i < o.length; i++) o[i] = Math.floor(r() * 256);
        },
        connect: () => {},
        disconnect: () => {},
    };
}

interface Outcome {
    events: string[];
    enemyHealth: number;
    cooldowns: Record<string, number>;
    resource: number;
}

/**
 * Pelea fija con Remolino de brasas. `audio` decide qué hace el audio reactivo
 * entre ticks: nada, ruido fuerte, o encender y apagar (mute) cada segundo.
 */
function fight(audio: 'none' | 'loud' | 'mute'): Outcome {
    const data = loadGameData();
    const rng = new Rng(7);
    const s = new GameSession(data.rpg, Character.create(data.rpg, 'ember_vanguard', 'Prueba', rng), rng);
    const w = new World(data, { encounter: false, character: s.character, seed: 7 });
    s.attach(w);
    w.player.pos = { x: 10, y: 10 };
    w.player.prevPos = { x: 10, y: 10 };
    const e = w.spawnEnemy('melee', { x: 11.5, y: 10 });

    const hub =
        audio === 'none'
            ? null
            : new ReactiveAudio({ ambiente: noisyReader(1), efectos: noisyReader(2) }, { rateHz: 60, now: () => 0 });
    hub?.setEnabled(true);

    const ev: GameEvent[] = [];
    for (let i = 0; i < 6 * 60; i++) {
        if (i % 90 === 0) w.commandCast('ember_whirl', { point: { x: 11.5, y: 10 }, targetId: null });
        if (hub) {
            if (audio === 'mute' && i % 60 === 0) hub.setEnabled(!hub.enabled);
            hub.update(DT);
            void hub.signals('efectos').envelope;
        }
        w.tick(DT);
        ev.push(...w.drainEvents());
    }
    return {
        events: ev.map((x) => JSON.stringify(x)),
        enemyHealth: e.health,
        cooldowns: { ...w.player.cooldowns },
        resource: w.player.resource,
    };
}

describe('el audio no cambia la simulación', () => {
    it('misma pelea con o sin audio reactivo, con ruido fuerte o con mute: mismos sucesos, daño y enfriamientos', () => {
        const base = fight('none');
        expect(base.events.some((x) => x.includes('"type":"damage"'))).toBe(true);
        for (const mode of ['loud', 'mute'] as const) {
            const other = fight(mode);
            expect(other.events).toEqual(base.events);
            expect(other.enemyHealth).toBe(base.enemyHealth);
            expect(other.cooldowns).toEqual(base.cooldowns);
            expect(other.resource).toBe(base.resource);
        }
    });
});
