// VFX-02: todo hechizo que se aprende o se lee hasta el nivel 10 tiene perfil visual propio.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { loadGameData } from '../../src/data';
import { loadSpellFx } from '../../src/data/spellFxSchema';
import { hasAreaShape } from '../../src/render/fx/spellFx';

const REBANADA_MAX = 10;

describe('VFX-02: perfiles de la rebanada 1–10', () => {
    const profiles = loadSpellFx();
    const spells = loadGameData().rpg.spells;
    const rebanada = Object.entries(spells).filter(([, s]) => (s.unlockLevel ?? 1) <= REBANADA_MAX);

    it('la rebanada tiene hechizos de las tres clases y pergaminos', () => {
        const classes = new Set(rebanada.map(([, s]) => s.classId ?? 'pergamino'));
        expect([...classes].sort()).toEqual(['ember_vanguard', 'mangrove_hunter', 'pergamino', 'storm_weaver']);
        expect(rebanada.length).toBe(41); // 36 + cinco hechizos generales (creador, 2026-12-29);
    });

    it('cada hechizo de la rebanada tiene perfil con las cuatro fases y su elemento', () => {
        const sin = rebanada.filter(([id]) => !profiles[id]).map(([id]) => id);
        expect(sin, 'hechizos sin perfil').toEqual([]);
        for (const [id, s] of rebanada) {
            const p = profiles[id]!;
            expect(p.element, id).toBe(s.element);
            expect(p.anticipation.handBurst.count, `${id}: anticipación`).toBeGreaterThan(0);
            expect(p.impact.burst.count, `${id}: impacto`).toBeGreaterThan(0);
            const castKeys = Object.values(p.cast).filter((v) => v !== undefined);
            expect(castKeys.length, `${id}: lanzamiento`).toBeGreaterThan(0);
            expect(p.dissipation, `${id}: disipación`).toBeDefined();
        }
    });

    it('los hechizos de un objetivo con proyectil llevan proyectil en el perfil (si no, nada viaja)', () => {
        for (const [id, s] of rebanada) {
            if (s.area.type === 'single' && s.projectileSpeed) {
                expect(profiles[id]!.cast.projectile, `${id}: proyectil`).toBeDefined();
            }
        }
    });

    it('los conos tienen malla de cono orientada', () => {
        for (const [id, s] of rebanada) {
            if (s.area.type === 'cone') expect(profiles[id]!.cast.cone, `${id}: cono`).toBeDefined();
        }
    });

    it('«self» y «single» no dibujan forma de área (antes era una línea sin longitud)', () => {
        expect(hasAreaShape('self')).toBe(false);
        expect(hasAreaShape('single')).toBe(false);
        for (const t of ['circle', 'cone', 'line', 'cross', 'star', 'square']) expect(hasAreaShape(t)).toBe(true);
        const src = readFileSync('src/render/fx/spellFx.ts', 'utf8');
        expect(src).toContain('if (!castResult.mesh && hasAreaShape(a.type))');
    });

    it('los hechizos «self» pintan impacto y disipación sobre el lanzador (no hay suceso de daño)', () => {
        const src = readFileSync('src/render/fx/spellFx.ts', 'utf8');
        const i = src.indexOf("if (a.type === 'self') {\n                const chest");
        expect(i).toBeGreaterThan(0);
        expect(src.slice(i, i + 400)).toContain('playImpact(profile, chest)');
        expect(src.slice(i, i + 400)).toContain('playDissipation(profile');
    });

    it('no toca cifras: spells.json no cambia por VFX-02', () => {
        const src = readFileSync('data/spell-fx.json', 'utf8');
        expect(src).not.toMatch(/"damage"|"cooldown"|"resourceCost"/);
    });
});
