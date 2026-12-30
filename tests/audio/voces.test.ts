// AUD-VOZ-01: voces de esfuerzo y daño del héroe y los enemigos.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import enemies from '../../data/enemies.json';
import type { AudioEngine } from '../../src/audio/engine';
import { VoicePlayer, enemyBank, loadVoicesDef, voiceBanks, voiceFor, type VoiceCue } from '../../src/audio/voices';

const ROOT = 'assets/audio/voces';
const banks = voiceBanks();
const damage = {
    type: 'damage',
    sourceId: 1,
    targetId: 7,
    amount: 5,
    crit: false,
    toPlayer: false,
    ability: null,
} as const;

function montaje(def = { ...loadVoicesDef(), basicChance: 1 }) {
    const ctx = { currentTime: 0, decodeAudioData: () => Promise.resolve({ duration: 0.4 }) };
    const sonados: { gain?: number }[] = [];
    const pedidos: string[] = [];
    const e = { ctx, playBuffer: (_b: unknown, _v: unknown, o: { gain?: number }) => (sonados.push(o), true) };
    const p = new VoicePlayer(e as unknown as AudioEngine, def, banks, async (u) => {
        pedidos.push(String(u));
        return new Response(new ArrayBuffer(8));
    });
    const pide = async (b: string): Promise<void> => {
        p.want(b);
        for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0));
    };
    return { ctx, p, sonados, pedidos, pide };
}

describe('AUD-VOZ-01: archivos', () => {
    it('cada banco trae sus gestos en Opus corto y es de un enemigo o un héroe que existe', () => {
        const heroes = Object.values(loadVoicesDef().heroes).flatMap((h) => Object.values(h));
        expect(banks.size).toBeGreaterThan(100);
        for (const [bank, g] of banks) {
            const [kind, id] = bank.split('/') as [string, string];
            if (kind === 'heroes') {
                expect(heroes, bank).toContain(id);
                expect([...g.keys()].sort(), bank).toEqual(['cae', 'dano', 'fuerte', 'golpe', 'hechizo']);
            } else {
                expect(Object.keys(enemies.archetypes), bank).toContain(id.replace(/_[01]$/, ''));
                expect([...g.keys()].sort(), bank).toEqual(['ataca', 'cae', 'dano']);
            }
            for (const f of readdirSync(join(ROOT, bank))) {
                const file = join(ROOT, bank, f);
                expect(readFileSync(file).subarray(0, 4).toString('ascii'), file).toBe('OggS');
                expect(statSync(file).size, file).toBeLessThan(60_000);
            }
        }
    });

    it('cada individuo se queda con una voz de las de su especie; sin banco, ninguna', () => {
        expect(enemyBank(banks, 'trapper', 4)).toBe('enemigos/trapper_0');
        expect(enemyBank(banks, 'trapper', 5)).toBe('enemigos/trapper_1');
        expect(enemyBank(banks, 'melee', 5)).toBe('enemigos/melee_0');
        expect(enemyBank(banks, 'no_existe', 1)).toBeNull();
    });
});

describe('AUD-VOZ-01: qué suceso lleva voz', () => {
    it('golpe, hechizo, ataque enemigo, daño y caída', () => {
        const v = (e: Parameters<typeof voiceFor>[0]): VoiceCue | null => voiceFor(e, 1);
        expect(v({ type: 'cast', ability: 'basic' })).toEqual({ who: null, gesture: 'golpe' });
        expect(v({ type: 'cast', ability: 'x' })).toEqual({ who: null, gesture: 'hechizo' });
        expect(v({ type: 'telegraph', enemyId: 7 })).toEqual({ who: 7, gesture: 'ataca' });
        expect(v(damage)).toEqual({ who: 7, gesture: 'dano' });
        expect(v({ ...damage, targetId: 1, toPlayer: true })).toEqual({ who: null, gesture: 'dano' });
        expect(v({ type: 'enemyDeath', enemyId: 7, archetype: 'melee' })).toEqual({ who: 7, gesture: 'cae' });
        expect(v({ type: 'playerDeath' })).toEqual({ who: null, gesture: 'cae' });
    });

    it('veneno, mascota y golpes sin daño no llevan voz', () => {
        expect(voiceFor({ ...damage, ability: 'status:poison' }, 1)).toBeNull();
        expect(voiceFor({ ...damage, ability: 'pet:x' }, 1)).toBeNull();
        expect(voiceFor({ ...damage, effectiveAmount: 0 }, 1)).toBeNull();
    });
});

describe('AUD-VOZ-01: reproductor', () => {
    it('carga una vez, espera entre quejas del mismo y no apila a varios a la vez; la caída siempre suena', async () => {
        const m = montaje();
        const b = 'enemigos/melee_0';
        const dano = (who: number): VoiceCue => ({ who, gesture: 'dano' });
        expect(m.p.play(b, dano(2))).toBe(false);
        await m.pide(b);
        await m.pide(b);
        expect(m.pedidos).toHaveLength(5);
        m.ctx.currentTime = 1;
        expect(m.p.play(b, dano(2))).toBe(true);
        expect(m.p.play(b, dano(4))).toBe(false);
        m.ctx.currentTime = 1.2;
        expect(m.p.play(b, dano(4))).toBe(true);
        m.ctx.currentTime = 1.4;
        expect(m.p.play(b, dano(2))).toBe(false);
        expect(m.p.play(b, { who: 2, gesture: 'cae' })).toBe(true);
    });

    it('un archivo que falla no se vuelve a pedir ni rompe nada', async () => {
        const p = new VoicePlayer({ ctx: { currentTime: 0 } } as unknown as AudioEngine, loadVoicesDef(), banks, () =>
            Promise.reject(new Error('sin archivo')),
        );
        const warn = console.warn;
        let avisos = 0;
        console.warn = () => void avisos++;
        for (let i = 0; i < 3; i++) {
            p.want('enemigos/melee_0');
            await new Promise((r) => setTimeout(r, 0));
        }
        console.warn = warn;
        expect([avisos, p.ready('enemigos/melee_0')]).toEqual([1, false]);
    });

    it('suelta los bancos viejos, nunca los que se acaban de pedir', async () => {
        const m = montaje({ ...loadVoicesDef(), maxBanks: 2 });
        const ids = ['enemigos/melee_0', 'enemigos/trapper_0', 'enemigos/minion_0'];
        for (const b of ids) await m.pide(b);
        expect(ids.map((b) => m.p.ready(b))).toEqual([true, true, true]);
        m.ctx.currentTime = 60;
        await m.pide('enemigos/summoner_0');
        expect(ids.map((b) => m.p.ready(b))).toEqual([false, false, true]);
    });
});
