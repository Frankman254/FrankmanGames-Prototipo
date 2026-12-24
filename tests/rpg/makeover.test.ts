// POCIMAS-ASPECTO: cada pócima cambia sólo lo suyo y se gasta al confirmar, no al abrirla.
import { describe, expect, it } from 'vitest';
import { appearanceKey, defaultAppearance } from '../../src/rpg/appearance';
import { mergeAppearance } from '../../src/rpg/makeover';
import type { SessionEvent } from '../../src/rpg/contracts';
import { content, session } from './helpers';

const IDS = { name: 'rename_draught', colors: 'dye_draught', body: 'body_draught' } as const;

function withDraught(part: keyof typeof IDS) {
    const s = session();
    const c = s.character;
    c.give(IDS[part], 1);
    const uid = c.inventory.slots.find((x) => x?.itemId === IDS[part])!.uid;
    const left = (): boolean => !!c.inventory.find(uid);
    return { s, c, uid, left };
}

describe('pócimas de cambio', () => {
    it('usarla abre la ventana y no la gasta', () => {
        const { s, c, uid, left } = withDraught('name');
        const events: SessionEvent[] = [];
        c.on((e) => events.push(e));
        expect(s.useItem(uid).ok).toBe(true);
        expect(events).toContainEqual({ type: 'openMakeover', uid, part: 'name' });
        expect(left()).toBe(true);
    });

    it('nombre: valida, cambia, se gasta y se guarda', () => {
        const { s, c, uid, left } = withDraught('name');
        expect(s.applyMakeover(uid, { name: 'x' }).ok).toBe(false);
        expect(s.applyMakeover(uid, { name: c.name }).ok).toBe(false);
        expect(left()).toBe(true);
        expect(s.applyMakeover(uid, { name: '  Ana   Lucía ' }).ok).toBe(true);
        expect(c.name).toBe('Ana Lucía');
        expect(left()).toBe(false);
        expect(s.save().name).toBe('Ana Lucía');
    });

    it('colores: no toca cuerpo, sexo ni nombre', () => {
        const { s, c, uid, left } = withDraught('colors');
        const before = defaultAppearance(c.classDef.id, c.sex);
        const want = { ...before, skin: '112233', eyes: 'abcdef', height: 1, brows: 'sad' as const };
        expect(s.applyMakeover(uid, { appearance: want, sex: 'femenino', name: 'Otra' }).ok).toBe(true);
        expect(c.appearance).toEqual({ ...before, skin: '112233', eyes: 'abcdef' });
        expect([c.sex, c.name === 'Otra', left()]).toEqual(['masculino', false, false]);
    });

    it('cuerpo: cambia sexo, cara y cejas, conserva los colores; sin cambios no se gasta', () => {
        const { s, c, uid, left } = withDraught('body');
        const before = defaultAppearance(c.classDef.id, c.sex);
        expect(s.applyMakeover(uid, { appearance: before }).ok).toBe(false);
        expect(left()).toBe(true);
        const want = { ...before, face: 1, brows: 'sad' as const, height: 0.5, skin: '112233' };
        expect(s.applyMakeover(uid, { appearance: want, sex: 'femenino' }).ok).toBe(true);
        expect(c.sex).toBe('femenino');
        expect(appearanceKey(c.appearance!)).toBe(appearanceKey({ ...want, skin: before.skin }));
        expect(s.save()).toMatchObject({ sex: 'femenino', appearance: { face: 1, brows: 'sad' } });
    });

    it('un aspecto con datos malos se arregla con el actual, y otro objeto no sirve', () => {
        const a = defaultAppearance('mangrove_hunter', 'masculino');
        expect(mergeAppearance('body', a, { face: 99, height: 'x' })).toEqual(a);
        const { s } = withDraught('name');
        expect(s.applyMakeover('no-existe', { name: 'Ana' }).ok).toBe(false);
    });

    it('las tres se compran en la botica', () => {
        const stock = content().merchants['apothecary']!.stock.map((x) => x.itemId);
        for (const id of Object.values(IDS)) expect(stock).toContain(id);
    });
});
