// XP-TOPE: alternativas de límite a la XP de monstruos muy superiores. Ninguna está activa en el juego.
import { describe, expect, it } from 'vitest';
import { rewardXp, xpToNext } from '../../src/rpg/progression';
import { capKillXp, effectiveMargin, XP_CAP_ALTERNATIVAS, type XpCapRule } from '../../src/rpg/xpCap';
import { content } from './helpers';
import { levelRatio } from '../../src/sim/zones';
import zonas from '../../data/zones.json';

const db = content();
const p = db.progression;
const enemigo = (id: string): { level: number; xp: number } => db.enemies[id]!;
const crudo = (base: number, jugador: number, monstruo: number): number =>
    rewardXp(base, jugador, monstruo, p.rewardProximity);
/** XP base de un arquetipo llevado a otro nivel, como hace el mundo al poblar una zona. */
const escalada = (id: string, nivel: number): number =>
    enemigo(id).xp * levelRatio(zonas.scaling.xp, nivel, enemigo(id).level);

describe('XP-TOPE: límite a la XP por muerte', () => {
    it('el caso que lo motivó: nivel 9 contra el baru_lookout de nivel 45 da hoy más de dos niveles', () => {
        const e = enemigo('baru_lookout');
        expect(crudo(e.xp, 9, e.level) / xpToNext(p, 9)).toBeGreaterThan(2);
    });

    it.each(Object.entries(XP_CAP_ALTERNATIVAS))('%s: ninguna muerte da más de medio nivel a nivel 9', (_k, rule) => {
        for (const id of ['baru_lookout', 'boquete_quetzal']) {
            const e = enemigo(id);
            expect(capKillXp(p, rule, crudo(e.xp, 9, e.level), 9, e.level)).toBeLessThanOrEqual(xpToNext(p, 9) / 2);
        }
    });

    it.each(Object.entries(XP_CAP_ALTERNATIVAS))(
        '%s: nunca sube la XP, conserva 1 y apenas toca un reto de +3 desde el nivel 4',
        (_k, rule) => {
            // Por debajo del nivel 4 un reto de +3 ya da hoy una parte grande de un nivel: ahí sí recorta.
            const minimo = rule.kind === 'suave' ? 0.9 : 0.97;
            for (let jugador = 4; jugador <= 30; jugador++) {
                // Un enemigo común (melee, base nivel 1) y un élite (crypt_warden, base 6), tres niveles por encima.
                for (const id of ['melee', 'crypt_warden']) {
                    const raw = crudo(escalada(id, jugador + 3), jugador, jugador + 3);
                    const out = capKillXp(p, rule, raw, jugador, jugador + 3);
                    expect(out).toBeLessThanOrEqual(raw);
                    expect(out).toBeGreaterThanOrEqual(raw * minimo);
                }
            }
            expect(capKillXp(p, rule, 1, 9, 45)).toBe(1);
            expect(capKillXp(p, rule, 0, 9, 45)).toBe(0);
        },
    );

    it('cada regla crece con la XP de entrada: un reto mayor nunca da menos', () => {
        const rules: XpCapRule[] = [XP_CAP_ALTERNATIVAS.A, XP_CAP_ALTERNATIVAS.C];
        for (const rule of rules) {
            let prev = 0;
            for (let raw = 1; raw < 50000; raw += 97) {
                const out = capKillXp(p, rule, raw, 9, 45);
                expect(out).toBeGreaterThanOrEqual(prev);
                prev = out;
            }
        }
    });

    it('nivel efectivo: el margen es el mayor de 3 niveles y un cuarto del nivel', () => {
        const b = XP_CAP_ALTERNATIVAS.B as Extract<XpCapRule, { kind: 'efectivo' }>;
        expect(effectiveMargin(b, 9)).toBe(3);
        expect(effectiveMargin(b, 40)).toBe(10);
        // En el margen no cambia nada; un nivel más allá, ya reduce.
        expect(capKillXp(p, b, 500, 9, 12)).toBe(500);
        expect(capKillXp(p, b, 500, 9, 13)).toBeLessThan(500);
    });
});
