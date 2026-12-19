// Halo dorado común de lo que se puede usar en el mundo: puertas, escaleras, cofres, talleres,
// puntos de recolección (UI-HALO-01). Sustituye al contorno rígido y a los aros del suelo: un
// brillo dorado en los bordes de la silueta (fresnel) que late despacio.
//
// Se hace en el material, no con HighlightLayer: esa capa necesita el stencil de la escena y,
// con el pase de pintura delante, rellenaba los objetos enteros de amarillo. Cada material
// de una malla usable se copia una vez con el brillo; al apagar el halo vuelve el original.
// Todas llevan además un contorno dorado fino que late con el brillo; los materiales que no son
// StandardMaterial (GLB con PBR) sólo el contorno.
import {
    Color3,
    FresnelParameters,
    StandardMaterial,
    type AbstractMesh,
    type Material,
    type Scene,
    type TransformNode,
} from '@babylonjs/core';

const GOLD = new Color3(1, 0.74, 0.22);
/** Latido del halo: periodo en segundos e intensidad mínima y máxima del borde. */
const PULSE_SECONDS = 2.4;
const PULSE_MIN = 0.55;
const PULSE_MAX = 1.15;
/** Contorno dorado que acompaña al brillo, en metros: late entre estos dos anchos. */
const OUTLINE_MIN = 0.012;
const OUTLINE_MAX = 0.03;

interface SceneHalo {
    fresnel: FresnelParameters;
    clones: Map<Material, StandardMaterial>;
    /** Mallas con halo: llevan además un contorno dorado que late con el brillo. */
    meshes: Set<AbstractMesh>;
}

const scenes = new WeakMap<Scene, SceneHalo>();
/** Material con halo → material original. */
const originals = new WeakMap<Material, Material>();
/** Estado pedido por malla: se vuelve a aplicar en el fotograma siguiente por si cambia el material. */
const wanted = new WeakMap<AbstractMesh, boolean>();

function sceneHalo(scene: Scene): SceneHalo {
    let h = scenes.get(scene);
    if (h) return h;
    const fresnel = new FresnelParameters({
        leftColor: GOLD.scale(PULSE_MIN),
        rightColor: Color3.Black(),
        bias: 0.2,
        power: 1.4,
    });
    const meshes = new Set<AbstractMesh>();
    h = { fresnel, clones: new Map(), meshes };
    let t = 0;
    scene.onBeforeRenderObservable.add(() => {
        t += scene.getEngine().getDeltaTime() / 1000;
        const k = 0.5 - 0.5 * Math.cos((t / PULSE_SECONDS) * Math.PI * 2);
        GOLD.scaleToRef(PULSE_MIN + (PULSE_MAX - PULSE_MIN) * k, fresnel.leftColor);
        const w = OUTLINE_MIN + (OUTLINE_MAX - OUTLINE_MIN) * k;
        for (const m of meshes) m.outlineWidth = w;
    });
    scenes.set(scene, h);
    return h;
}

function haloMaterial(h: SceneHalo, mat: StandardMaterial): StandardMaterial {
    let c = h.clones.get(mat);
    if (!c) {
        c = mat.clone(`${mat.name}:halo`);
        c.unfreeze();
        c.emissiveFresnelParameters = h.fresnel;
        h.clones.set(mat, c);
        originals.set(c, mat);
        mat.onDisposeObservable.addOnce(() => {
            h.clones.delete(mat);
            c!.dispose();
        });
    }
    return c;
}

function apply(mesh: AbstractMesh, on: boolean): void {
    const h = sceneHalo(mesh.getScene());
    const mat = mesh.material;
    const original = mat ? originals.get(mat) : undefined;
    if (!on) {
        if (original) mesh.material = original;
        mesh.renderOutline = false;
        h.meshes.delete(mesh);
        return;
    }
    if (!h.meshes.has(mesh)) {
        h.meshes.add(mesh);
        mesh.onDisposeObservable.addOnce(() => h.meshes.delete(mesh));
    }
    mesh.renderOutline = true;
    mesh.outlineColor = GOLD;
    if (mat instanceof StandardMaterial && !original) mesh.material = haloMaterial(h, mat);
}

/**
 * Borra `root` con sus mallas, materiales y texturas, y también los materiales originales que el
 * halo sustituyó por su copia: `dispose(false, true)` solo ve la copia y dejaba el original (y su
 * textura) huérfano en la escena, uno por pieza con halo cada vez que se borraba un piso de mazmorra.
 * Un original que aún use una malla de fuera de `root` se queda.
 */
export function disposeWithHalo(root: TransformNode): void {
    const scene = root.getScene();
    const owned = new Set<Material>();
    for (const m of root.getChildMeshes(false)) {
        const o = m.material ? originals.get(m.material) : undefined;
        if (o) owned.add(o);
    }
    root.dispose(false, true);
    if (owned.size === 0) return;
    const inUse = new Set<Material>();
    for (const m of scene.meshes) {
        if (!m.material) continue;
        inUse.add(m.material);
        const o = originals.get(m.material);
        if (o) inUse.add(o);
    }
    for (const o of owned) if (!inUse.has(o)) o.dispose(false, true);
}

/** Marca una malla como usable: lleva el halo dorado. */
export function goldOutline(mesh: AbstractMesh): void {
    setHalo(mesh, true);
}

/** Enciende o apaga el halo de una malla (p. ej., un punto de recolección agotado). */
export function setHalo(mesh: AbstractMesh, on: boolean): void {
    const first = !wanted.has(mesh);
    wanted.set(mesh, on);
    apply(mesh, on);
    // Quien la crea suele ponerle el material después: se repasa una vez en el próximo fotograma.
    if (first)
        mesh.getScene().onBeforeRenderObservable.addOnce(() => {
            if (!mesh.isDisposed()) apply(mesh, wanted.get(mesh) ?? false);
        });
}

