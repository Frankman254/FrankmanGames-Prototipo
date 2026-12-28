import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { currentWork, workAnim, workForProfession } from '../../src/render/characters/workAnim';
import { ANIM_STATES } from '../../src/world/rigs';

/** CLA-OFI-01: el avatar hace el gesto del oficio al minar, talar, cosechar y pescar. */
describe('CLA-OFI-01: gesto de trabajo', () => {
    it('cada oficio de recolección de los datos tiene gesto: minar, talar o cosechar', () => {
        const data = loadGameData();
        const kinds = new Set(Object.values(data.rpg.professions.nodes).map((n) => workForProfession(n.profession)));
        expect(workForProfession('miner')).toBe('mine');
        expect(workForProfession('woodcutter')).toBe('chop');
        expect(workForProfession('farmer')).toBe('pick');
        expect([...kinds].sort()).toEqual(['chop', 'mine', 'pick']);
    });

    it('recolectar manda sobre pescar; la pesca distingue espera y picada', () => {
        expect(currentWork('miner', 'waiting')).toBe('mine');
        expect(currentWork(null, 'waiting')).toBe('fishWait');
        expect(currentWork(null, 'bite')).toBe('fishBite');
        expect(currentWork(null, null)).toBeNull();
    });

    it('cada gesto tiene un clip propio por nombre y una reserva que ya existe', () => {
        for (const k of ['mine', 'chop', 'pick', 'fishWait', 'fishBite'] as const) {
            const w = workAnim(k);
            expect(w.clip.length).toBeGreaterThan(0);
            expect(ANIM_STATES).toContain(w.fallback);
            expect(w.speed).toBeGreaterThan(0);
        }
        // Minar y talar no son la espera: se ve el golpe.
        expect(workAnim('mine').fallback).not.toBe('idle');
        expect(workAnim('chop').fallback).not.toBe('idle');
    });

    it('los seis héroes traen los cinco clips y el archivo de herramientas, las cuatro', () => {
        const json = (f: string) => {
            const b = readFileSync(`assets/models/${f}.glb`);
            return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))) as {
                nodes: Array<{ name?: string }>;
                animations?: Array<{ name: string }>;
            };
        };
        const works = (['mine', 'chop', 'pick', 'fishWait', 'fishBite'] as const).map(workAnim);
        for (const h of ['cazador', 'cazador_f', 'centinela', 'centinela_f', 'oraculo', 'oraculo_f']) {
            const clips = json(`heroes_vroid/${h}`).animations!.map((a) => a.name);
            expect(clips, h).toEqual(expect.arrayContaining(works.map((w) => w.clip)));
        }
        const nodes = json('herramientas_oficio').nodes.map((n) => n.name);
        for (const w of works) expect(nodes).toContain(w.tool);
    });
});
