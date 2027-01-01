// WIN-02: una malla por especie, porte y pieza para toda la vegetación a la vista.
//
// Antes había una malla por cada trozo de mapa: en Villa Raspadura, 435 mallas pequeñas que se
// dibujaban dos veces (color y profundidad), 870 de las 1.250 llamadas del fotograma. Las plantas
// se guardan igual, por trozos, pero los trozos visibles se copian juntos a un solo búfer: el
// dibujo es el mismo y la CPU prepara muchas menos piezas.
import { BoundingInfo, Matrix, Quaternion, Vector3, type Mesh, type Plane } from '@babylonjs/core';
import type { VegetationRing } from '../world/detail';
import type { ScatterInstance } from '../world/scatter';
import { shareStaticGeometry } from './sharedGeometry';

/** Holgura (m) para entrar y para salir de cuadro: la mayor evita rehacer el búfer en el borde. */
const ENTER_MARGIN = 2;
const LEAVE_MARGIN = 14;
/**
 * Los trozos a esta distancia del jugador se quedan aunque estén a su espalda: su sombra puede
 * caer dentro de cuadro. Cubre el cuadrado de sombras de `lighting.json` con su margen.
 */
export const SHADOW_REACH = 44;
const WHITE = [1, 1, 1] as const;

export interface PlantBox {
    x0: number;
    y0: number;
    z0: number;
    x1: number;
    y1: number;
    z1: number;
}

/** Plantas de una especie y un porte en un trozo de mapa. */
export interface PlantGroup extends PlantBox {
    readonly mats: Float32Array;
    readonly cols: Float32Array;
    readonly total: number;
    readonly ring: VegetationRing;
    readonly decorative: boolean;
    /** Cuántas se dibujan por distancia y densidad; 0, ninguna. */
    count: number;
    distance: number;
    near: boolean;
    inView: boolean;
}

/** ¿Toca la caja, agrandada `margin` metros, el volumen que ve la cámara? */
export function boxInFrustum(b: PlantBox, planes: readonly Plane[], margin: number): boolean {
    for (const { normal: n, d } of planes) {
        const x = n.x >= 0 ? b.x1 : b.x0;
        const y = n.y >= 0 ? b.y1 : b.y0;
        const z = n.z >= 0 ? b.z1 : b.z0;
        if (n.x * x + n.y * y + n.z * z + d < -margin) return false;
    }
    return true;
}

/** Copia seguidas las plantas visibles, de cerca a lejos. Devuelve cuántas son y cuántas dan sombra. */
export function packGroups(
    groups: readonly PlantGroup[],
    mats: Float32Array,
    cols: Float32Array,
): { count: number; near: number } {
    let count = 0;
    let near = 0;
    for (const g of groups) {
        mats.set(g.count === g.total ? g.mats : g.mats.subarray(0, g.count * 16), count * 16);
        cols.set(g.count === g.total ? g.cols : g.cols.subarray(0, g.count * 4), count * 4);
        count += g.count;
        if (g.near) near = count;
    }
    return { count, near };
}

/** Clave pseudoaleatoria y estable de una instancia (para mezclar el orden). */
export function spread(it: ScatterInstance): number {
    const h = Math.sin(it.x * 12.9898 + it.z * 78.233) * 43758.5453;
    return h - Math.floor(h);
}

/** Pone los trozos cercanos (los que dan sombra) delante y el resto de cerca a lejos. */
function byDistance(a: PlantGroup, b: PlantGroup): number {
    return Number(b.near) - Number(a.near) || a.distance - b.distance;
}

/** Todas las plantas de una especie y un porte; una malla por pieza (tronco, copa…). */
export class PlantStand {
    readonly groups: PlantGroup[] = [];
    readonly parts: Array<{ mesh: Mesh; castShadow: boolean }>;
    private dirty = false;
    drawn = 0;
    private near = 0;
    private capacity = 0;
    private mats = new Float32Array(0);
    private cols = new Float32Array(0);
    private readonly reach: number;
    private readonly low: number;
    private readonly high: number;
    private readonly picked: PlantGroup[] = [];

    constructor(
        bases: ReadonlyArray<{ mesh: Mesh; castShadow: boolean }>,
        private readonly leaveMargin = LEAVE_MARGIN,
    ) {
        let reach = 0;
        let low = Infinity;
        let high = -Infinity;
        for (const { mesh } of bases) {
            const { minimum: a, maximum: b } = mesh.getBoundingInfo().boundingBox;
            reach = Math.max(
                reach,
                Math.hypot(Math.max(Math.abs(a.x), Math.abs(b.x)), Math.max(Math.abs(a.z), Math.abs(b.z))),
            );
            low = Math.min(low, a.y);
            high = Math.max(high, b.y);
        }
        this.reach = reach;
        this.low = low;
        this.high = high;
        this.parts = bases.map(({ mesh: base, castShadow }) => {
            const mesh = base.clone(`${base.name}#todas`, null, true, false);
            if (!shareStaticGeometry(base, mesh)) mesh.makeGeometryUnique();
            mesh.isPickable = false;
            // El descarte por cámara ya se hizo por trozos.
            mesh.alwaysSelectAsActiveMesh = true;
            mesh.doNotSyncBoundingInfo = true;
            mesh.freezeWorldMatrix();
            return { mesh, castShadow };
        });
        this.reserve(16);
        this.show();
    }

    /** Prepara las matrices y tonos de un trozo; no lo dibuja hasta que `refresh` lo recoja. */
    addGroup(items: readonly ScatterInstance[], ring: VegetationRing, decorative: boolean): PlantGroup {
        // Orden mezclado (fijo por posición): las primeras N instancias de un trozo quedan
        // repartidas por todo él, así bajar la densidad no deja franjas.
        const list = [...items].sort((a, b) => spread(a) - spread(b));
        const mats = new Float32Array(list.length * 16);
        const cols = new Float32Array(list.length * 4);
        const m = new Matrix();
        const q = new Quaternion();
        const s = new Vector3();
        const t = new Vector3();
        const box: PlantBox = {
            x0: Infinity,
            y0: Infinity,
            z0: Infinity,
            x1: -Infinity,
            y1: -Infinity,
            z1: -Infinity,
        };
        list.forEach((it, i) => {
            Quaternion.RotationYawPitchRollToRef(it.rotY, 0, 0, q);
            s.setAll(it.scale);
            t.set(it.x, it.y, it.z);
            Matrix.ComposeToRef(s, q, t, m);
            m.copyToArray(mats, i * 16);
            const tone = it.tone ?? WHITE;
            cols[i * 4] = it.tint * tone[0];
            cols[i * 4 + 1] = it.tint * tone[1];
            cols[i * 4 + 2] = it.tint * tone[2] * 0.96;
            cols[i * 4 + 3] = 1;
            const r = this.reach * it.scale;
            box.x0 = Math.min(box.x0, it.x - r);
            box.x1 = Math.max(box.x1, it.x + r);
            box.z0 = Math.min(box.z0, it.z - r);
            box.z1 = Math.max(box.z1, it.z + r);
            box.y0 = Math.min(box.y0, it.y + this.low * it.scale);
            box.y1 = Math.max(box.y1, it.y + this.high * it.scale);
        });
        const group: PlantGroup = {
            ...box,
            mats,
            cols,
            total: list.length,
            ring,
            decorative,
            count: 0,
            distance: Infinity,
            near: false,
            inView: false,
        };
        this.groups.push(group);
        return group;
    }

    /** Cuántas plantas del trozo se dibujan ahora; el búfer se rehace sólo si cambió. */
    setCount(g: PlantGroup, count: number, distance: number, near: boolean): void {
        g.distance = distance;
        if (count === g.count && near === g.near) return;
        g.count = count;
        g.near = near;
        this.dirty = true;
    }

    dispose(): void {
        this.groups.length = 0;
        for (const { mesh } of this.parts) mesh.dispose(false, false);
    }

    removeGroups(gone: ReadonlySet<PlantGroup>): void {
        const kept = this.groups.filter((g) => !gone.has(g));
        if (kept.length === this.groups.length) return;
        this.groups.splice(0, this.groups.length, ...kept);
        this.dirty = true;
    }

    /** Antes de que el motor elija qué dibuja: rehace el búfer sólo si cambió lo que se ve. */
    refresh(planes: readonly Plane[]): void {
        for (const g of this.groups) {
            const inView =
                g.count > 0 && (g.near || boxInFrustum(g, planes, g.inView ? this.leaveMargin : ENTER_MARGIN));
            if (inView === g.inView) continue;
            g.inView = inView;
            this.dirty = true;
        }
        if (!this.dirty) return;
        this.dirty = false;
        const { picked } = this;
        picked.length = 0;
        let need = 0;
        for (const g of this.groups)
            if (g.inView) {
                picked.push(g);
                need += g.count;
            }
        picked.sort(byDistance);
        if (need > this.capacity) this.reserve(Math.ceil(need * 1.4));
        const packed = packGroups(picked, this.mats, this.cols);
        this.drawn = packed.count;
        this.near = packed.near;
        if (this.drawn > 0)
            for (const { mesh } of this.parts) {
                mesh.thinInstancePartialBufferUpdate('matrix', this.drawn, 0);
                mesh.thinInstancePartialBufferUpdate('color', this.drawn, 0);
            }
        this.show();
        this.boundNear(picked);
    }

    /** El mapa de sombras sólo cubre lo cercano: no hace falta dibujarle el resto. */
    limitToShadows(on: boolean): void {
        if (this.drawn === 0) return;
        for (const { mesh, castShadow } of this.parts)
            if (castShadow) mesh.thinInstanceCount = Math.max(1, on ? this.near : this.drawn);
    }

    private show(): void {
        for (const { mesh } of this.parts) {
            // Nunca 0: Babylon deja puesto INSTANCESCOLOR aunque ya no haya instancias y, con el
            // color de vértice de la flora, el sombreador sin INSTANCES no compila. Sin plantas,
            // la malla se apaga con setEnabled.
            mesh.thinInstanceCount = Math.max(1, this.drawn);
            mesh.setEnabled(this.drawn > 0);
        }
    }

    /** La caja de la malla sólo la usa quien elige las sombras: abarca lo que puede darlas. */
    private boundNear(picked: readonly PlantGroup[]): void {
        const a = new Vector3(1e6, 0, 1e6);
        const b = new Vector3(1e6 + 1, 1, 1e6 + 1);
        let first = true;
        for (const g of picked) {
            if (!g.near) break;
            if (first) {
                a.set(g.x0, g.y0, g.z0);
                b.set(g.x1, g.y1, g.z1);
                first = false;
            } else {
                a.minimizeInPlaceFromFloats(g.x0, g.y0, g.z0);
                b.maximizeInPlaceFromFloats(g.x1, g.y1, g.z1);
            }
        }
        for (const { mesh, castShadow } of this.parts) if (castShadow) mesh.setBoundingInfo(new BoundingInfo(a, b));
    }

    private reserve(capacity: number): void {
        this.capacity = capacity;
        this.mats = new Float32Array(capacity * 16);
        this.cols = new Float32Array(capacity * 4);
        for (const { mesh } of this.parts) {
            mesh.thinInstanceSetBuffer('matrix', this.mats, 16, false);
            mesh.thinInstanceSetBuffer('color', this.cols, 4, false);
        }
    }
}
