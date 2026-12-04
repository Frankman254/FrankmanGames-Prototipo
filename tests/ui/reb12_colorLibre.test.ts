// REB-12: color libre en la creación de personaje y vista en vivo que sólo vuelve a teñir.
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../src/data';
import { loadWorldData } from '../../src/data/worldData';
import { appearanceShapeKey, defaultAppearance, hexRgb, parseHexColor } from '../../src/rpg/appearance';
import { RpgSessionFactory } from '../../src/rpg/session';
import { CHARACTER_SEXES, EQUIP_SLOTS } from '../../src/rpg/contracts';
import { creationLookSpec, playerLookSpec } from '../../src/render/characters/playerLook';

const data = loadGameData();
const world = loadWorldData();
const chars = { assets: world.assets, animation: world.animation };

describe('REB-12: color libre', () => {
    it('lee HEX con o sin «#», en mayúsculas y en forma corta', () => {
        expect(parseHexColor('#A1B2C3')).toBe('a1b2c3');
        expect(parseHexColor('  a1b2c3 ')).toBe('a1b2c3');
        expect(parseHexColor('#f0a')).toBe('ff00aa');
        expect(parseHexColor('abc')).toBe('aabbcc');
    });

    it('rechaza lo que no es un color de seis dígitos', () => {
        for (const bad of ['', '#', '#12345', '#1234567', 'gg0000', 'rojo', 12, null, undefined])
            expect(parseHexColor(bad)).toBeNull();
    });

    it('la forma no depende de los colores; sí de cara, peinado, cejas y proporciones', () => {
        const a = defaultAppearance('storm_weaver', 'femenino');
        const b = { ...a, skin: '123456', hairColor: 'abcdef', cloth: '0f0f0f', trim: 'f0f0f0', eyes: '445566' };
        expect(appearanceShapeKey(b)).toBe(appearanceShapeKey(a));
        for (const patch of [{ face: a.face + 1 }, { hair: 'bald' as const }, { brows: 'thin' as const }, { height: 0.5 }, { build: -0.5 }])
            expect(appearanceShapeKey({ ...a, ...patch })).not.toBe(appearanceShapeKey(a));
    });

    it('en las 6 combinaciones clase×sexo, cambiar un color no rehace la malla y sí cambia el tinte', () => {
        for (const classId of Object.keys(data.rpg.classes)) {
            for (const sex of CHARACTER_SEXES) {
                const a = defaultAppearance(classId, sex);
                const before = creationLookSpec(classId, sex, a, chars)!;
                const after = creationLookSpec(classId, sex, { ...a, cloth: '12ab34', skin: 'c0ffee' }, chars)!;
                expect(after.meshKey, `${classId}/${sex}`).toBe(before.meshKey);
                expect(after.key).not.toBe(before.key);
                expect(after.colors.cloth).toEqual(hexRgb('12ab34'));
                expect(after.colors.skin).toEqual(hexRgb('c0ffee'));
                const reshaped = creationLookSpec(classId, sex, { ...a, hair: 'bald' }, chars)!;
                expect(reshaped.meshKey).not.toBe(before.meshKey);
            }
        }
    });

    it('el aspecto con color libre es el mismo al crear, en juego y tras guardar y cargar', () => {
        const f = new RpgSessionFactory(data.rpg);
        for (const classId of Object.keys(data.rpg.classes)) {
            for (const sex of CHARACTER_SEXES) {
                const look = {
                    ...defaultAppearance(classId, sex),
                    skin: parseHexColor('#8D5A3B')!,
                    hairColor: parseHexColor('#2e7')!,
                    cloth: 'a01f6b',
                    trim: '0b3d5c',
                    eyes: '7a3cff',
                };
                const created = creationLookSpec(classId, sex, look, chars)!;
                const s = f.newGame(classId, 'Prueba', 7, sex, look);
                const inGame = playerLookSpec(s.character, chars)!;
                const loaded = playerLookSpec(f.load(JSON.parse(JSON.stringify(s.save())), 7).character, chars)!;
                for (const spec of [inGame, loaded]) {
                    expect(spec.colors, `${classId}/${sex}`).toEqual(created.colors);
                    expect(spec.assetId).toBe(created.assetId);
                }
                // REB-10 (creador, 2026-12-04): la partida nueva sale con el kit puesto y la
                // creación enseña el cuerpo sin equipo, así que la clave se compara sin equipo.
                const naked = new RpgSessionFactory(data.rpg).newGame(classId, 'Prueba', 7, sex, look).character;
                for (const slot of EQUIP_SLOTS) if (naked.equipment.get(slot)) naked.unequip(slot);
                const bare = playerLookSpec(naked, chars)!;
                expect(bare.key).toBe(created.key);
                expect(bare.meshKey).toBe(created.meshKey);
                expect(loaded.key).toBe(inGame.key);
                expect(loaded.meshKey).toBe(inGame.meshKey);
            }
        }
    });
});
