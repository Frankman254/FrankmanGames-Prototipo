// HZ-FX-01. Creador (2026-11-28): «al lanzar muchos hechizos en la mazmorra el piso queda como con
// algunas manchas, como restos de hechizos y como que no se limpia el buffer bien».
// Causa: al apagarse un emisor (`retire` → `disposeOnStop`), Babylon liberaba también la textura de
// punto suave que comparten todas las partículas; las de los demás sistemas se quedaban congeladas.
import { NullEngine, Scene, Vector3 } from '@babylonjs/core';
import { describe, expect, it } from 'vitest';
import { retire, softDot, trail } from '../../src/render/fx/particles';

// DynamicTexture pide un lienzo: basta uno mudo en Node.
if (typeof (globalThis as Record<string, unknown>).OffscreenCanvas === 'undefined') {
    (globalThis as Record<string, unknown>).OffscreenCanvas = class {
        constructor(
            public readonly width: number,
            public readonly height: number,
        ) {}
        getContext() {
            return new Proxy(
                { createRadialGradient: () => ({ addColorStop: () => {} }) },
                { get: (t, k) => (k in t ? t[k as keyof typeof t] : () => {}), set: () => true },
            );
        }
    };
}

const opts = { rate: 40, count: 0, color: [1, 1, 1] as [number, number, number], core: [1, 1, 1] as [number, number, number], radius: 0.1 };

describe('HZ-FX-01: la textura compartida de las partículas', () => {
    it('sobrevive a que un sistema que la usa se libere', () => {
        const scene = new Scene(new NullEngine());
        const a = trail(scene, 'a', new Vector3(), opts);
        const b = trail(scene, 'b', new Vector3(), opts);
        const tex = softDot(scene);
        expect(a.particleTexture).toBe(tex);
        retire(a);
        a.dispose();
        expect(tex.getInternalTexture()).not.toBeNull();
        expect(b.particleTexture).toBe(tex);
        expect(softDot(scene)).toBe(tex);
    });

    it('se libera con la escena y la siguiente escena recibe una nueva', () => {
        const engine = new NullEngine();
        const s1 = new Scene(engine);
        const tex = softDot(s1);
        s1.dispose();
        expect(tex.getInternalTexture()).toBeNull();
        const s2 = new Scene(engine);
        expect(softDot(s2)).not.toBe(tex);
    });
});
