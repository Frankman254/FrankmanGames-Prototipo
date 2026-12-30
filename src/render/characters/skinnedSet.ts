/**
 * CDX-PJ-02: ajuar a medida con piel. Cada héroe tiene su archivo
 * `assets/models/sets/<set>/<héroe>.glb` (los `*-piezas.glb` de Codex): las piezas van pesadas al
 * mismo esqueleto del héroe más unos controles `de_*` (cintas, falda, paneles, bastón). Aquí se
 * copia el archivo, los huesos del héroe pasan a mover la piel de las piezas y los controles se
 * mueven con la cuenta de `setCordsMath.ts`.
 */
import '@babylonjs/loaders/glTF';
import {
    Matrix,
    Quaternion,
    TransformNode,
    Vector3,
    type AbstractMesh,
    type AssetContainer,
    type InstantiatedEntries,
    type Node,
    type Scene,
} from '@babylonjs/core';
import { loadModelContainer } from '../modelContainer';
import {
    PANELS,
    cordLevels,
    cordRotationsAt,
    dampLevels,
    panelForwardAt,
    panelOffset,
    panelScaleAt,
    type CordClip,
    type CordLevels,
} from './setCordsMath';

const FILES: Record<string, string> = import.meta.glob('/assets/models/sets/*/*.glb', {
    query: '?url',
    import: 'default',
    eager: true,
});

/** Conjuntos con piezas a medida con piel (prefijo del id de objeto = id del conjunto, salvo los de `LOOSE_PIECES`). */
export const SKINNED_SETS = ['diablica_espeja', 'iguanera', 'istmo', 'compas'] as const;

const BACK_COVERS = /^Capa$|^Identidad_arco_(carcaj|correa|enganche|sujecion)$/;

/**
 * Piezas sueltas de varios conjuntos que Codex ajustó en un mismo archivo, `sets/istmo/` (CDX-ICO-12),
 * y lo que cada una tapa del héroe. El resto de esos conjuntos sigue con su modelo de `equipo.glb`.
 */
export const ISTMO_PIECES: Readonly<Record<string, RegExp | null>> = {
    tulivieja_veil: null,
    tulivieja_robe: /^(Ropa|Ropa2|Mangas|Cinto_1|Cinto_2)$|^Identidad_/,
    bi_perla_coiba_head: null,
    bi_perla_coiba_back: BACK_COVERS,
    tri_tambor_azuero_back: BACK_COVERS,
};

const COMPAS_VARIANTS = ['tri_compas_aire_hielo_rayo', 'tri_compas_tierra_aire_rayo', 'tri_compas_tierra_fuego_agua'];

/** Sombrero, casaca y mochila de las tres variantes del Compás, en `sets/compas/`. Guantes y botas, sin modelo. */
export const COMPAS_PIECES: Readonly<Record<string, RegExp | null>> = Object.fromEntries(
    COMPAS_VARIANTS.flatMap((v) => [
        [`${v}_head`, null],
        [`${v}_chest`, /^(Ropa|Mangas|Cinto_1|Cinto_2)$|^Identidad_/],
        [`${v}_back`, BACK_COVERS],
    ]),
);

/** Archivos con piezas elegidas por id exacto. */
const LOOSE_PIECES: Readonly<Record<string, Readonly<Record<string, RegExp | null>>>> = {
    istmo: ISTMO_PIECES,
    compas: COMPAS_PIECES,
};

/** ¿Ese objeto se busca en el archivo de ese conjunto? */
export function inSkinnedSet(setId: string, itemId: string): boolean {
    const loose = LOOSE_PIECES[setId];
    return loose ? itemId in loose : itemId.startsWith(`${setId}_`);
}

/** ¿Esa pieza suelta tapa esa parte del héroe? */
export function coversPart(itemId: string, part: string): boolean {
    return Object.values(LOOSE_PIECES).some((pieces) => pieces[itemId]?.test(part));
}

/** Tocados sin capucha que también piden el pelo aplastado: con el normal, asoma por la copa. */
export const FLAT_HAIR_HEADS: ReadonlySet<string> = new Set([
    'bi_perla_coiba_head',
    ...COMPAS_VARIANTS.map((v) => `${v}_head`),
]);

/** Ruta del archivo del conjunto para ese héroe, si existe. */
export function skinnedSetUrl(setId: string, heroKey: string): string | undefined {
    return FILES[`/assets/models/sets/${setId}/${heroKey}.glb`];
}

/** Id del objeto de un nodo de pieza: `obj_<id>` u `obj_<id>__<parte>`. */
export function pieceItemId(nodeName: string): string | null {
    const n = nodeName.slice(nodeName.lastIndexOf(':') + 1);
    if (!n.startsWith('obj_')) return null;
    return n.slice(4).replace(/__.*$/, '').replace(/_primitive\d+$/, '').replace(/\.\d+$/, '');
}

/** Copia de la pieza hecha para la mano izquierda (dos bastones iguales, CDX-PJ-05). */
export function isLeftPiece(nodeName: string): boolean {
    return /__izq(_primitive\d+)?(\.\d+)?$/.test(nodeName);
}

/** Ropa del héroe que tapa cada hueco del ajuar con piel. */
export const SKINNED_DROPS: Readonly<Record<string, readonly string[]>> = {
    chest: ['Ropa'],
    hands: ['Mangas', 'Brazal'],
    feet: ['Ropa2', 'Botas'],
    waist: ['Cinto_1', 'Cinto_2'],
};

const loading = new Map<string, WeakMap<Scene, Promise<AssetContainer | null>>>();

function setFile(scene: Scene, url: string): Promise<AssetContainer | null> {
    let perScene = loading.get(url);
    if (!perScene) loading.set(url, (perScene = new WeakMap()));
    let p = perScene.get(scene);
    if (!p) {
        p = loadModelContainer(url, scene).catch((err: unknown) => {
            console.warn('[equipo] no se pudo cargar el ajuar', url, err);
            return null;
        });
        perScene.set(scene, p);
    }
    return p;
}

const bare = (n: string): string => n.slice(n.lastIndexOf(':') + 1);

/** Copia montada en un héroe: mallas puestas y controles que mover. */
export class SkinnedSet {
    private readonly cords = new Map<string, { node: TransformNode; rest: Quaternion; restScale: Vector3; restPos: Vector3 }>();
    /** Para cada panel delantero, de su adelanto en el glTF al marco de su padre (medido en reposo). */
    private readonly panelBasis = new Map<string, Matrix>();
    private hipsRest: Matrix | null = null;
    private hipsRestHead = 0;
    /** Objeto que este ajuar pinta en la mano izquierda. */
    leftItem: string | null = null;
    private levels: CordLevels = cordLevels(null);

    private constructor(
        private readonly inst: InstantiatedEntries,
        readonly meshes: AbstractMesh[],
        readonly items: ReadonlySet<string>,
        private readonly heroJoints: ReadonlyMap<string, Node>,
        private readonly gltfRoot: TransformNode,
    ) {}

    /**
     * Monta en el héroe las piezas de `wanted` que tenga el archivo. `parent` es el nodo que lleva
     * el glTF del héroe y `heroJoints` sus huesos por nombre. Con el esqueleto del héroe en reposo.
     */
    static async mount(
        scene: Scene,
        url: string,
        prefix: string,
        wanted: ReadonlySet<string>,
        parent: TransformNode,
        heroJoints: ReadonlyMap<string, Node>,
        gltfRoot: TransformNode,
        held: { R: string | null; L: string | null } = { R: null, L: null },
    ): Promise<SkinnedSet | null> {
        // La cadera en reposo se mide antes de esperar al archivo: luego la animación ya la movió.
        const hips = heroJoints.get('hips') as TransformNode | undefined;
        const hipsRest = hips
            ? hips.computeWorldMatrix(true).multiply(gltfRoot.computeWorldMatrix(true).clone().invert()).clone()
            : null;
        const c = await setFile(scene, url);
        if (!c) return null;
        const inst = c.instantiateModelsToScene((n) => `${prefix}:${n}`, false, { doNotInstantiate: true });
        for (const g of inst.animationGroups) g.dispose();
        const meshes: AbstractMesh[] = [];
        const items = new Set<string>();
        let leftItem: string | null = null;
        for (const r of inst.rootNodes) {
            r.parent = parent;
            for (const m of r.getChildMeshes(false)) {
                const id = pieceItemId(m.name);
                // Lo de mano va en la que lo lleva: la copia `__izq` solo si está en la izquierda.
                const left = isLeftPiece(m.name);
                const inHand = left || /_staff$/.test(id ?? '') ? id === (left ? held.L : held.R) : true;
                if (id && wanted.has(id) && inHand) {
                    if (left) leftItem = id;
                    meshes.push(m);
                    items.add(id);
                    m.isPickable = false;
                } else m.dispose(false, false);
            }
        }
        if (items.size === 0) {
            for (const s of inst.skeletons) s.dispose();
            for (const r of inst.rootNodes) r.dispose(false, false);
            return null;
        }
        // La piel de las piezas sigue a los huesos del héroe; los controles `de_*` quedan propios.
        for (const sk of inst.skeletons)
            for (const bone of sk.bones) {
                const own = bone.getTransformNode();
                const hero = own ? heroJoints.get(bare(own.name)) : undefined;
                if (hero instanceof TransformNode) bone.linkTransformNode(hero);
            }
        const set = new SkinnedSet(inst, meshes, items, heroJoints, gltfRoot);
        set.leftItem = leftItem;
        set.measureRest(hipsRest);
        return set;
    }

    private rootInv(): Matrix {
        return this.gltfRoot.computeWorldMatrix(true).clone().invert();
    }

    private relRoot(n: TransformNode, rootInv: Matrix): Matrix {
        return n.computeWorldMatrix(true).multiply(rootInv);
    }

    private measureRest(hipsRest: Matrix | null): void {
        if (hipsRest) {
            this.hipsRest = hipsRest;
            this.hipsRestHead = hipsRest.getTranslation().y;
        }
        const rootInv = this.rootInv();
        for (const sk of this.inst.skeletons)
            for (const bone of sk.bones) {
                const n = bone.getTransformNode();
                if (!n || !bare(n.name).startsWith('de_')) continue;
                n.rotationQuaternion ??= Quaternion.FromEulerVector(n.rotation);
                this.cords.set(bare(n.name), {
                    node: n,
                    rest: n.rotationQuaternion.clone(),
                    restScale: n.scaling.clone(),
                    restPos: n.position.clone(),
                });
            }
        // El marco de reposo del padre de cada panel, en el glTF y con la escala del esqueleto.
        // El padre se mide con los huesos del héroe (los nodos propios no se mueven).
        for (const name of ['delanteraL', 'delanteraR']) {
            const parentBone = this.inst.skeletons[0]?.bones.find((b) => bare(b.getTransformNode()?.name ?? '') === `de_alza_${name}_1`)?.getParent();
            const pNode = parentBone?.getTransformNode();
            if (!pNode) continue;
            const m = this.boneRestRel(bare(pNode.name), rootInv);
            if (m) this.panelBasis.set(name, m.clone().invert());
        }
    }

    /** Reposo de un hueso (del héroe o control propio, encadenado al héroe) respecto del glTF. */
    private boneRestRel(name: string, rootInv: Matrix): Matrix | null {
        if (name === 'hips' && this.hipsRest) return this.hipsRest.clone();
        const hero = this.heroJoints.get(name) as TransformNode | undefined;
        if (hero) return this.relRoot(hero, rootInv).clone();
        const own = this.cords.get(name)?.node;
        const parent = own?.parent as TransformNode | null | undefined;
        if (!own || !parent) return null;
        const up = this.boneRestRel(bare(parent.name), rootInv);
        if (!up) return null;
        return own.computeWorldMatrix(true).multiply(parent.computeWorldMatrix(true).clone().invert()).multiply(up);
    }

    /** Mueve los controles para el clip y la fase (0…1); la intensidad pasa de un clip a otro sin saltos. */
    update(clip: CordClip | null, phase: number, dt: number): void {
        this.levels = dampLevels(this.levels, cordLevels(clip), dt);
        const lv = this.levels;
        for (const c of this.cords.values()) {
            c.node.rotationQuaternion!.copyFrom(c.rest);
            c.node.scaling.copyFrom(c.restScale);
            c.node.position.copyFrom(c.restPos);
        }
        for (const [name, q] of cordRotationsAt(lv.travel, phase)) {
            const c = this.cords.get(name);
            if (c) c.node.rotationQuaternion!.copyFrom(c.rest.multiply(new Quaternion(q[0], q[1], q[2], q[3])));
        }
        const flare = this.cords.get('de_falda_1');
        if (flare) flare.node.scaling.multiplyInPlace(new Vector3(...lv.flare));
        PANELS.forEach((name, k) => {
            const c = this.cords.get(`de_alza_${name}_1`);
            if (!c) return;
            c.node.scaling.multiplyInPlace(new Vector3(...panelScaleAt(lv.lift, phase, k)));
            const basis = this.panelBasis.get(name);
            if (k > 1 || !basis || lv.run < 0.01) return;
            const forward = panelForwardAt(lv.run, this.kneeRise(k === 0 ? 'shinL' : 'shinR'));
            if (forward <= 0) return;
            c.node.position.addInPlace(Vector3.TransformNormal(new Vector3(...panelOffset(k, forward)), basis));
        });
    }

    /** Altura de la rodilla sobre la cadera en reposo, con la cadera sin su movimiento. */
    private kneeRise(shin: string): number {
        const knee = this.heroJoints.get(shin) as TransformNode | undefined;
        const hips = this.heroJoints.get('hips') as TransformNode | undefined;
        if (!knee || !hips || !this.hipsRest) return -1;
        const rootInv = this.rootInv();
        const undo = this.relRoot(hips, rootInv).clone().invert().multiply(this.hipsRest);
        const p = Vector3.TransformCoordinates(Vector3.TransformCoordinates(knee.getAbsolutePosition(), rootInv), undo);
        return p.y - this.hipsRestHead;
    }

    dispose(): void {
        for (const m of this.meshes) if (!m.isDisposed()) m.dispose(false, false);
        for (const s of this.inst.skeletons) s.dispose();
        for (const r of this.inst.rootNodes) r.dispose(false, false);
    }
}
