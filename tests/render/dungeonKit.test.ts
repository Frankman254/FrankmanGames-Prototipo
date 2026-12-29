// Montaje de los kits de mazmorra (CDX-MAZ-01…10).
import { readFileSync } from 'node:fs';
import { NullEngine, Scene } from '@babylonjs/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { loadWorldData } from '../../src/data/worldData';
import { CRYPT_DUNGEON_ID, loadDungeons } from '../../src/data/dungeonSchema';
import { DungeonFloorView } from '../../src/render/dungeonView';
import { kitCorners, readyDungeonKit, registerDungeonKit, wallFaces } from '../../src/render/dungeonKit';
import { hasStaticPiece, registerStaticGlb, staticGeometry } from '../../src/render/staticModels';
import { generateFloor } from '../../src/world/dungeon';

const buffer = (file: string): ArrayBuffer => {
    const b = readFileSync(`assets/models/${file}.glb`);
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const data = loadGameData();
const def = loadDungeons(data)[CRYPT_DUNGEON_ID]!;
const themes = Object.entries(def.themes).filter(([, t]) => t.kit);

/** Piso pequeño descrito con «.» (suelo) y «#» (roca). */
const room = (rows: string[]) => {
    const cells = Uint8Array.from(rows.join('').split('').map((ch) => (ch === '.' ? 1 : 0)));
    const cols = rows[0]!.length;
    const wallTiles = [...cells].flatMap((v, i) => (v ? [] : [{ c: i % cols, r: Math.floor(i / cols) }]));
    return { cells, cols, rows: rows.length, tileSize: 1.5, wallTiles };
};

describe('kits de mazmorra', () => {
    beforeAll(() => {
        registerStaticGlb(buffer('mazmorra'));
        for (const [, t] of themes) registerDungeonKit(t.kit!, buffer(t.kit!));
    });

    it('los diez temas tienen su kit, con las piezas que pide el montaje y sus adornos', () => {
        expect(themes).toHaveLength(10);
        for (const [id, t] of themes) {
            expect(readyDungeonKit(t.kit), id).not.toBeNull();
            for (const p of ['muro_a', 'muro_b', 'muro_c', 'esquina_ext', 'esquina_int', 'remate', 'marco_puerta', 'subida', 'luz'])
                expect(hasStaticPiece(`dz_${id}_${p}`), `${id} ${p}`).toBe(true);
            for (const d of def.decor.byTheme[id]!) if (d.piece.startsWith('dz_')) expect(hasStaticPiece(d.piece), d.piece).toBe(true);
        }
    });

    it('ningún suelo se queda oscuro: una luz clara encima se tiene que notar', () => {
        for (const [id] of themes)
            for (const v of ['a', 'b', 'c']) {
                const g = staticGeometry(`dz_${id}_suelo_${v}`)!;
                let sum = 0;
                let n = 0;
                for (let i = 0; i < g.colors!.length / 4; i++)
                    if (g.normals[i * 3 + 1]! > 0.7 && g.positions[i * 3 + 1]! > -0.02) {
                        sum += (g.colors![i * 4]! + g.colors![i * 4 + 1]! + g.colors![i * 4 + 2]!) / 3;
                        n++;
                    }
                // 0,39 lineal son 0,65 en el espacio del material; se deja margen por la media de las tres variantes.
                expect(sum / n, `${id} ${v}`).toBeGreaterThan(0.55);
            }
    });

    it('los muros no guardan franjas negras y sus cantos no salen azules', () => {
        const at = (g: Readonly<{ colors: Float32Array | null }>, i: number) => [0, 1, 2].map((j) => g.colors![i * 4 + j]!);
        for (const [id] of themes) {
            for (const v of ['a', 'b', 'c']) {
                if (id === 'losa' && v === 'c') continue; // La lápida lleva su sombra propia por debajo.
                const g = staticGeometry(`dz_${id}_muro_${v}`)!;
                const stone = readyDungeonKit(themes.find(([t]) => t === id)![1].kit)!.stone;
                const lum = (c: readonly number[]) => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
                let least = 1;
                for (let i = 0; i < g.colors!.length / 4; i++) least = Math.min(least, lum(at(g, i)));
                expect(least, `${id} ${v}`).toBeGreaterThan(lum(stone) * 0.41);
            }
            const cap = staticGeometry(`dz_${id}_remate`)!;
            for (let i = 0; i < cap.colors!.length / 4; i++) {
                if (cap.normals[i * 3 + 1]! < 0.6) continue;
                const [r, , b] = at(cap, i);
                expect(r!, id).toBeGreaterThanOrEqual(b!);
            }
        }
    });

    it('el nicho de la cripta está cerrado por las dos caras del muro', () => {
        const g = staticGeometry('dz_losa_muro_c')!;
        for (const side of [1, -1]) {
            // Vértices de la lápida: tapa el hueco de 0,75 × 1,6 m por delante del fondo.
            const slab = [...Array(g.positions.length / 3).keys()].filter(
                (i) => Math.abs(g.positions[i * 3]! - 0.212 * side) < 1e-4 && g.normals[i * 3]! * side > 0.9,
            );
            const ys = slab.map((i) => g.positions[i * 3 + 1]!);
            expect(Math.min(...ys)).toBeLessThan(1.3);
            expect(Math.max(...ys)).toBeGreaterThan(2.7);
        }
    });

    it('una sala cerrada lleva una cara por borde y cuatro rincones; un pilar, cuatro cantos', () => {
        const closed = room(['#####', '#...#', '#...#', '#####']);
        expect(wallFaces(closed)).toHaveLength(10);
        expect(kitCorners(closed, 0.23).int).toHaveLength(4);
        expect(kitCorners(closed, 0.23).ext).toHaveLength(0);
        const pillar = room(['...', '.#.', '...']);
        expect(wallFaces(pillar)).toHaveLength(4);
        expect(kitCorners(pillar, 0.23).ext).toHaveLength(4);
    });

    it('cada tema se monta entero y al salir no deja mallas, materiales ni texturas', () => {
        const engine = new NullEngine();
        const scene = new Scene(engine);
        const build = (i: number): void => {
            const v = new DungeonFloorView(scene, def, generateFloor(def, i), new Set());
            expect(scene.getMeshByName('dFloor'), `piso ${i + 1}`).toBeNull();
            expect(scene.meshes.some((m) => m.name.startsWith('dKit-dz_')), `piso ${i + 1}`).toBe(true);
            v.dispose();
        };
        build(0);
        const before = [scene.meshes.length, scene.materials.length, scene.textures.length];
        for (let i = 1; i < 10; i++) build(i);
        build(0);
        expect([scene.meshes.length, scene.materials.length, scene.textures.length]).toEqual(before);
        engine.dispose();
    });
});
