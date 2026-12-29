// AUD-PUL-02: música del mapa de Navidad, cambio de pista sin asomo de la generativa, canción que
// sigue donde iba tras una pelea y tope de pistas decodificadas en memoria.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ambienceLayers } from '../../src/audio/ambienceBeds';
import { ContextMusicPlayer, MAX_BUFFERS, RESUME_SECONDS, musicContext } from '../../src/audio/contextMusic';
import { loadAudioData } from '../../src/audio/data';
import type { AudioEngine } from '../../src/audio/engine';

const param = () => {
    const p = { value: 1, setTargetAtTime: (v: number) => ((p.value = v), p) };
    return p;
};

function montaje() {
    const inicios: number[] = [];
    const pedidas: string[] = [];
    let suelta: (() => void) | null = null;
    let frena = false;
    const ctx = {
        currentTime: 0,
        createGain: () => ({ gain: param(), connect: () => undefined }),
        createBufferSource: () => ({
            buffer: null,
            loop: false,
            connect: () => undefined,
            start: (_t: number, desde = 0) => inicios.push(desde),
            stop: () => undefined,
        }),
        decodeAudioData: () => Promise.resolve({ duration: 100 }),
    };
    const musicIn = { gain: param() };
    const player = new ContextMusicPlayer(
        { ctx, musicIn, buses: { music: {} } } as unknown as AudioEngine,
        async (url) => {
            pedidas.push(String(url));
            if (frena) await new Promise<void>((r) => (suelta = r));
            return new Response(new ArrayBuffer(8));
        },
    );
    const pon = async (id: Parameters<ContextMusicPlayer['update']>[0]) => {
        player.update(id, false);
        await new Promise((r) => setTimeout(r, 0));
    };
    return { ctx, musicIn, player, inicios, pedidas, pon, frenar: () => (frena = true), soltar: () => suelta?.() };
}

describe('AUD-PUL-02', () => {
    it('la Navidad tiene canción y lecho propios, de día y de noche', () => {
        expect(musicContext('game', null, false, false, false, 'navidad')).toBe('navidad');
        // Creador (2026-12-29): la canción navideña nueva, en las peleas de la isla.
        expect(musicContext('game', null, false, false, true, 'navidad')).toBe('navidad_fight');
        const amb = loadAudioData().ambience;
        for (const day of [0, 1]) {
            const l = ambienceLayers(amb, { zone: 'navidad', dungeon: null }, day);
            expect(l.beds['navidad_plaza']).toBe(1);
            expect(l.outdoor).toBe(0);
        }
        for (const f of [
            'music/navidad/nochebuena_en_el_portal',
            'music/navidad/pelea_navidad',
            'ambience/navidad_plaza',
        ]) {
            const b = readFileSync(`assets/audio/${f}.ogg`);
            expect(b.subarray(0, 4).toString('ascii'), f).toBe('OggS');
            expect(b.subarray(0, 64).includes(Buffer.from('OpusHead')), f).toBe(true);
        }
    });

    it('la pelea de la isla cambia de canción y al acabar «Nochebuena» sigue donde iba', async () => {
        const m = montaje();
        await m.pon('navidad');
        m.ctx.currentTime = 30;
        await m.pon('navidad_fight');
        expect(m.player.activeTrack).toBe('navidad_fight');
        m.ctx.currentTime = 50;
        await m.pon('navidad');
        expect(m.inicios).toEqual([0, 0, 30]);
    });

    it('mientras carga la siguiente pista no asoma la partitura generativa', async () => {
        const m = montaje();
        await m.pon('town');
        m.frenar();
        await m.pon('town_fight');
        m.player.update('town_fight', false);
        expect(m.player.active).toBe('town');
        expect(m.musicIn.gain.value).toBe(0);
        m.soltar();
        await new Promise((r) => setTimeout(r, 0));
        expect(m.player.active).toBe('town_fight');
    });

    it('tras una pelea la canción sigue donde iba; si pasa mucho tiempo, empieza de nuevo', async () => {
        const m = montaje();
        await m.pon('town');
        m.ctx.currentTime = 130;
        await m.pon('town_fight');
        m.ctx.currentTime = 150;
        await m.pon('town');
        expect(m.inicios).toEqual([0, 0, 30]); // 130 s en un bucle de 100 s
        await m.pon('town_fight');
        m.ctx.currentTime = 150 + RESUME_SECONDS + 1;
        await m.pon('town');
        expect(m.inicios.slice(3)).toEqual([0, 0]);
    });

    it('solo guarda las últimas pistas decodificadas', async () => {
        const m = montaje();
        const ids = ['town', 'town:chitri', 'town:pedasol', 'town:cambutal', 'navidad'] as const;
        expect(ids.length).toBe(MAX_BUFFERS + 1);
        for (const id of ids) await m.pon(id);
        await m.pon('town:cambutal');
        expect(m.pedidas).toHaveLength(ids.length);
        await m.pon('town');
        expect(m.pedidas).toHaveLength(ids.length + 1);
    });
});
