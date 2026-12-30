// ESTUDIO-01: la portada, Cerro Ancón y la isla de Navidad tienen dos canciones; al llegar se sortea una, y una pelea no la cambia.
import { statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ANCON_TRACKS, ContextMusicPlayer, NAVIDAD_TRACKS, RESUME_SECONDS } from '../../src/audio/contextMusic';
import type { AudioEngine } from '../../src/audio/engine';

function montaje(sorteo: () => number) {
    const param = () => ({ value: 1, setTargetAtTime: () => undefined });
    const inicios: number[] = [];
    const ctx = {
        currentTime: 0,
        createGain: () => ({ gain: param(), connect: () => undefined }),
        createBufferSource: () => ({
            buffer: null,
            connect: () => undefined,
            start: (_t: number, desde = 0) => inicios.push(desde),
            stop: () => undefined,
        }),
        decodeAudioData: () => Promise.resolve({ duration: 100 }),
    };
    const engine = { ctx, musicIn: { gain: param() }, buses: { music: {} } } as unknown as AudioEngine;
    const player = new ContextMusicPlayer(engine, async () => new Response(new ArrayBuffer(8)), sorteo);
    const pon = async (id: Parameters<ContextMusicPlayer['update']>[0]) => {
        player.update(id, false);
        await new Promise((r) => setTimeout(r, 0));
        return player.activeTrack;
    };
    return { ctx, inicios, pon };
}

describe('ESTUDIO-01: Cerro Ancón', () => {
    it('las dos canciones existen y las dos pueden salir', async () => {
        for (const t of ANCON_TRACKS)
            expect(statSync(`assets/audio/music/region/${t.slice('region:'.length)}.ogg`).isFile()).toBe(true);
        expect(await montaje(() => 0).pon('region:ancon')).toBe('region:ancon');
        expect(await montaje(() => 0.99).pon('region:ancon')).toBe('region:ancon_danza');
    });

    it('tras una pelea sigue la misma donde iba, y tras una ausencia larga se sortea otra vez', async () => {
        let azar = 0.99;
        const m = montaje(() => azar);
        await m.pon('region:ancon');
        azar = 0;
        m.ctx.currentTime = 300; // un rato largo en la zona
        expect(await m.pon('region:ancon')).toBe('region:ancon_danza');
        await m.pon('field_fight');
        m.ctx.currentTime = 320;
        expect(await m.pon('region:ancon')).toBe('region:ancon_danza');
        expect(m.inicios).toEqual([0, 0, 0]); // 300 s en un bucle de 100 s
        await m.pon('town');
        m.ctx.currentTime = 320 + RESUME_SECONDS + 1;
        expect(await m.pon('region:ancon')).toBe('region:ancon');
    });
});

describe('ESTUDIO-01: isla de Navidad', () => {
    it('pueden salir las dos canciones', async () => {
        expect(NAVIDAD_TRACKS).toHaveLength(2);
        for (const f of ['nochebuena_en_el_portal', 'paseo_navidad'])
            expect(statSync(`assets/audio/music/navidad/${f}.ogg`).isFile()).toBe(true);
        expect(await montaje(() => 0).pon('navidad')).toBe('navidad');
        expect(await montaje(() => 0.99).pon('navidad')).toBe('navidad:paseo');
    });

    it('una pelea, aunque sea larga, no cambia la canción; volver a la isla mucho después sortea otra vez', async () => {
        let azar = 0.99;
        const m = montaje(() => azar);
        await m.pon('navidad');
        azar = 0;
        m.ctx.currentTime = 30;
        expect(await m.pon('navidad_fight')).toBe('navidad_fight');
        m.ctx.currentTime = 30 + RESUME_SECONDS * 2;
        await m.pon('navidad_fight');
        expect(await m.pon('navidad')).toBe('navidad:paseo');
        await m.pon('town');
        m.ctx.currentTime += RESUME_SECONDS + 1;
        expect(await m.pon('navidad')).toBe('navidad');
    });
});

describe('ESTUDIO-01: portada', () => {
    it('pueden salir las dos, no cambia mientras se está en ella y se sortea al volver', async () => {
        let azar = 0;
        const m = montaje(() => azar);
        expect(await m.pon('title')).toBe('title');
        azar = 0.99;
        expect(await m.pon('title')).toBe('title');
        await m.pon('town');
        expect(await m.pon('title')).toBe('title:tambores');
    });
});
