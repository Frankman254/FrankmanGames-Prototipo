// PERF-01: al darle a una malla un material de profundidad propio, Babylon la apunta en el
// `meshMap` de ese material, pero `dispose()` solo la borra del material principal. Cada trozo de
// vegetación que se soltaba al cambiar de zona seguía vivo por ahí: unos 55 MB por vuelta por las
// piedras (work/claude-perf01/sonda-retenedor.json). Aquí: soltar la malla la saca de ese mapa.
import { FreeCamera, type Material, MeshBuilder, NullEngine, Scene, StandardMaterial, Vector3 } from '@babylonjs/core';
import { afterEach, describe, expect, it } from 'vitest';
import { WindPlugin } from '../../src/render/windPlugin';
import { OcclusionPlugin } from '../../src/render/occlusion';
import { bindWindDepthMaterials } from '../../src/render/windDepthMaterials';

let engines: NullEngine[] = [];
afterEach(() => {
    for (const e of engines) e.dispose();
    engines = [];
});

function setup() {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    new FreeCamera('cam', new Vector3(0, 5, -10), scene);
    const depth = scene.enableDepthRenderer(undefined, false)!;
    return { scene, depth, passId: depth.getDepthMap().renderPassId };
}

/** Materiales que todavía apuntan a la malla con ese id. */
function holders(scene: Scene, uniqueId: number): string[] {
    return scene.materials.filter((m: Material) => m.meshMap?.[uniqueId] !== undefined).map((m) => m.name);
}

describe('PERF-01: el material de profundidad no retiene mallas soltadas', () => {
    it('una malla con viento soltada deja de estar en el meshMap del material de profundidad', () => {
        const { scene, depth, passId } = setup();
        const sync = bindWindDepthMaterials(depth, scene);
        const mesh = MeshBuilder.CreateBox('hierba#1', {}, scene);
        const mat = new StandardMaterial('hierba:mat', scene);
        new WindPlugin(mat, 0.8);
        mesh.material = mat;
        sync.sync();
        const depthMat = mesh._internalAbstractMeshDataInfo._materialForRenderPass?.[passId];
        expect(depthMat !== undefined).toBe(true);
        expect(depthMat!.meshMap?.[mesh.uniqueId] === mesh).toBe(true);

        const id = mesh.uniqueId;
        mesh.dispose(false, false);
        expect(holders(scene, id)).toEqual([]);
        sync.dispose();
    });

    it('lo mismo con el material de oclusión sin viento (rocas, casas)', () => {
        const { scene, depth } = setup();
        const sync = bindWindDepthMaterials(depth, scene);
        const mesh = MeshBuilder.CreateBox('roca#1', {}, scene);
        const mat = new StandardMaterial('roca:mat', scene);
        new OcclusionPlugin(mat);
        mesh.material = mat;
        sync.sync();
        const id = mesh.uniqueId;
        expect(holders(scene, id).length).toBeGreaterThan(1);
        mesh.dispose(false, false);
        expect(holders(scene, id)).toEqual([]);
        sync.dispose();
    });

    it('cien trozos creados y soltados no dejan ninguno apuntado', () => {
        const { scene, depth } = setup();
        const sync = bindWindDepthMaterials(depth, scene);
        const mat = new StandardMaterial('hierba:mat', scene);
        new WindPlugin(mat, 0.8);
        const ids: number[] = [];
        for (let i = 0; i < 100; i++) {
            const m = MeshBuilder.CreateBox(`hierba#${i}`, {}, scene);
            m.material = mat;
            sync.sync();
            ids.push(m.uniqueId);
            m.dispose(false, false);
        }
        expect(ids.flatMap((id) => holders(scene, id))).toEqual([]);
        sync.dispose();
    });
});
