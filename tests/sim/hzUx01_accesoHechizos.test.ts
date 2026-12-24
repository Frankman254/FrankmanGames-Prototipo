// HZ-UX-01. Creador (2026-11-28): «nos tocará idear un sistema en el cual no eliminemos hechizos
// pero podamos lanzarlos facilmente y llegar a ellos rapidamente sin combinaciones extrañas»; «pon
// varias opciones configurables en la pestaña de desarrollo para manejar esto».
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { Character } from '../../src/rpg/character';
import type { PetDef } from '../../src/rpg/contracts';
import { Rng } from '../../src/core/rng';
import { needsAim, World } from '../../src/sim/world';
import {
    SPELL_ACCESS_DEFAULTS,
    SpellAccessState,
    sanitizeSpellAccess,
    wheelSector,
    wheelSlots,
    type SpellAccess,
} from '../../src/ui/spellAccess';
import { prepareSpells } from '../levels';

const opts = (p: Partial<SpellAccess>): SpellAccess => ({ ...SPELL_ACCESS_DEFAULTS, ...p });

describe('HZ-UX-01: modos de acceso a los hechizos', () => {
    // BAR-02 (creador, 2026-12-24): de serie, «mano»; «fijo» sigue como opción (ver bar02_manoIzquierda).
    it('fijo no desvía nada y no se queda ninguna tecla', () => {
        const st = new SpellAccessState(opts({ mode: 'fijo' }));
        expect(SPELL_ACCESS_DEFAULTS.mode).toBe('mano');
        expect(st.owns('Backquote')).toBe(false);
        expect(st.press(3, 'KeyR')).toBe(3);
        expect(st.press(25, 'KeyX')).toBe(25);
    });

    it('páginas: la tecla pasa 1 → 2 → … → 5 → 1 y Q…P lanzan la fila activa; soltar usa el mismo hueco', () => {
        const st = new SpellAccessState(opts({ mode: 'pagina', pageKey: 'Backquote' }));
        expect(st.down('Backquote')).toBe('page');
        expect(st.activeRow()).toBe(1);
        expect(st.down('Backquote')).toBe('page');
        expect(st.press(0, 'KeyQ')).toBe(20);
        // La página cambia antes de soltar: se suelta el hueco que se pulsó.
        for (let i = 0; i < 3; i++) st.down('Backquote');
        expect(st.activeRow()).toBe(0);
        expect(st.release(0, 'KeyQ')).toBe(20);
        // Las teclas de la fila 2 (A…Ñ) no se desvían.
        st.down('Backquote');
        expect(st.press(12, 'KeyD')).toBe(12);
    });

    it('capa: sólo mientras se mantiene la tecla, Q…P van a la fila elegida', () => {
        const st = new SpellAccessState(opts({ mode: 'capa', layerKey: 'ShiftLeft', layerRow: 2 }));
        expect(st.press(4, 'KeyT')).toBe(4);
        expect(st.down('ShiftLeft')).toBe('layer');
        expect(st.press(4, 'KeyT')).toBe(24);
        expect(st.up('ShiftLeft')).toBe('layer');
        expect(st.activeRow()).toBe(0);
        expect(st.release(4, 'KeyT')).toBe(24);
    });

    it('rueda: abre al pulsar, cierra al soltar; un botón del ratón también vale', () => {
        const st = new SpellAccessState(opts({ mode: 'rueda', wheelKey: 'Mouse3' }));
        expect(st.down('Backquote')).toBeNull();
        expect(st.down('Mouse3')).toBe('wheel');
        expect(st.down('Mouse3')).toBeNull();
        expect(st.up('Mouse3')).toBe('wheel');
        expect(st.wheelOpen).toBe(false);
    });

    it('la rueda muestra los huecos con hechizo: sin tecla, fila 3 o todos', () => {
        const bar: (string | null)[] = Array.from({ length: 30 }, (_, i) => (i % 4 === 3 ? null : `s${i}`));
        const hasKey = (i: number): boolean => i < 20;
        expect(wheelSlots(bar, 'sinTecla', hasKey)).toEqual([20, 21, 22, 24, 25, 26, 28, 29]);
        expect(wheelSlots(bar, 'fila3', () => true)).toEqual([20, 21, 22, 24, 25, 26, 28, 29]);
        expect(wheelSlots(bar, 'todas', hasKey).length).toBe(bar.filter(Boolean).length);
    });

    it('sector de la rueda: arriba el primero, en el sentido del reloj; centro = ninguno', () => {
        expect(wheelSector(0, -100, 4)).toBe(0);
        expect(wheelSector(100, 0, 4)).toBe(1);
        expect(wheelSector(0, 100, 4)).toBe(2);
        expect(wheelSector(-100, 0, 4)).toBe(3);
        expect(wheelSector(5, 5, 4)).toBeNull();
        expect(wheelSector(0, -100, 0)).toBeNull();
    });

    it('lo guardado se sanea: modos y teclas desconocidos vuelven al valor por defecto', () => {
        const v = sanitizeSpellAccess({ mode: 'magia', pageKey: 'F13', layerRow: 9, selfBuffReach: -3 });
        expect(v.mode).toBe('mano');
        expect(v.pageKey).toBe(SPELL_ACCESS_DEFAULTS.pageKey);
        expect(v.layerRow).toBe(4);
        expect(v.selfBuffReach).toBe(0);
        expect(sanitizeSpellAccess(null)).toEqual(SPELL_ACCESS_DEFAULTS);
    });
});

describe('HZ-UX-01: apoyos «sobre ti» con indicador', () => {
    const data = loadGameData();
    function arena(): World {
        const character = Character.create(data.rpg, 'mangrove_hunter', 'Prueba', new Rng(1));
        prepareSpells(character, 'steady_aim');
        const w = new World(data, { encounter: false, character });
        w.player.pos = { x: 10, y: 10 };
        w.player.prevPos = { x: 10, y: 10 };
        w.player.resource = 1000;
        return w;
    }
    const run = (w: World, s: number): void => {
        for (let i = 0; i < Math.round(s * 60); i++) w.tick(1 / 60);
    };

    it('apagado: Pulso firme sigue siendo «sobre ti» y sale sin apuntar', () => {
        const w = arena();
        expect(w.spell('steady_aim').area.type).toBe('self');
        expect(needsAim(w.spell('steady_aim'))).toBe(false);
    });

    it('con alcance: se apunta; sin aliado cae en uno mismo y con una mascota bajo el cursor, en ella', () => {
        const w = arena();
        w.selfBuffReach = 5;
        const s = w.spell('steady_aim');
        expect(needsAim(s)).toBe(true);
        expect(s.range).toBeGreaterThanOrEqual(5);
        expect(w.commandCast('steady_aim', { point: { x: 40, y: 40 }, targetId: null })).toBeNull();
        run(w, 0.5);
        expect(w.character.statuses.has('steady_aim')).toBe(true);

        const w2 = arena();
        w2.selfBuffReach = 5;
        const def = Object.values(data.rpg.pets)[0] as PetDef;
        (w2 as unknown as { summon(d: PetDef, n: number, t: number): void }).summon(def, 1, 60);
        const pet = w2.pets[w2.pets.length - 1]!;
        pet.pos = { x: 12, y: 10 };
        expect(w2.commandCast('steady_aim', { point: { x: 12, y: 10 }, targetId: pet.id })).toBeNull();
        run(w2, 0.5);
        expect(pet.statuses.has('steady_aim')).toBe(true);
        expect(w2.character.statuses.has('steady_aim')).toBe(false);
    });

    it('los hechizos «sobre ti» que no son sólo mejoras (curas, saltos…) no cambian', () => {
        const w = arena();
        w.selfBuffReach = 5;
        // Al menos una cura o carrera «sobre ti» sigue sin apuntarse.
        const kept = Object.keys(data.rpg.spells).filter(
            (id) => data.rpg.spells[id]!.area.type === 'self' && w.spell(id).area.type === 'self',
        );
        expect(kept.length).toBeGreaterThan(0);
    });
});
