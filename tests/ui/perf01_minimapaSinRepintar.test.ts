// PERF-01: el minimapa solo se repinta si cambia algo de lo que pinta.
import { describe, expect, it } from 'vitest';
import type { MapFrame } from '../../src/ui/map/mapState';
import { RedrawGate, pushFrame } from '../../src/ui/map/minimapRedraw';

function frame(): MapFrame {
    return {
        player: { x: 10, y: 20 },
        cameraYaw: 0.5,
        heading: 1,
        inside: null,
        enemies: [{ x: 1, y: 2, color: '#f00' }],
        npcs: [{ x: 3, y: 4, id: 'a', name: 'A', merchant: false, marker: null }],
        loot: [{ x: 5, y: 6 }],
        stones: [{ x: 7, y: 8, id: 's', name: 'S', known: false }],
        landmarks: [{ x: 9, y: 9, kind: 'bank' }],
        quest: { x: 11, y: 12, label: 'Ir', radius: 4 },
    };
}

/** El fotograma de hoy, construido de nuevo cada vez como hace `main.ts`. */
function gateWith(extra: { zoom: number } = { zoom: 1 }): { gate: RedrawGate; check: (f: MapFrame) => boolean } {
    const gate = new RedrawGate();
    return {
        gate,
        check: (f) =>
            gate.changed((out) => {
                out.push(extra.zoom);
                pushFrame(out, f);
            }),
    };
}

describe('PERF-01 · minimapa sin repintar', () => {
    it('el primer dibujo siempre se hace y el mismo fotograma, otra vez, no', () => {
        const { check } = gateWith();
        expect(check(frame())).toBe(true);
        expect(check(frame())).toBe(false);
        expect(check(frame())).toBe(false);
    });

    it('cualquier cambio de lo que se pinta obliga a repintar', () => {
        const changes: ((f: MapFrame) => void)[] = [
            (f) => (f.player.x += 0.001),
            (f) => (f.player.y -= 0.001),
            (f) => (f.cameraYaw += 0.01),
            (f) => (f.heading = 2),
            (f) => (f.inside = 'Cripta'),
            (f) => ((f.enemies[0] as { x: number }).x = 1.5),
            (f) => ((f.enemies[0] as { color: string }).color = '#0f0'),
            (f) => (f.enemies = []),
            (f) => ((f.npcs[0] as { marker: unknown }).marker = 'available'),
            (f) => ((f.npcs[0] as { merchant: boolean }).merchant = true),
            (f) => ((f.loot[0] as { y: number }).y = 7),
            (f) => ((f.stones[0] as { known: boolean }).known = true),
            (f) => ((f.landmarks[0] as { kind: string }).kind = 'castle'),
            (f) => (f.quest = null),
            (f) => (f.quest!.radius = 5),
            (f) => (f.quest!.label = 'Volver'),
            (f) => (f.dungeonFeatures = [{ x: 1, y: 1, kind: 'down' }]),
            (f) => (f.dungeonFloor = 2),
        ];
        for (const change of changes) {
            const { check } = gateWith();
            check(frame());
            const f = frame();
            change(f);
            expect(check(f), change.toString()).toBe(true);
            expect(check(f), change.toString()).toBe(false);
        }
    });

    it('un campo que no estaba también cuenta (los marcadores pueden crecer)', () => {
        const { check } = gateWith();
        check(frame());
        const f = frame();
        (f.loot[0] as unknown as Record<string, unknown>).rare = true;
        expect(check(f)).toBe(true);
    });

    it('lo que no viene en el fotograma (zoom, tamaño, niebla) también cuenta', () => {
        const extra = { zoom: 1 };
        const { check } = gateWith(extra);
        check(frame());
        extra.zoom = 1.25;
        expect(check(frame())).toBe(true);
        expect(check(frame())).toBe(false);
    });

    it('invalidate fuerza el siguiente dibujo (botones, zoom, cambio de tamaño)', () => {
        const { gate, check } = gateWith();
        check(frame());
        gate.invalidate();
        expect(check(frame())).toBe(true);
        expect(check(frame())).toBe(false);
    });

    it('sin fotograma no se repinta dos veces, y al llegar uno sí', () => {
        const gate = new RedrawGate();
        const check = (f: MapFrame | null): boolean => gate.changed((out) => pushFrame(out, f));
        expect(check(null)).toBe(true);
        expect(check(null)).toBe(false);
        expect(check(frame())).toBe(true);
    });
});
