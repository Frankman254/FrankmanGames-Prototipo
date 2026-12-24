import { describe, expect, it } from 'vitest';
import {
    BROW_BENDS,
    browPiece,
    browThickness,
    cheekMap,
    frecklesFor,
    shapeBrows,
} from '../../src/render/characters/faceDetails';
import { massSegments, shiftByField } from '../../src/render/characters/bodyMass';
import { splashProgress } from '../../src/ui/startupSplash';
import { BROW_STYLES } from '../../src/rpg/appearance';

/** Dos cejas de cinco columnas y tres filas, como las del modelo. */
function brows(): { pos: number[]; uv: number[] } {
    const pos: number[] = [];
    const uv: number[] = [];
    for (const side of [1, -1])
        for (let c = 0; c < 5; c++)
            for (let r = 0; r < 3; r++) {
                pos.push(side * (0.01 + c * 0.01), 1.5 + c * 0.003 + (r - 1) * 0.004, 0.08 - c * 0.001);
                uv.push(0.1 * c + (side > 0 ? 0.5 : 0), r / 2);
            }
    return { pos, uv };
}
const column = (p: ArrayLike<number>, c: number): number => p[(c * 3 + 2) * 3 + 1]! - p[c * 3 * 3 + 1]!;

describe('CREADOR-02: cejas, rubor, pecas y complexión', () => {
    it('cada forma del creador tiene malla: la suya o la natural doblada', () => {
        for (const s of BROW_STYLES) expect(browPiece(s)).toBe(s in BROW_BENDS ? 'Ceja_natural' : `Ceja_${s}`);
        expect(browPiece(undefined)).toBe('Ceja_natural');
    });

    it('el grosor crece con el deslizador y sin cambios la ceja queda como viene', () => {
        const { pos, uv } = brows();
        const same = shapeBrows(pos, uv, 1);
        same.forEach((v, i) => expect(v).toBeCloseTo(pos[i]!, 6));
        const w = [-1, -0.5, 0, 0.5, 1].map((v) => column(shapeBrows(pos, uv, browThickness(v)), 2));
        for (let i = 1; i < w.length; i++) expect(w[i]!).toBeGreaterThan(w[i - 1]!);
        expect(w[4]! / w[2]!).toBeGreaterThan(3);
    });

    it('las formas nuevas son distintas entre sí y simétricas', () => {
        const { pos, uv } = brows();
        const shapes = Object.values(BROW_BENDS).map((b) => shapeBrows(pos, uv, 1, b));
        for (let i = 0; i < shapes.length; i++) {
            const s = shapes[i]!;
            for (let v = 0; v < 15; v++) {
                expect(s[v * 3]!).toBeCloseTo(-s[(v + 15) * 3]!, 5);
                expect(s[v * 3 + 1]!).toBeCloseTo(s[(v + 15) * 3 + 1]!, 5);
            }
            for (let j = i + 1; j < shapes.length; j++)
                expect(Math.max(...s.map((v, k) => Math.abs(v - shapes[j]![k]!)))).toBeGreaterThan(0.001);
        }
    });

    it('más intensidad da más pecas, siempre las mismas y sobre la cara', () => {
        const map = cheekMap('assets/models/heroes_vroid/cazador_f.glb');
        expect(cheekMap('assets/models/heroes_vroid/cazador.glb')).not.toEqual(map);
        const few = frecklesFor(map, 0.1);
        const many = frecklesFor(map, 1);
        expect(many.length).toBeGreaterThan(few.length * 2);
        expect(frecklesFor(map, 1)).toEqual(many);
        for (const f of many) {
            expect(Math.abs(f.x - 0.5)).toBeLessThan(0.28);
            expect(f.y).toBeGreaterThan(0.55);
            expect(f.y).toBeLessThan(0.74);
        }
    });

    it('al adelgazar, la ropa que estaba por fuera de la piel sigue por fuera', () => {
        // Esqueleto de palo de 1,7 m con todos los huesos que usa el campo.
        const at: Record<string, [number, number, number]> = {
            hips: [0, 0.95, 0],
            spine_02: [0, 1.15, 0],
            chest: [0, 1.25, 0],
            neck: [0, 1.42, 0],
            head: [0, 1.5, 0],
        };
        for (const [s, x] of [
            ['L', 1],
            ['R', -1],
        ] as const) {
            at[`upperArm${s}`] = [0.17 * x, 1.38, 0];
            at[`foreArm${s}`] = [0.42 * x, 1.38, 0];
            at[`hand${s}`] = [0.65 * x, 1.38, 0];
            at[`middle_03${s}`] = [0.8 * x, 1.38, 0];
            at[`thigh${s}`] = [0.09 * x, 0.88, 0];
            at[`shin${s}`] = [0.09 * x, 0.48, 0];
            at[`foot${s}`] = [0.09 * x, 0.08, 0];
            at[`ball${s}`] = [0.09 * x, 0.02, 0.12];
        }
        const seg = massSegments((n) => at[n])!;
        expect(seg).not.toBeNull();
        expect(massSegments((n) => (n === 'hips' ? undefined : at[n]))).toBeNull();
        for (const amount of [-0.03, 0.03])
            for (let y = 0.95; y < 1.35; y += 0.05)
                for (let a = 0; a < Math.PI * 2; a += 0.4) {
                    const dir = [Math.cos(a), Math.sin(a)] as const;
                    // Piel, camisa y chaleco, a 3 mm uno de otro.
                    const layers = [0.1, 0.103, 0.106].flatMap((r) => [dir[0] * r, y, dir[1] * r]);
                    const out = shiftByField(layers, seg, amount);
                    const r = [0, 1, 2].map((i) => Math.hypot(out[i * 3]!, out[i * 3 + 2]!));
                    expect(r[1]!).toBeGreaterThan(r[0]!);
                    expect(r[2]!).toBeGreaterThan(r[1]!);
                    expect(Math.sign(r[0]! - 0.1)).toBe(Math.sign(amount));
                }
        // La cabeza y las manos no cambian de tamaño con la complexión.
        const still = shiftByField([0.05, 1.62, 0.05, 0.74, 1.4, 0], seg, -0.03);
        [0.05, 1.62, 0.05, 0.74, 1.4, 0].forEach((v, i) => expect(Math.abs(still[i]! - v)).toBeLessThan(0.002));
    });

    it('la barra de arranque sólo avanza', () => {
        const steps = [
            splashProgress('models', 0),
            splashProgress('models', 0.5),
            splashProgress('models', 1),
            splashProgress('game'),
            splashProgress('ready'),
        ];
        for (let i = 1; i < steps.length; i++) expect(steps[i]!).toBeGreaterThan(steps[i - 1]!);
        expect(steps.at(-1)).toBe(1);
    });
});
