// CDX-ANIM-OFI-01: pico, hacha, hoz y caña que el héroe toma mientras trabaja. Un solo archivo con
// un nodo `herr_<id>` por herramienta y el origen en el punto de agarre. Se carga al primer uso.
import '@babylonjs/loaders/glTF';
import {
    Matrix,
    Quaternion,
    Vector3,
    VertexBuffer,
    type AssetContainer,
    type Scene,
    type TransformNode,
} from '@babylonjs/core';
import { loadModelContainer } from '../modelContainer';
import type { WorkTool } from './workAnim';

const URLS: Record<string, string> = import.meta.glob('/assets/models/herramientas_oficio.glb', {
    query: '?url',
    import: 'default',
    eager: true,
});
const URL = URLS['/assets/models/herramientas_oficio.glb'];

const loading = new WeakMap<Scene, Promise<AssetContainer | null>>();

function toolFile(scene: Scene): Promise<AssetContainer | null> {
    if (!URL) return Promise.resolve(null);
    let p = loading.get(scene);
    if (!p) {
        p = loadModelContainer(URL, scene).catch((err: unknown) => {
            console.warn('[oficios] no se pudieron cargar las herramientas', err);
            return null;
        });
        loading.set(scene, p);
    }
    return p;
}

/** Copia de la herramienta colgada de la mano, apagada. Null si no hay modelo. */
export async function mountWorkTool(
    scene: Scene,
    tool: WorkTool,
    hand: TransformNode,
    prefix: string,
    hold: Matrix,
): Promise<TransformNode | null> {
    const c = await toolFile(scene);
    const src = c?.transformNodes.find((n) => n.name === tool);
    if (!src || hand.isDisposed()) return null;
    // `:obj_`: comparte material con el archivo, y así el personaje la suelta sin borrarlo.
    const copy = src.clone(`${prefix}:obj_${tool}`, hand, false);
    if (!copy) return null;
    for (const m of copy.getChildMeshes(false)) {
        m.name = `${prefix}:obj_${tool}`;
        m.isPickable = false;
    }
    copy.rotationQuaternion ??= new Quaternion();
    hold.decompose(copy.scaling, copy.rotationQuaternion, copy.position);
    copy.setEnabled(false);
    return copy;
}

const tips = new WeakMap<TransformNode, Vector3>();

/** Vértice más lejano del agarre, en el espacio de la herramienta: la puntera de la caña. */
export function toolTip(tool: TransformNode): Vector3 {
    const known = tips.get(tool);
    if (known) return known;
    const inv = Matrix.Invert(tool.computeWorldMatrix(true));
    let best = Vector3.Zero();
    for (const m of tool.getChildMeshes(false)) {
        const pos = m.getVerticesData(VertexBuffer.PositionKind) ?? [];
        const rel = m.computeWorldMatrix(true).multiply(inv);
        for (let i = 0; i + 2 < pos.length; i += 3) {
            const v = Vector3.TransformCoordinates(new Vector3(pos[i], pos[i + 1], pos[i + 2]), rel);
            // Solo hacia arriba del mango: el aparejo cuelga y no es la punta.
            if (v.y > best.y) best = v;
        }
    }
    tips.set(tool, best);
    return best;
}
