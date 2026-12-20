import { MeshBuilder, NullEngine, Scene } from '@babylonjs/core';
import { describe, expect, it } from 'vitest';
import { rebuildOnContextRestore } from '../../src/render/contextRestore';

describe('REB-14: la tarjeta gráfica se reinicia', () => {
    it('rehace las mallas de origen de instancias que están fuera de la escena', () => {
        const engine = new NullEngine();
        const scene = new Scene(engine);
        const inside = MeshBuilder.CreateBox('dentro', {}, scene);
        const outside = MeshBuilder.CreateBox('fuera', {}, scene);
        inside.createInstance('copia-dentro');
        outside.createInstance('copia-fuera');
        outside.createInstance('otra-copia-fuera');
        // Como un modelo instanciado desde su contenedor: el origen no está en la escena.
        scene.removeMesh(outside);
        const rebuilt: string[] = [];
        for (const m of [inside, outside]) m.onRebuildObservable.add(() => rebuilt.push(m.name));
        rebuildOnContextRestore(scene);
        engine.onContextRestoredObservable.notifyObservers(engine);
        // Una vez cada una; las de la escena ya las rehace Babylon.
        expect(rebuilt).toEqual(['fuera']);
    });

    it('vuelve a dibujar el origen que quedó activado sin dibujarse al perder el contexto', () => {
        const engine = new NullEngine();
        const scene = new Scene(engine);
        const source = MeshBuilder.CreateBox('fuera', {}, scene);
        source.createInstance('copia');
        scene.removeMesh(source);
        source._internalAbstractMeshDataInfo._isActive = true;
        rebuildOnContextRestore(scene);
        engine.onContextRestoredObservable.notifyObservers(engine);
        expect(source._internalAbstractMeshDataInfo._isActive).toBe(false);
    });
});
