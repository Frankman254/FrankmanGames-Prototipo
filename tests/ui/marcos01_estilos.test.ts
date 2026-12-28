// MARCOS-01 (creador, 2026-12-27): estilos de marco para toda la interfaz y marcos de aviso a elegir.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
    BANNER_FRAMES,
    DEV_VISUAL_DEFAULTS,
    RELIEF_FRAMES,
    UI_FRAMES,
    bannerFrameOf,
    isRelief,
    normalizeDevVisual,
} from '../../src/render/devVisual';
import { cloudArt, curlPath } from '../../src/ui/menus/bannerArt';
import { parseChatDef } from '../../src/ui/chatLog';
import { systemIcon, type SystemIconId } from '../../src/ui/menus/systemIcons';
import chatJson from '../../data/ui/chat.json';

const decor = readFileSync('src/ui/styles/decor.css', 'utf8');
const rotulos = readFileSync('src/ui/styles/rotulos.css', 'utf8');

describe('MARCOS-01', () => {
    it('cada estilo de la lista está dibujado en decor.css', () => {
        for (const f of UI_FRAMES) expect(decor, f).toContain(`:root[data-decor='${f}'] {`);
    });

    it('cada marco de aviso tiene su dibujo (la placa es la de base)', () => {
        for (const f of BANNER_FRAMES)
            if (f !== 'interfaz' && f !== 'placa')
                expect(isRelief(f) ? decor : rotulos, f).toContain(`[data-frame='${f}']`);
    });

    it('con «El de la interfaz» el aviso va con el estilo; elegido aparte, manda el elegido', () => {
        for (const uiFrame of UI_FRAMES) {
            expect(BANNER_FRAMES).toContain(bannerFrameOf({ uiFrame, bannerFrame: 'interfaz' }));
            expect(bannerFrameOf({ uiFrame, bannerFrame: 'cinta' })).toBe('cinta');
        }
    });

    it('un valor guardado que ya no existe vuelve al de partida', () => {
        const v = normalizeDevVisual({ uiFrame: 'xx', bannerFrame: 'placa' });
        expect(v.uiFrame).toBe(DEV_VISUAL_DEFAULTS.uiFrame);
        expect(v.bannerFrame).toBe('placa');
    });

    it('la voluta se enrolla hacia el centro y el dibujo no lleva números rotos', () => {
        const pts = curlPath(50, 50, 20, 2, 1, 0)
            .slice(1)
            .split('L')
            .map((p) => p.split(' ').map(Number) as [number, number]);
        const r = (p: [number, number]): number => Math.hypot(p[0] - 50, p[1] - 50);
        expect(r(pts[0]!)).toBeCloseTo(20, 0);
        expect(r(pts.at(-1)!)).toBeLessThan(4);
        expect(cloudArt()).not.toMatch(/NaN|undefined/);
    });

    it('cada canal del chat tiene su dibujo', () => {
        for (const c of parseChatDef(chatJson).channels)
            expect(systemIcon((c.id === 'quests' ? 'journal' : `chat_${c.id}`) as SystemIconId)).not.toContain(
                'undefined',
            );
    });

    it('MARCOS-02: cada marco con relieve trae sus cuatro piezas y va igual en interfaz y avisos', () => {
        for (const f of RELIEF_FRAMES) {
            for (const p of ['marco', 'copete', 'ala_i', 'ala_d']) {
                expect(existsSync(`assets/art/marcos/${f}_${p}.webp`), `${f}_${p}`).toBe(true);
                expect(decor).toContain(`assets/art/marcos/${f}_${p}.webp`);
            }
            expect(bannerFrameOf({ uiFrame: f, bannerFrame: 'interfaz' })).toBe(f);
            expect(isRelief(f)).toBe(true);
        }
        expect(isRelief('nubes')).toBe(false);
    });

    it('MARCOS-03: el marco adornado solo va en ventanas, conversación y barra de hechizos', () => {
        const css = decor.replace(/\/\*[\s\S]*?\*\//g, '');
        const framed = [...css.matchAll(/([^{}]+)\{[^{}]*border-image:[^{}]*\}/g)].map((m) => m[1]!).join();
        for (const c of ['.panel', '.dialogue', '.hud-actionbar']) expect(framed, c).toContain(c);
        for (const c of ['tooltip', 'minimap', 'chat', 'quest-tracker', 'equip-hint', 'hud-section', 'aim-card'])
            expect(framed, c).not.toContain(c);
    });
});
