// REB-06: pulsar «Jugar» antes de que cargara el personaje del título dejaba el velo de carga
// hasta su tope de 15 s. El título cierra su escena, Babylon aborta la descarga a medias y la
// promesa del modelo no termina nunca (`abort()` olvida los avisos de éxito y de error), así
// que el contador que mira el velo no volvía a 0 en toda la partida.
import { NullEngine, Scene } from '@babylonjs/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AssetCache, assetsLoading } from '../../src/render/assetCache';
import type { AssetManifest } from '../../src/data/worldSchema';

/** Descargas que no contestan hasta que la prueba lo pide. */
class SlowXhr extends EventTarget {
    static all: SlowXhr[] = [];
    static readonly DONE = 4;
    readyState = 1;
    status = 0;
    statusText = '';
    response: ArrayBuffer | null = null;
    responseText = '';
    responseURL = '';
    responseType = '';
    timeout = 0;
    aborted = false;
    constructor() {
        super();
        SlowXhr.all.push(this);
    }
    open(): void {}
    send(): void {}
    setRequestHeader(): void {}
    getResponseHeader(): null {
        return null;
    }
    abort(): void {
        this.aborted = true;
    }
    /** Contesta «no encontrado»: la carga termina, con error. */
    fail(): void {
        this.readyState = 4;
        this.status = 404;
        this.dispatchEvent(new Event('readystatechange'));
        this.dispatchEvent(new Event('loadend'));
    }
}

const manifest = {
    heroe: { kind: 'gltf', file: 'assets/heroe.glb' },
    arbol: { kind: 'gltf', file: 'assets/arbol.glb' },
} as unknown as AssetManifest;
const urls = { '/assets/heroe.glb': 'http://prueba/heroe.glb', '/assets/arbol.glb': 'http://prueba/arbol.glb' };

function site() {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    return { engine, scene, cache: new AssetCache(scene, manifest, urls) };
}
/** Deja pasar las promesas que ya pueden terminar. */
const settle = async (): Promise<void> => {
    for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0));
};

describe('REB-06: el velo no espera cargas de una escena ya cerrada', () => {
    beforeEach(() => {
        SlowXhr.all = [];
        vi.stubGlobal('XMLHttpRequest', SlowXhr);
        vi.spyOn(console, 'warn').mockImplementation(() => {});
    });
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('cerrar la escena con un modelo a medias lo descuenta', async () => {
        const base = assetsLoading();
        const title = site();
        void title.cache.instantiate('heroe').catch(() => {});
        await settle();
        expect(SlowXhr.all).toHaveLength(1);
        expect(assetsLoading()).toBe(base + 2);
        title.scene.dispose();
        title.engine.dispose();
        await settle();
        expect(SlowXhr.all[0]!.aborted).toBe(true);
        expect(assetsLoading()).toBe(base);
    });

    it('cerrar el título no descuenta lo que el mundo aún está cargando', async () => {
        const base = assetsLoading();
        const title = site();
        const world = site();
        void title.cache.instantiate('heroe').catch(() => {});
        void world.cache.instantiate('arbol').catch(() => {});
        await settle();
        expect(assetsLoading()).toBe(base + 4);
        title.scene.dispose();
        await settle();
        expect(assetsLoading()).toBe(base + 2);
        // Y lo del mundo se descuenta cuando de verdad termina.
        SlowXhr.all[1]!.fail();
        await settle();
        expect(assetsLoading()).toBe(base);
        world.scene.dispose();
        title.engine.dispose();
        world.engine.dispose();
        expect(assetsLoading()).toBe(base);
    });

    it('una carga que termina a la vez que se cierra la escena se descuenta una sola vez', async () => {
        const base = assetsLoading();
        const title = site();
        const world = site();
        void title.cache.instantiate('heroe').catch(() => {});
        void world.cache.instantiate('arbol').catch(() => {});
        await settle();
        SlowXhr.all[0]!.fail();
        title.scene.dispose();
        await settle();
        expect(assetsLoading()).toBe(base + 2);
        SlowXhr.all[1]!.fail();
        await settle();
        expect(assetsLoading()).toBe(base);
        title.engine.dispose();
        world.scene.dispose();
        world.engine.dispose();
    });
});
