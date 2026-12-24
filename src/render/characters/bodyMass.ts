// CLA-CR1 (creador, 2026-11-22: «la complexión solo ensancha o achica horizontalmente»).
// La complexión da masa al cuerpo: cada vértice se desplaza por su normal, más en el tronco y
// los muslos que en los antebrazos, y nada en cabeza, manos y pies. Se hace con un objetivo de
// morph propio de cada copia del modelo (las copias no comparten el MorphTargetManager).
// Cuando OMP-PJ-01 traiga las shape keys `cuerpo_delgado`/`cuerpo_robusto`, se usarán ellas.
import {
    MorphTarget,
    MorphTargetManager,
    VertexBuffer,
    type AbstractMesh,
    type Bone,
    type Mesh,
} from '@babylonjs/core';

/** Cuánto se hincha cada hueso (0 = nada, 1 = todo). Vale para el esqueleto FG y el de UBC. */
export function boneMass(name: string): number {
    const n = name.slice(name.indexOf(':') + 1).toLowerCase();
    if (/^(hips|pelvis|spine|chest)/.test(n)) return 1;
    if (/^upperarm/.test(n)) return 0.75;
    if (/^thigh/.test(n)) return 0.6;
    if (/^(forearm|lowerarm|shin|calf)/.test(n)) return 0.4;
    if (/^(neck|clavicle)/.test(n)) return 0.4;
    return 0;
}

/** Masa de un hueso; las cadenas `fis_` y `tela_` (faldas, capas, pelo) toman la del primer hueso del cuerpo. */
export function chainMass(bone: Pick<Bone, 'name' | 'getParent'>): number {
    let b: Pick<Bone, 'name' | 'getParent'> | null = bone;
    while (b && /^(fis|tela)_/.test(b.name.slice(b.name.indexOf(':') + 1))) b = b.getParent();
    return b ? boneMass(b.name) : 0;
}

/**
 * Posiciones desplazadas `amount` unidades por la normal, pesadas por la masa de los huesos.
 * Los vértices que comparten posición (costuras de UV) usan la normal media para no abrir grietas.
 */
export function inflatePositions(
    positions: ArrayLike<number>,
    normals: ArrayLike<number>,
    indices: ArrayLike<number>,
    weights: ArrayLike<number>,
    massOf: (boneIndex: number) => number,
    amount: number,
    extraIndices?: ArrayLike<number>,
    extraWeights?: ArrayLike<number>,
): Float32Array {
    const count = positions.length / 3;
    const out = Float32Array.from(positions);
    const key = (i: number): string =>
        `${Math.round(positions[i * 3]! * 1e4)},${Math.round(positions[i * 3 + 1]! * 1e4)},${Math.round(positions[i * 3 + 2]! * 1e4)}`;
    const avg = new Map<string, [number, number, number]>();
    for (let i = 0; i < count; i++) {
        const k = key(i);
        const a = avg.get(k) ?? [0, 0, 0];
        a[0] += normals[i * 3]!;
        a[1] += normals[i * 3 + 1]!;
        a[2] += normals[i * 3 + 2]!;
        avg.set(k, a);
    }
    for (let i = 0; i < count; i++) {
        let m = 0;
        for (let j = 0; j < 4; j++) m += (weights[i * 4 + j] ?? 0) * massOf(indices[i * 4 + j] ?? 0);
        if (extraIndices && extraWeights) {
            for (let j = 0; j < 4; j++) m += (extraWeights[i * 4 + j] ?? 0) * massOf(extraIndices[i * 4 + j] ?? 0);
        }
        if (m <= 0) continue;
        const n = avg.get(key(i))!;
        const len = Math.hypot(n[0], n[1], n[2]) || 1;
        const d = (amount * m) / len;
        out[i * 3] = positions[i * 3]! + n[0] * d;
        out[i * 3 + 1] = positions[i * 3 + 1]! + n[1] * d;
        out[i * 3 + 2] = positions[i * 3 + 2]! + n[2] * d;
    }
    return out;
}

/** Tramo de hueso en reposo (mismas unidades que los vértices), con su masa y su radio de influencia. */
export interface MassSegment {
    a: readonly [number, number, number];
    b: readonly [number, number, number];
    mass: number;
    /** Grosor típico del miembro: pondera la distancia, para que el tronco mande cerca del brazo. */
    radius: number;
}

/**
 * Tramos del cuerpo: hueso → hueso donde acaba. Los que no tienen masa (cabeza, manos, pies)
 * también cuentan: frenan el campo a su alrededor.
 */
const SEGMENTS: readonly { from: string; to: string; radius: number; extend?: number }[] = [
    { from: 'hips', to: 'spine_02', radius: 0.15 },
    { from: 'spine_02', to: 'chest', radius: 0.14 },
    { from: 'chest', to: 'neck', radius: 0.14 },
    { from: 'neck', to: 'head', radius: 0.05 },
    { from: 'head', to: 'head', radius: 0.12, extend: 0.18 },
    ...(['L', 'R'] as const).flatMap((s) => [
        { from: `upperArm${s}`, to: `foreArm${s}`, radius: 0.05 },
        { from: `foreArm${s}`, to: `hand${s}`, radius: 0.04 },
        { from: `hand${s}`, to: `middle_03${s}`, radius: 0.05 },
        { from: `thigh${s}`, to: `shin${s}`, radius: 0.09 },
        { from: `shin${s}`, to: `foot${s}`, radius: 0.06 },
        { from: `foot${s}`, to: `ball${s}`, radius: 0.06 },
    ]),
];

/** Tramos de un esqueleto a partir de dónde está cada hueso en reposo; null si no es el de los héroes. */
export function massSegments(
    at: (bone: string) => readonly [number, number, number] | undefined,
    unitsPerMeter = 1,
): MassSegment[] | null {
    const out: MassSegment[] = [];
    for (const s of SEGMENTS) {
        const a = at(s.from);
        const end = at(s.to);
        if (!a || !end) return null;
        const b = s.extend ? ([end[0], end[1] + s.extend * unitsPerMeter, end[2]] as const) : end;
        out.push({ a, b, mass: boneMass(s.from), radius: s.radius * unitsPerMeter });
    }
    return out;
}

/**
 * Desplaza por un campo que sólo depende de DÓNDE está el punto, no de la malla: se aleja (o se
 * acerca) del eje del miembro más próximo. Piel, camisa, forro y cinto que están juntos se mueven
 * juntos, y lo que estaba encima sigue encima; empujar cada prenda por su propia normal hacía que
 * las de tela fina, con cara interior, se metieran en el cuerpo delgado (creador, 2026-12-24).
 * Junto al eje el paso se acorta para que nada lo cruce.
 */
export function shiftByField(
    positions: ArrayLike<number>,
    segments: readonly MassSegment[],
    amount: number,
    unitsPerMeter = 1,
): Float32Array {
    const out = Float32Array.from(positions);
    const soft = 0.035 * unitsPerMeter;
    for (let i = 0; i < out.length; i += 3) {
        const x = positions[i]!;
        const y = positions[i + 1]!;
        const z = positions[i + 2]!;
        let total = 0;
        let mx = 0;
        let my = 0;
        let mz = 0;
        for (const s of segments) {
            const ax = s.b[0] - s.a[0];
            const ay = s.b[1] - s.a[1];
            const az = s.b[2] - s.a[2];
            const len2 = ax * ax + ay * ay + az * az || 1e-9;
            const t = Math.max(0, Math.min(1, ((x - s.a[0]) * ax + (y - s.a[1]) * ay + (z - s.a[2]) * az) / len2));
            const dx = x - s.a[0] - ax * t;
            const dy = y - s.a[1] - ay * t;
            const dz = z - s.a[2] - az * t;
            const r = Math.hypot(dx, dy, dz);
            const q = r / s.radius;
            const w = 1 / (0.02 + q * q * q * q);
            total += w;
            if (s.mass <= 0) continue;
            const k = (w * s.mass) / (r + soft);
            mx += dx * k;
            my += dy * k;
            mz += dz * k;
        }
        out[i] = x + (amount * mx) / total;
        out[i + 1] = y + (amount * my) / total;
        out[i + 2] = z + (amount * mz) / total;
    }
    return out;
}

/** Dónde está cada hueso en reposo, en el espacio de los vértices (de la matriz de enlace). */
function restSegments(bones: readonly Bone[], unitsPerMeter: number): MassSegment[] | null {
    const at = new Map<string, readonly [number, number, number]>();
    for (const b of bones) {
        const m = b.getAbsoluteInverseBindMatrix().clone().invert().m;
        at.set(b.name.slice(b.name.indexOf(':') + 1), [m[12]!, m[13]!, m[14]!]);
    }
    return massSegments((n) => at.get(n), unitsPerMeter);
}

/** Metros que gana (o pierde) el tronco para una escala de ancho `sxz` de `bodyScale`. */
export function massMeters(sxz: number): number {
    const v = sxz - 1;
    return v >= 0 ? v * 0.3 : v * 0.22;
}

/** Parte del ancho que sigue siendo escala uniforme; el resto lo pone la masa. */
export function residualWidth(sxz: number): number {
    return 1 + (sxz - 1) * 0.45;
}

/**
 * Añade a cada malla con piel un objetivo de morph con la masa ya aplicada (influencia 1).
 * `metersPerUnit(mesh)` convierte unidades locales de la malla a metros.
 */
export function applyBodyMass(
    meshes: readonly AbstractMesh[],
    meters: number,
    metersPerUnit: (m: AbstractMesh) => number,
): number {
    if (Math.abs(meters) < 1e-4) return 0;
    let done = 0;
    for (const am of meshes) {
        const mesh = am as Mesh;
        const sk = mesh.skeleton;
        if (!sk || typeof mesh.getVerticesData !== 'function') continue;
        const pos = mesh.getVerticesData(VertexBuffer.PositionKind);
        const nor = mesh.getVerticesData(VertexBuffer.NormalKind);
        const idx = mesh.getVerticesData(VertexBuffer.MatricesIndicesKind);
        const wgt = mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);
        if (!pos || !nor || !idx || !wgt) continue;
        const mass = sk.bones.map((b) => chainMass(b));
        if (!mass.some((v) => v > 0)) continue;
        const unit = metersPerUnit(mesh) || 1;
        const segments = restSegments(sk.bones, 1 / unit);
        const moved = segments
            ? shiftByField(pos, segments, meters / unit, 1 / unit)
            : inflatePositions(
                  pos,
                  nor,
                  idx,
                  wgt,
                  (b) => mass[b] ?? 0,
                  meters / unit,
                  mesh.getVerticesData(VertexBuffer.MatricesIndicesExtraKind) ?? undefined,
                  mesh.getVerticesData(VertexBuffer.MatricesWeightsExtraKind) ?? undefined,
              );
        const mgr = mesh.morphTargetManager ?? new MorphTargetManager(mesh.getScene());
        const target = new MorphTarget('complexion', 1, mesh.getScene());
        target.setPositions(moved);
        // Si los objetivos que ya hay mueven normales o UV, este también las declara (sin cambio):
        // un objetivo sin ellas apagaría ese canal en los demás.
        const first = mgr.numTargets > 0 ? mgr.getTarget(0) : null;
        if (first?.hasNormals) target.setNormals(nor);
        if (first?.hasTangents) {
            // El búfer de tangentes lleva 4 componentes (xyz + signo); el morph, 3.
            const tan = mesh.getVerticesData(VertexBuffer.TangentKind);
            if (tan) {
                const n = pos.length / 3;
                const stride = tan.length / n;
                const t3 = new Float32Array(n * 3);
                for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) t3[i * 3 + c] = tan[i * stride + c]!;
                target.setTangents(t3);
            }
        }
        if (first?.hasUVs) {
            const uv = mesh.getVerticesData(VertexBuffer.UVKind);
            if (uv) target.setUVs(uv);
        }
        if (first?.hasUV2s) {
            const uv2 = mesh.getVerticesData(VertexBuffer.UV2Kind);
            if (uv2) target.setUV2s(uv2);
        }
        mgr.addTarget(target);
        if (!mesh.morphTargetManager) mesh.morphTargetManager = mgr;
        done++;
    }
    return done;
}
