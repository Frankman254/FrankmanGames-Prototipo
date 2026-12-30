// Armas y escudos en la mano según lo equipado (F17). Los modelos son de Codex, en
// `assets/models/equipo.glb`: un nodo `obj_<itemId>` por objeto, con el origen en el punto de
// agarre (contrato en docs/REPARTO_CODEX.md). El archivo se carga una vez; cada personaje
// clona solo lo que lleva. Si un objeto aún no tiene modelo, el personaje usa la pieza
// genérica de su tipo que trae su propio GLB.
import '@babylonjs/loaders/glTF';
import {
    Matrix as BMatrix,
    Quaternion,
    Vector3,
    type AbstractMesh,
    type AssetContainer,
    type Matrix,
    type Node,
    type Scene,
    type TransformNode,
} from '@babylonjs/core';
import { loadModelContainer } from '../modelContainer';

const FILES: Record<string, string> = import.meta.glob('/assets/models/equipo.glb', {
    query: '?url',
    import: 'default',
    eager: true,
});
const GEAR_URL = FILES['/assets/models/equipo.glb'];

const OWN_FILES: Record<string, string> = import.meta.glob('/assets/models/armas/*.glb', {
    query: '?url',
    import: 'default',
    eager: true,
});
/** Armas rehechas con archivo propio: mandan sobre la de `equipo.glb`. */
export const OWN_GEAR: Readonly<Record<string, string | undefined>> = {
    tulivieja_staff: OWN_FILES['/assets/models/armas/baston-quebrada.glb'],
};

/** Mano de cada hueco, con los nombres de hueso del esqueleto común (`scripts/blender/fg_rig.py`). */
export const HAND_JOINT = { weapon: 'handR', offhand: 'handL' } as const;
export type HeldSlot = keyof typeof HAND_JOINT;

/** Hueso donde va cada hueco: el arco se sujeta con la izquierda y la derecha tensa la cuerda. */
export function heldJoint(slot: HeldSlot, weapon: string): string {
    return slot === 'weapon' && weapon === 'bow' ? HAND_JOINT.offhand : HAND_JOINT[slot];
}

/** Piezas que trae el GLB del personaje y que lo equipado sustituye (las del diseño o las genéricas). */
export const DESIGN_PARTS: Readonly<Record<HeldSlot, readonly string[]>> = {
    weapon: ['Lanza', 'Arma_espada', 'Arma_baston', 'Arma_arco'],
    offhand: ['Escudo'],
};

/** Piezas del diseño que tapa lo puesto en la cabeza o la espalda; el pelo, solo si lo tapa entero. */
export const WORN_PARTS = { head: ['Capucha', 'Yelmo', 'Banda'], back: ['Capa'] } as const;
export const HAIR_PARTS = ['Pelo', 'Pelo_corto', 'Pelo_largo', 'Pelo_short', 'Pelo_long', 'Pelo_bun'] as const;

/** Nombre del nodo del modelo de un objeto. */
export const gearNodeName = (itemId: string): string => `obj_${itemId}`;

// Una carga por escena: una copia de una malla de otra escena no se dibuja (la vista 3D de la
// mochila tiene su propia escena).
const loading = new WeakMap<Scene, Map<string, Promise<AssetContainer | null>>>();

function gearFile(scene: Scene, itemId: string): Promise<AssetContainer | null> {
    const url = OWN_GEAR[itemId] ?? GEAR_URL;
    if (!url) return Promise.resolve(null);
    let files = loading.get(scene);
    if (!files) loading.set(scene, (files = new Map()));
    let p = files.get(url);
    if (!p) {
        p = loadModelContainer(url, scene).catch((err: unknown) => {
            console.warn('[equipo] no se pudo cargar', url, err);
            return null;
        });
        files.set(url, p);
    }
    return p;
}

/** Busca el modelo de un objeto en el archivo cargado. */
function findGear(c: AssetContainer, itemId: string): TransformNode | null {
    const name = gearNodeName(itemId);
    return (c.transformNodes.find((n) => n.name === name) ??
        c.meshes.find((m) => m.name === name) ??
        null) as TransformNode | null;
}

/** El empty `Grip_<arma>` de un modelo; al clonar, Babylon le antepone el nombre de la copia y un punto. */
export const isGripName = (name: string): boolean => /(^|[:.])Grip_/.test(name);

/**
 * Pone en la mano el modelo del objeto. Devuelve true si lo encontró: entonces la pieza del
 * diseño o genérica de ese hueco sobra. `gripped` es el sitio del punto de agarre marcado, para los
 * modelos que lo traen; `local`, el del origen, para los demás.
 */
export async function attachHeld(
    scene: Scene,
    itemId: string,
    hand: Node,
    prefix: string,
    local?: Matrix,
    gripped?: Matrix,
): Promise<boolean> {
    const c = await gearFile(scene, itemId);
    const src = c ? findGear(c, itemId) : null;
    if (!src) return false;
    const copy = src.clone(`${prefix}:${src.name}`, hand as TransformNode, false);
    if (!copy) return false;
    if (local) {
        // AGARRE-ARMAS-01: si el modelo marca el centro del agarre, es ese punto (no el origen) el que va a la mano.
        const grip = copy.getChildTransformNodes(true).find((n) => isGripName(n.name));
        copy.rotationQuaternion ??= new Quaternion();
        (grip && gripped ? gripped : local).decompose(copy.scaling, copy.rotationQuaternion, copy.position);
        if (grip) {
            const off = Vector3.TransformNormal(grip.position.multiply(copy.scaling), BMatrix.FromQuaternionToRef(copy.rotationQuaternion, new BMatrix()));
            copy.position.subtractInPlace(off);
        }
    }
    copy.setEnabled(true);
    for (const m of copy.getChildMeshes(false)) m.isPickable = false;
    return true;
}

/** Cómo va el centro de una pieza a medida en el hueso de un modelo (`data/art/ajusteEquipo.json`). */
export interface BoneFit {
    /** Posición en el espacio del glTF del modelo, con el esqueleto en reposo. */
    at: readonly number[];
    /** Giro del hueso en ese espacio (x, y, z, w). */
    rot: readonly number[];
    /** Escala por eje de la pieza. */
    scale: readonly number[];
}

/**
 * Objetos hechos a medida (EQ-10, el ajuar de La Espeja): en `equipo.glb` el nodo `obj_<itemId>`
 * no lleva malla propia sino una hija por hueso, `obj_<itemId>@<hueso>`, en el espacio de ese hueso.
 * Cada parte se pega a su hueso del personaje con la tabla de ajuste de su GLB. Devuelve las mallas
 * puestas; vacío si el objeto no es a medida (o falta el hueso o la tabla).
 */
export async function attachFitted(
    scene: Scene,
    itemId: string,
    joints: ReadonlyMap<string, Node>,
    prefix: string,
    fit: Readonly<Record<string, BoneFit>> | undefined,
    restRel: ReadonlyMap<string, Matrix>,
): Promise<AbstractMesh[]> {
    if (!fit) return [];
    const c = await gearFile(scene, itemId);
    const src = c ? findGear(c, itemId) : null;
    if (!src) return [];
    const head = `${gearNodeName(itemId)}@`;
    const out: AbstractMesh[] = [];
    for (const part of src.getChildMeshes(true)) {
        if (!part.name.startsWith(head)) continue;
        const bone = part.name.slice(head.length).replace(/_primitive\d+$/, '');
        const joint = joints.get(bone) as TransformNode | undefined;
        const f = fit[bone];
        if (!joint || !f || !restRel.has(bone)) continue;
        const copy = part.clone(`${prefix}:${part.name}`, joint);
        if (!copy) continue;
        // Malla en el marco del hueso de La Espeja → centro `at` del hueso de este modelo, con su
        // giro y escala, expresado en el hueso (como `wornPlacements`).
        // `restRel` se toma con el esqueleto en reposo ANTES de esperar al GLB: medido aquí, el hueso
        // ya estaría animado (reposo, montura, paso) y el personaje movido, y la pieza quedaba
        // fuera de su sitio para siempre (creador 2026-11-24: «se rompen las posiciones del set»).
        const rel = restRel.get(bone);
        if (!rel) continue;
        const local = BMatrix.Compose(
            new Vector3(f.scale[0], f.scale[1], f.scale[2]),
            new Quaternion(f.rot[0], f.rot[1], f.rot[2], f.rot[3]),
            new Vector3(f.at[0], f.at[1], f.at[2]),
        ).multiply(rel.clone().invert());
        copy.rotationQuaternion ??= new Quaternion();
        local.decompose(copy.scaling, copy.rotationQuaternion, copy.position);
        copy.setEnabled(true);
        copy.isPickable = false;
        out.push(copy);
    }
    return out;
}
