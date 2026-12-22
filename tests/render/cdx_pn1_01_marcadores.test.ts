// CDX-PN1-01 · Signos de misión 3D de Codex sobre los PNJ: archivos, procedencia, pose y uso.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
    QUEST_MARKER_MODELS,
    QUEST_MARKER_SCALE,
    questMarkerFacing,
    questMarkerPhase,
    questMarkerPose,
    questMarkerTilt,
} from '../../src/render/questMarkerArt';

const STATES = ['available', 'ready', 'active'] as const;

/** Cabecera JSON de un GLB (sin Babylon). */
function glbJson(path: string): {
    animations?: { name: string }[];
    images?: unknown[];
    meshes: { primitives: { attributes: { POSITION: number } }[] }[];
    accessors: { min?: number[]; max?: number[] }[];
} {
    const b = readFileSync(path);
    expect(b.toString('latin1', 0, 4)).toBe('glTF');
    const n = b.readUInt32LE(12);
    return JSON.parse(b.toString('utf8', 20, 20 + n)) as ReturnType<typeof glbJson>;
}

describe('CDX-PN1-01 · signos de misión 3D', () => {
    it('hay una malla por estado, en assets/ y registrada en PROCEDENCIA con su editable', () => {
        const proc = readFileSync('PROCEDENCIA.md', 'utf8');
        for (const s of STATES) {
            const file = QUEST_MARKER_MODELS[s].slice(1);
            expect(file).toBe(`assets/models/mision/mision_${s}.glb`);
            expect(existsSync(file), file).toBe(true);
            expect(proc, file).toContain(file);
            expect(proc).toContain(`arte/blender/mision_${s}.blend`);
        }
    });

    it('cada malla es pequeña, sin texturas, centrada y con sus clips de flotación', () => {
        for (const s of STATES) {
            const j = glbJson(QUEST_MARKER_MODELS[s].slice(1));
            expect(j.images ?? []).toHaveLength(0);
            expect((j.animations ?? []).map((a) => a.name).sort()).toEqual(['giro', 'vaiven']);
            let lo = Infinity;
            let hi = -Infinity;
            for (const m of j.meshes)
                for (const p of m.primitives) {
                    const a = j.accessors[p.attributes.POSITION]!;
                    lo = Math.min(lo, a.min![1]!);
                    hi = Math.max(hi, a.max![1]!);
                }
            const alto = (hi - lo) * QUEST_MARKER_SCALE;
            // Se lee desde la cámara de juego sin tapar al PNJ (el cartel mide 0,85 m).
            expect(alto).toBeGreaterThan(0.6);
            expect(alto).toBeLessThan(1.2);
            expect(Math.abs(hi + lo) / 2).toBeLessThan(0.06);
        }
    });

    it('se mece ±24° y sube y baja unos 10 cm cada 2 s (los clips de Codex), desfasado por PNJ', () => {
        const a = questMarkerPose(0);
        expect(a.yaw).toBeCloseTo(0);
        expect(a.bob).toBeCloseTo(0);
        expect(questMarkerPose(0.5).yaw).toBeCloseTo((24 * Math.PI) / 180);
        expect(questMarkerPose(2.5).yaw).toBeCloseTo(questMarkerPose(0.5).yaw);
        let maxBob = 0;
        for (let t = 0; t < 10; t += 0.05) {
            const p = questMarkerPose(t, 1);
            expect(Math.abs(p.yaw)).toBeLessThanOrEqual((24 * Math.PI) / 180 + 1e-9);
            maxBob = Math.max(maxBob, Math.abs(p.bob));
        }
        expect(maxBob).toBeGreaterThan(0.08);
        expect(maxBob).toBeLessThan(0.11);
        expect(questMarkerPhase('pnj_a')).toBe(questMarkerPhase('pnj_a'));
        expect(questMarkerPhase('pnj_a')).not.toBe(questMarkerPhase('pnj_b'));
        expect(questMarkerPhase('x')).toBeLessThan(Math.PI * 2);
    });

    it('de frente a la cámara: el signo en el origen mira a la cámara desde cada lado', () => {
        expect(questMarkerFacing(0, 0, 0, 10)).toBeCloseTo(0);
        expect(questMarkerFacing(0, 0, 10, 0)).toBeCloseTo(Math.PI / 2);
        expect(Math.abs(questMarkerFacing(0, 0, 0, -10))).toBeCloseTo(Math.PI);
        // Inclinado hacia la cámara alta, sin tumbarse del todo; nunca hacia atrás.
        const t = questMarkerTilt(10, 10);
        expect(t).toBeGreaterThan(0.3);
        expect(t).toBeLessThan(Math.PI / 4);
        expect(questMarkerTilt(-5, 10)).toBe(0);
    });

    it('la vista de PNJ usa las mallas, con el dibujo de respaldo mientras cargan', () => {
        const src = readFileSync('src/render/npcView.ts', 'utf8');
        expect(src).toMatch(/import\.meta\.glob\('\/assets\/models\/mision\/\*\.glb'/);
        expect(src).toMatch(/QUEST_MARKER_MODELS/);
        expect(src).toMatch(/questMarkerPose\(this\.time, els\.phase\)/);
        expect(src).toMatch(/els\.marker\.setEnabled\(mk !== null && node === null\)/);
    });
});
