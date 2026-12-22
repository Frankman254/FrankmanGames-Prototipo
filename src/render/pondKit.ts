// CDX-PN1-02: el kit del estanque de Codex (assets/models/estanque.glb, de scripts/integrar_estanque.py)
// montado alrededor de los estanques de data/art/estanque_kit.json. Solo es arte: la pesca no cambia.
// Las orillas se encadenan sobre la línea donde el terreno corta el agua; las rocas, los cantos, los
// juncos y los lirios van en la orilla, y los nenúfares flotan en el agua. Cada pieza es una malla
// con thin instances (un dibujo por pieza), y todo se apaga lejos del estanque.
import { Color3, Matrix, Quaternion, StandardMaterial, Vector3, type Mesh, type Scene } from '@babylonjs/core';
import kitData from '../../data/art/estanque_kit.json';
import { pondReach } from '../world/pondShape';
import { pondWaterLevel, type HeightField, type PondDef, type TerrainDef } from '../world/terrain';
import { hasStaticPiece, staticMesh } from './staticModels';

interface KitPond {
    spot: string;
    segment: number;
    range: number;
    rocks: number;
    pebbles: number;
    reeds: number;
    lilies: number;
    pads: number;
}

export const KIT_PONDS: readonly KitPond[] = (kitData as { ponds: KitPond[] }).ponds;

const SHORES = ['orilla_recta_01', 'orilla_recta_02', 'orilla_curva_01', 'orilla_curva_02', 'orilla_entrante_01', 'orilla_entrante_02'];
/** Las orillas bajan un poco y se aplanan: su borde seco no debe quedar por encima del terreno. */
const SHORE_SINK = 0.03;
const SHORE_FLATTEN = 0.75;
/** Tinte de las orillas y piedras: con el sol del juego, el barro de Codex salía naranja vivo. */
const SHORE_TINT = new Color3(0.42, 0.5, 0.55);
const ROCKS = ['roca_musgo_01', 'roca_musgo_02', 'roca_erosionada'];
const REEDS = ['juncos_ribera', 'juncos_bajos'];

/** Una copia de una pieza: dónde va, hacia dónde mira y a qué tamaño. */
export interface KitPlacement {
    piece: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    scale: number;
    /** Escala vertical aparte (las orillas se aplanan para no hacer escalón con el terreno). */
    scaleY?: number;
}

/** Azar determinista: el mismo estanque sale siempre igual. */
function rng(seed: number): () => number {
    let s = seed >>> 0 || 1;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Cuántas copias salen de una media `mean` (0,5 → la mitad de las veces una). */
function count(mean: number, r: () => number): number {
    return Math.floor(mean) + (r() < mean - Math.floor(mean) ? 1 : 0);
}

/**
 * Piezas del kit para un estanque. Recorre cada círculo (el principal y sus lóbulos) y se queda con
 * los tramos que son orilla de verdad (fuera de los demás círculos). En cada tramo busca, hacia fuera,
 * dónde el suelo sube por encima del agua: ahí va la orilla, con el lado seco (+z de la pieza) fuera.
 */
export function pondKitPlacements(p: PondDef, kit: KitPond, water: number, groundAt: (x: number, z: number) => number): KitPlacement[] {
    const out: KitPlacement[] = [];
    const r = rng(Math.round(p.x * 73856093) ^ Math.round(p.y * 19349663));
    const circles = [{ x: p.x, y: p.y, radius: p.radius }, ...(p.lobes ?? [])];
    for (const c of circles) {
        // Radio de la línea del agua en este círculo: el primer punto, hacia fuera, con suelo seco.
        const shoreAt = (a: number): number | null => {
            const dx = Math.cos(a);
            const dz = Math.sin(a);
            for (let off = 0.5; off <= p.shore + 1; off += 0.1) {
                const x = c.x + dx * (c.radius + off);
                const z = c.y + dz * (c.radius + off);
                // Si otro círculo está más cerca, aquí no hay orilla de este.
                if (pondReach(p, x, z) - p.radius < off - 1e-3) return null;
                if (groundAt(x, z) >= water) return c.radius + off;
            }
            return null;
        };
        const ref = c.radius + p.shore * 0.58;
        const steps = Math.max(6, Math.round((2 * Math.PI * ref) / kit.segment));
        for (let i = 0; i < steps; i++) {
            const a = (i / steps) * 2 * Math.PI;
            const rad = shoreAt(a);
            if (rad === null) continue;
            const dx = Math.cos(a);
            const dz = Math.sin(a);
            const yaw = Math.atan2(dx, dz);
            const at = (off: number, side: number): { x: number; z: number } => ({
                x: c.x + dx * (rad + off) - dz * side,
                z: c.y + dz * (rad + off) + dx * side,
            });
            const o = at(0, 0);
            // Donde se juntan dos círculos, un extremo de la pieza caería dentro del agua del otro: no va.
            const inner = (q: { x: number; z: number }): boolean => pondReach(p, q.x, q.z) - p.radius < rad - c.radius - 0.6;
            if (inner(at(0, 1.8)) || inner(at(0, -1.8))) continue;
            out.push({ piece: SHORES[Math.floor(r() * SHORES.length)]!, x: o.x, y: water - SHORE_SINK, z: o.z, yaw, scale: 1, scaleY: SHORE_FLATTEN });
            const along = (): number => (r() - 0.5) * kit.segment;
            const onGround = (piece: string, off: number, scale: number, sink = 0): void => {
                const q = at(off, along());
                const y = Math.max(water, groundAt(q.x, q.z)) - sink;
                out.push({ piece, x: q.x, y, z: q.z, yaw: r() * Math.PI * 2, scale });
            };
            for (let k = count(kit.rocks, r); k > 0; k--)
                onGround(ROCKS[Math.floor(r() * ROCKS.length)]!, -0.2 + r() * 0.9, 0.7 + r() * 0.6, 0.12);
            for (let k = count(kit.pebbles, r); k > 0; k--) onGround('piedras_cantos', -0.3 + r() * 0.8, 0.8 + r() * 0.5);
            for (let k = count(kit.reeds, r); k > 0; k--)
                onGround(REEDS[Math.floor(r() * REEDS.length)]!, -0.5 + r() * 1.1, 0.8 + r() * 0.5, 0.05);
            for (let k = count(kit.lilies, r); k > 0; k--) onGround('lirios_flor', 0.9 + r() * 1.2, 0.8 + r() * 0.4);
            for (let k = count(kit.pads, r); k > 0; k--) {
                const q = at(-(1.2 + r() * 2.2), along());
                out.push({ piece: 'nenufares_flotantes', x: q.x, y: water + 0.01, z: q.z, yaw: r() * Math.PI * 2, scale: 0.8 + r() * 0.5 });
            }
        }
    }
    return out;
}

/** Las piezas del kit en la escena, una malla por pieza con sus copias. */
export class PondKit {
    private readonly meshes: Mesh[] = [];
    private readonly centers: Array<{ x: number; z: number; range: number }> = [];
    private visible = true;
    private near = false;
    /** Copias y triángulos del kit (para medir el coste). */
    readonly stats = { copies: 0, triangles: 0 };

    constructor(
        private readonly scene: Scene,
        terrain: TerrainDef,
        ground: HeightField,
        spots: Record<string, { x: number; y: number }>,
    ) {
        const byPiece = new Map<string, KitPlacement[]>();
        for (const kit of KIT_PONDS) {
            const spot = spots[kit.spot];
            const pond = spot && terrain.ponds.find((p) => p.x === spot.x && p.y === spot.y);
            if (!pond) {
                console.warn(`[estanque] no hay estanque para ${kit.spot}`);
                continue;
            }
            this.centers.push({ x: pond.x, z: pond.y, range: kit.range });
            const water = pondWaterLevel(terrain, pond);
            for (const pl of pondKitPlacements(pond, kit, water, (x, z) => ground.sample(x, z))) {
                const list = byPiece.get(pl.piece) ?? [];
                list.push(pl);
                byPiece.set(pl.piece, list);
            }
        }
        if (byPiece.size === 0) return;
        const plantMat = new StandardMaterial('estanqueKitMat', scene);
        plantMat.specularColor = new Color3(0.04, 0.04, 0.04);
        const shoreMat = new StandardMaterial('estanqueOrillaMat', scene);
        shoreMat.diffuseColor = SHORE_TINT;
        shoreMat.specularColor = new Color3(0.03, 0.03, 0.03);
        const m = new Matrix();
        const q = new Quaternion();
        const s = new Vector3();
        const t = new Vector3();
        for (const [piece, list] of byPiece) {
            if (!hasStaticPiece(`est_${piece}`)) {
                console.warn(`[estanque] falta la pieza est_${piece}; el estanque sigue sin ella`);
                continue;
            }
            const mesh = staticMesh(scene, `est_${piece}`, `estanque:${piece}`);
            mesh.material = piece.startsWith('orilla') || piece.startsWith('roca') || piece === 'piedras_cantos' ? shoreMat : plantMat;
            mesh.isPickable = false;
            const buf = new Float32Array(list.length * 16);
            list.forEach((pl, i) => {
                Quaternion.RotationYawPitchRollToRef(pl.yaw, 0, 0, q);
                s.set(pl.scale, pl.scaleY ?? pl.scale, pl.scale);
                t.set(pl.x, pl.y, pl.z);
                Matrix.ComposeToRef(s, q, t, m);
                m.copyToArray(buf, i * 16);
            });
            mesh.thinInstanceSetBuffer('matrix', buf, 16, true);
            mesh.thinInstanceRefreshBoundingInfo(false);
            mesh.freezeWorldMatrix();
            this.meshes.push(mesh);
            this.stats.copies += list.length;
            this.stats.triangles += (mesh.getTotalIndices() / 3) * list.length;
        }
        this.apply();
    }

    /** Interiores: se esconde con el agua. */
    setVisible(on: boolean): void {
        this.visible = on;
        this.apply();
    }

    /** Se enciende solo con el jugador cerca de algún estanque con kit. */
    update(px: number, pz: number): void {
        const near = this.centers.some((c) => Math.hypot(px - c.x, pz - c.z) < c.range);
        if (near === this.near) return;
        this.near = near;
        this.apply();
    }

    private apply(): void {
        for (const m of this.meshes) m.setEnabled(this.visible && this.near);
    }
}
