// DANO-01: ajustes de los números de daño y del aviso de crítico.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
    DAMAGE_FONTS,
    DAMAGE_MOTIONS,
    DEV_VISUAL_DEFAULTS,
    DEV_VISUAL_LIMITS,
    normalizeDevVisual,
} from '../../src/render/devVisual';
import { critPose } from '../../src/render/fx/critArt';
import { floatPose } from '../../src/render/fx/damageLook';
import { GAME_FONT_FILES } from '../../src/render/fx/gameFonts';

describe('DANO-01: aspecto del daño', () => {
    it('cada letra del juego existe, lleva su licencia y se puede elegir', () => {
        for (const [family, file] of Object.entries(GAME_FONT_FILES)) {
            expect(existsSync(`assets/fonts/${file}.ttf`), file).toBe(true);
            expect(existsSync(`assets/fonts/${file.split('-')[0]}-OFL.txt`), file).toBe(true);
            expect(
                Object.values(DAMAGE_FONTS).some((f) => f.css.includes(family)),
                family,
            ).toBe(true);
        }
    });
    it('lo guardado con la propuesta vieja pasa a la nueva; lo elegido a mano se respeta', () => {
        const old = normalizeDevVisual({ damageFont: 'impacto', damageStyle: 'bloque', exposure: 1.2 });
        expect([old.damageFont, old.damageStyle]).toEqual([
            DEV_VISUAL_DEFAULTS.damageFont,
            DEV_VISUAL_DEFAULTS.damageStyle,
        ]);
        expect(normalizeDevVisual({ damageFont: 'tebeo', damageStyle: 'plano' })).toMatchObject({
            damageFont: 'tebeo',
            damageStyle: 'plano',
        });
        expect(
            normalizeDevVisual({ ...DEV_VISUAL_DEFAULTS, damageFont: 'impacto', damageStyle: 'bloque' }),
        ).toMatchObject({ damageFont: 'impacto', damageStyle: 'bloque' });
    });
    it('los valores imposibles se acotan', () => {
        const v = normalizeDevVisual({ damageSize: 99, damageTime: -3, critMark: 'inventado', critWaves: 'sí' });
        expect(v.damageSize).toBe(DEV_VISUAL_LIMITS.damageSize.max);
        expect(v.damageTime).toBe(DEV_VISUAL_LIMITS.damageTime.min);
        expect([v.critMark, v.critWaves]).toEqual([DEV_VISUAL_DEFAULTS.critMark, true]);
    });
    it('todos los movimientos se leen a mitad de camino y acaban invisibles', () => {
        for (const m of DAMAGE_MOTIONS) {
            expect(floatPose(m, 0.5)).toMatchObject({ scale: 1, alpha: 1 });
            expect(floatPose(m, 1).alpha).toBeCloseTo(0);
        }
        expect(critPose(0.5)).toMatchObject({ scale: 1, alpha: 1 });
        expect(critPose(1).alpha).toBeCloseTo(0);
    });
});
